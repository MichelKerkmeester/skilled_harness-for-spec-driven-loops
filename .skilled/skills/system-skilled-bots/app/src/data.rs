// ───────────────────────────────────────────────────────────────────
// MODULE: Data Workers
// ───────────────────────────────────────────────────────────────────

//! The worker thread that runs every read and the one write, the chat worker that runs each send
//! and the follow worker that reads a run's steps.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::Arc;
use std::thread::JoinHandle;
use std::time::Duration;

use crate::cli::{self, FollowJob, Program};
use crate::ids::{BotId, ItemId, Surface};
use crate::state::{
    AnswerCall, AnswerError, Effect, FailKind, FollowEnd, Msg, PageReads, ReadError, Scope, Verb,
};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// One unit of work the worker thread runs.
#[derive(Clone, Debug, PartialEq)]
pub enum Job {
    /// One read of one surface.
    Fetch {
        /// The surface to read.
        surface: Surface,
        /// The chosen bot, present only for the chat surface.
        bot: Option<BotId>,
        /// The generation the read is issued at.
        generation: u64,
    },
    /// One call that reads several surfaces, each with the generation it was issued at.
    FetchRefresh {
        /// The surfaces to read, in the order the call names them.
        reads: Vec<(Surface, u64)>,
        /// The bot whose page the call reads, present when a page read is among them.
        page: Option<PageReads>,
    },
    /// One read of a named conversation.
    FetchConversation {
        /// The bot the conversation belongs to.
        bot: BotId,
        /// The named conversation to read.
        conversation: String,
        /// The generation the read is issued at.
        generation: u64,
    },
    /// The one write.
    Answer {
        /// The answered item.
        id: ItemId,
        /// The text the answer carries.
        text: String,
        /// The scope the answer carries.
        scope: Scope,
    },
    /// One answer with what it is bound to.
    SendAnswer(AnswerCall),
    /// One answer taken back, a write like the answer.
    TakeBack {
        /// The answered item.
        id: ItemId,
    },
    /// One permission taken back, a write like the answer.
    TakePermission {
        /// The permission to end.
        grant_id: String,
    },
    /// One read of every permission.
    Permissions {
        /// The generation the read is issued at.
        generation: u64,
    },
    /// One operator verb on one bot, a write like the answer.
    Verb {
        /// The verb to run.
        verb: Verb,
        /// The bot the verb acts on.
        bot: BotId,
    },
    /// One read of a bot's conversation list.
    Conversations {
        /// The bot the list belongs to.
        bot: BotId,
    },
    /// One read of a bot's timeline.
    Show {
        /// The bot whose timeline to read.
        bot: BotId,
        /// The generation the read is issued at.
        generation: u64,
    },
    /// One read of the live standing grants.
    Grants {
        /// The generation the read is issued at.
        generation: u64,
    },
    /// One read of a run's detail.
    RunShow {
        /// The run to read.
        run_id: String,
    },
    /// One read of a finished run's steps.
    RunSteps {
        /// The read's own number, which its messages carry back.
        id: u64,
        /// The bot whose run to read.
        bot: BotId,
        /// The run to read.
        run_id: String,
    },
    /// One rename of a conversation, a write like the answer.
    Rename {
        /// The bot the conversation belongs to.
        bot: BotId,
        /// The named conversation, absent for the bot's own.
        conversation: Option<String>,
        /// The title as typed.
        title: String,
    },
}

/// The thread that runs every call, so the loop never blocks on one.
pub struct Worker {
    jobs: Option<Sender<Job>>,
    shutting_down: Arc<AtomicBool>,
    handle: Option<JoinHandle<()>>,
}

/// One chat send the chat worker runs.
#[derive(Clone, Debug, PartialEq)]
pub struct ChatJob {
    /// The bot the send is addressed to.
    pub bot: BotId,
    /// The named conversation, absent for the bot's own.
    pub conversation: Option<String>,
    /// The trimmed draft.
    pub text: String,
}

/// The thread that runs chat sends, so a bot run that lasts minutes never holds a read.
pub struct ChatWorker {
    jobs: Option<Sender<ChatJob>>,
    stop: Arc<AtomicBool>,
    handle: Option<JoinHandle<()>>,
}

/// The thread that follows a run's steps, one run at a time.
///
/// Each job carries a stop flag of its own that is only ever raised. One flag for all of them would
/// have to come down before a job starts, and a stop that arrived just before would be lost.
pub struct FollowWorker {
    jobs: Option<Sender<(FollowJob, Arc<AtomicBool>)>>,
    /// The stop flag of the newest job.
    stop: Arc<AtomicBool>,
    handle: Option<JoinHandle<()>>,
}

/// The most steps reads that run at once. A steps file can be 8 MiB, so each read runs on a
/// thread of its own beside the queue, but two at most: the rest wait for a slot.
const STEPS_SLOTS: usize = 2;

/// The slots the steps reads take between them, so never more than two run at once.
#[derive(Default)]
struct StepsSlots {
    /// How many reads hold a slot.
    taken: AtomicUsize,
}

/// Reports a thread that died by panicking, so the loop can leave with 1.
pub struct ThreadGuard {
    tx: Sender<Msg>,
    thread: &'static str,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

impl Worker {
    /// Starts the worker thread and returns the handle the loop keeps.
    ///
    /// The thread is named, so a panic report says which one died, and it
    /// holds a guard that reports the loss on the message channel. A thread
    /// that cannot start leaves no handle, and every later submit is dropped
    /// because the job channel has no receiver.
    pub fn spawn(program: Program, tx: Sender<Msg>) -> Worker {
        let (jobs, queue) = mpsc::channel::<Job>();
        let shutting_down = Arc::new(AtomicBool::new(false));
        let flag = Arc::clone(&shutting_down);
        let handle = std::thread::Builder::new()
            .name("bots-ui-worker".to_string())
            .spawn(move || run(program, queue, tx, flag))
            .ok();
        Worker {
            jobs: Some(jobs),
            shutting_down,
            handle,
        }
    }

    /// Hands one effect to the worker, when the effect is a call.
    ///
    /// The send never blocks and never starts a thread, so the caller's
    /// thread only ever queues work. A closed channel means the worker has
    /// gone, and that loss reaches the loop through the guard instead.
    pub fn submit(&self, effect: &Effect) {
        let job = match effect {
            Effect::Fetch {
                surface,
                bot,
                generation,
            } => Job::Fetch {
                surface: *surface,
                bot: bot.clone(),
                generation: *generation,
            },
            Effect::FetchRefresh { reads, page } => Job::FetchRefresh {
                reads: reads.clone(),
                page: page.clone(),
            },
            Effect::Answer { id, text, scope } => Job::Answer {
                id: id.clone(),
                text: text.clone(),
                scope: *scope,
            },
            Effect::SendAnswer(call) => Job::SendAnswer(call.clone()),
            Effect::TakeBack { id } => Job::TakeBack { id: id.clone() },
            Effect::TakePermission { grant_id } => Job::TakePermission {
                grant_id: grant_id.clone(),
            },
            Effect::FetchPermissions { generation } => Job::Permissions {
                generation: *generation,
            },
            Effect::Verb { verb, bot } => Job::Verb {
                verb: *verb,
                bot: bot.clone(),
            },
            Effect::ChatSend { .. } | Effect::ChatStop => return,
            // The follow worker runs these on its own thread.
            Effect::Follow { .. } | Effect::FollowStop => return,
            Effect::FetchConversation {
                bot,
                conversation,
                generation,
            } => Job::FetchConversation {
                bot: bot.clone(),
                conversation: conversation.clone(),
                generation: *generation,
            },
            Effect::ChatSendTo { .. } => return,
            Effect::ListConversations { bot } => Job::Conversations { bot: bot.clone() },
            Effect::FetchShow { bot, generation } => Job::Show {
                bot: bot.clone(),
                generation: *generation,
            },
            Effect::FetchGrants { generation } => Job::Grants {
                generation: *generation,
            },
            Effect::FetchRun { run_id } => Job::RunShow {
                run_id: run_id.clone(),
            },
            Effect::RenameConversation {
                bot,
                conversation,
                title,
            } => Job::Rename {
                bot: bot.clone(),
                conversation: conversation.clone(),
                title: title.clone(),
            },
            // A finished run's steps are read on a thread of their own, beside the queue.
            Effect::FetchRunSteps { id, bot, run_id } => Job::RunSteps {
                id: *id,
                bot: bot.clone(),
                run_id: run_id.clone(),
            },
            // The loop clears the terminal itself, so no worker ever runs this effect.
            Effect::Redraw => return,
            // The loop stops the process itself, so no worker ever runs this effect.
            Effect::Suspend => return,
            // The loop hands the terminal to the editor itself.
            Effect::OpenEditor { .. } | Effect::EditFile { .. } => return,
            // The loop lists the files on a thread of its own.
            Effect::ListFiles { .. } => return,
            // The loop copies on its own, so a copy never reaches the read worker.
            Effect::Copy { .. } => return,
            Effect::OpenUrl { .. } => return,
            Effect::Quit { .. } => return,
        };
        if let Some(jobs) = &self.jobs {
            let _ = jobs.send(job);
        }
    }

    /// Stops the worker and waits for its thread.
    ///
    /// The flag stops a read that is already running and the dropped sender
    /// ends a thread that is waiting for work. A join error is ignored,
    /// because a panicked worker has already reported itself through its
    /// guard.
    pub fn shutdown(self) {
        self.shutting_down.store(true, Ordering::Relaxed);
        drop(self.jobs);
        if let Some(handle) = self.handle {
            let _ = handle.join();
        }
    }
}

/// The worker thread's whole life, from the first job to the closed channel.
///
/// One job runs at a time, so a reply always describes the state the next job
/// starts from. Every waiting job moves into a local queue before the next one
/// is picked, so a write that arrived while a read ran is seen and taken
/// ahead of the reads behind it.
fn run(program: Program, jobs: Receiver<Job>, tx: Sender<Msg>, shutting_down: Arc<AtomicBool>) {
    let _guard = ThreadGuard::new(tx.clone(), "worker");
    let mut queue: VecDeque<Job> = VecDeque::new();
    // The branch last sent to the loop, so an unchanged branch costs no message. The state starts
    // with none, which is what this starts from too.
    let mut branch: Option<String> = None;
    // A run's detail measures the changed files and can take half a minute, so it runs beside the
    // queue and an answer never waits behind it. A finished run's steps read beside the queue the
    // same way, through the slots below.
    let mut details: Vec<JoinHandle<()>> = Vec::new();
    // The slots the steps reads take between them, shared by the threads this loop spawns.
    let steps_slots = Arc::new(StepsSlots::default());
    // The read ends once the loop dropped its sender, since no further job can arrive then.
    while let Ok(job) = jobs.recv() {
        queue.push_back(job);
        drain_waiting(&jobs, &mut queue);
        while !queue.is_empty() {
            if shutting_down.load(Ordering::Relaxed) {
                abandon(&program, queue);
                join_all(details);
                return;
            }
            let index = first_write(&queue);
            if let Some(job) = queue.remove(index) {
                let cycle = reads_status(&job);
                if matches!(job, Job::RunShow { .. }) {
                    let (program, tx, flag) = (program.clone(), tx.clone(), shutting_down.clone());
                    details.retain(|handle| !handle.is_finished());
                    details.push(std::thread::spawn(move || {
                        run_job(&program, &tx, &flag, job);
                    }));
                } else if matches!(job, Job::RunSteps { .. }) {
                    // A steps read runs beside the queue too, on a thread that first takes one of
                    // the two slots, so a slow file never holds the queue and never more than two
                    // files are read at once.
                    let (program, tx, flag) = (program.clone(), tx.clone(), shutting_down.clone());
                    let slots = Arc::clone(&steps_slots);
                    details.retain(|handle| !handle.is_finished());
                    details.push(std::thread::spawn(move || {
                        run_steps_read(&program, &tx, &flag, &slots, job);
                    }));
                } else {
                    run_job(&program, &tx, &shutting_down, job);
                }
                // Every read cycle reads the status, so the branch is read once a cycle here on
                // the worker and never while a frame draws.
                if cycle {
                    let read = crate::state::read_branch(&program.repo);
                    if read != branch {
                        branch = read.clone();
                        let _ = tx.send(Msg::Branch { name: read });
                    }
                }
            }
            drain_waiting(&jobs, &mut queue);
        }
    }
    join_all(details);
}

/// Waits for the detail reads still out. The quit flag has stopped their children by now, so
/// none is left running behind the screen.
fn join_all(details: Vec<JoinHandle<()>>) {
    for handle in details {
        let _ = handle.join();
    }
}

impl StepsSlots {
    /// Takes a slot, waiting while two reads hold them. Returns false when the quit flag was set
    /// first, so a read still waiting at quit never starts.
    fn take(&self, shutting_down: &AtomicBool) -> bool {
        loop {
            if shutting_down.load(Ordering::Relaxed) {
                return false;
            }
            let taken = self.taken.load(Ordering::Relaxed);
            if taken < STEPS_SLOTS
                && self
                    .taken
                    .compare_exchange(taken, taken + 1, Ordering::Relaxed, Ordering::Relaxed)
                    .is_ok()
            {
                return true;
            }
            std::thread::sleep(Duration::from_millis(10));
        }
    }

    /// Gives a slot back for a waiting read.
    fn give_back(&self) {
        self.taken.fetch_sub(1, Ordering::Relaxed);
    }
}

/// Whether a job reads the status surface, which every read cycle does once.
fn reads_status(job: &Job) -> bool {
    match job {
        Job::Fetch { surface, .. } => *surface == Surface::Status,
        Job::FetchRefresh { reads, .. } => {
            reads.iter().any(|(surface, _)| *surface == Surface::Status)
        }
        _ => false,
    }
}

/// Moves every job already waiting into the local queue.
fn drain_waiting(jobs: &Receiver<Job>, queue: &mut VecDeque<Job>) {
    while let Ok(job) = jobs.try_recv() {
        queue.push_back(job);
    }
}

/// The index of the first write in the queue, an answer, a verb or a rename, or the front when
/// none waits.
fn first_write(queue: &VecDeque<Job>) -> usize {
    queue
        .iter()
        .position(|job| {
            matches!(
                job,
                Job::Answer { .. }
                    | Job::SendAnswer(_)
                    | Job::TakeBack { .. }
                    | Job::TakePermission { .. }
                    | Job::Verb { .. }
                    | Job::Rename { .. }
            )
        })
        .unwrap_or(0)
}

/// Runs one job and sends its reply, ignoring a send nobody reads.
fn run_job(program: &Program, tx: &Sender<Msg>, shutting_down: &Arc<AtomicBool>, job: Job) {
    match job {
        Job::Fetch {
            surface,
            bot,
            generation,
        } => {
            // The chat read is the one read that names a bot, so it takes its own call.
            let outcome = match (surface, bot) {
                (Surface::Chat, Some(bot)) => {
                    cli::chat_transcript(program, &bot, shutting_down.as_ref())
                }
                (Surface::Chat, None) => Err(ReadError {
                    kind: FailKind::Spawn,
                    line: "bots-ui: chat --transcript --json needs a bot".to_string(),
                }),
                (surface, _) => cli::read(program, surface, shutting_down.as_ref()),
            };
            let _ = tx.send(Msg::Fetched {
                surface,
                generation,
                outcome,
            });
        }
        Job::FetchRefresh { reads, page } => {
            let surfaces: Vec<Surface> = reads.iter().map(|(surface, _)| *surface).collect();
            let answered =
                cli::read_refresh(program, &surfaces, page.as_ref(), shutting_down.as_ref());
            for ((surface, generation), (_, outcome)) in reads.iter().zip(answered.surfaces) {
                let _ = tx.send(Msg::Fetched {
                    surface: *surface,
                    generation: *generation,
                    outcome,
                });
            }
            if let (Some(PageReads { bot, .. }), Some((generation, outcome))) =
                (page, answered.show)
            {
                let _ = tx.send(Msg::Shown {
                    bot,
                    generation,
                    outcome,
                });
            }
        }
        Job::Answer { id, text, scope } => {
            let outcome = cli::answer(program, &id, &text, scope, shutting_down.as_ref());
            let _ = tx.send(Msg::Answered {
                id,
                text,
                scope,
                outcome,
            });
        }
        Job::FetchConversation {
            bot,
            conversation,
            generation,
        } => {
            let outcome =
                cli::chat_transcript_in(program, &bot, &conversation, shutting_down.as_ref());
            let _ = tx.send(Msg::Fetched {
                surface: Surface::Chat,
                generation,
                outcome,
            });
        }
        Job::Verb {
            verb: Verb::Run,
            bot,
        } => {
            // The run gets its own thread, so the worker takes the next job at once.
            let thread_program = program.clone();
            let thread_tx = tx.clone();
            let thread_bot = bot.clone();
            let thread_flag = Arc::clone(shutting_down);
            let started = std::thread::Builder::new()
                .name("bots-ui-run".to_string())
                .spawn(move || {
                    let outcome = cli::send_verb_unbounded(
                        &thread_program,
                        Verb::Run,
                        &thread_bot,
                        &thread_flag,
                    );
                    let _ = thread_tx.send(Msg::VerbSent {
                        verb: Verb::Run,
                        bot: thread_bot,
                        outcome,
                    });
                });
            // A run whose thread cannot start reports at once, so the menu never waits on it.
            if let Err(error) = started {
                let _ = tx.send(Msg::VerbSent {
                    verb: Verb::Run,
                    bot,
                    outcome: Err(AnswerError {
                        kind: FailKind::Spawn,
                        refusal: None,
                        rerun: None,
                        line: format!("bots-ui: run did not start: {error}"),
                    }),
                });
            }
        }
        Job::SendAnswer(call) => {
            let outcome = cli::send_answer(program, &call, shutting_down.as_ref());
            let _ = tx.send(Msg::Answered {
                id: call.id,
                text: call.text,
                // The reply names a scope for every answer, and one that names none approves
                // nothing beyond this once.
                scope: call.scope.unwrap_or(Scope::Once),
                outcome,
            });
        }
        Job::TakeBack { id } => {
            let outcome = cli::take_back(program, &id, shutting_down.as_ref());
            let _ = tx.send(Msg::TookBack { id, outcome });
        }
        Job::TakePermission { grant_id } => {
            let outcome = cli::take_permission(program, &grant_id, shutting_down.as_ref());
            let _ = tx.send(Msg::PermissionTaken { grant_id, outcome });
        }
        Job::Permissions { generation } => {
            let outcome = cli::permissions(program, shutting_down.as_ref());
            let _ = tx.send(Msg::PermissionsListed {
                generation,
                outcome,
            });
        }
        Job::Verb { verb, bot } => {
            let outcome = cli::send_verb(program, verb, &bot, shutting_down.as_ref());
            let _ = tx.send(Msg::VerbSent { verb, bot, outcome });
        }
        Job::Conversations { bot } => {
            let outcome = cli::chat_list(program, &bot, shutting_down.as_ref());
            let _ = tx.send(Msg::ConversationsListed { bot, outcome });
        }
        Job::Show { bot, generation } => {
            let outcome = cli::show(program, &bot, shutting_down.as_ref());
            let _ = tx.send(Msg::Shown {
                bot,
                generation,
                outcome,
            });
        }
        Job::Grants { generation } => {
            let outcome = cli::grants(program, shutting_down.as_ref());
            let _ = tx.send(Msg::GrantsListed {
                generation,
                outcome,
            });
        }
        Job::RunShow { run_id } => {
            let outcome = cli::run_show(program, &run_id, shutting_down.as_ref());
            let _ = tx.send(Msg::RunShown { run_id, outcome });
        }
        Job::RunSteps { id, bot, run_id } => {
            // The records and the end go out together, also when the read failed or was
            // cancelled by an error, so the run never stays marked as reading.
            let (records, unread, end) =
                match cli::run_steps(program, &bot, &run_id, shutting_down.as_ref()) {
                    Ok(read) => read,
                    Err(error) => (Vec::new(), 0, FollowEnd::Failed(error.line)),
                };
            let _ = tx.send(Msg::KeptSteps {
                id,
                run_id: run_id.clone(),
                records,
                unread,
            });
            let _ = tx.send(Msg::KeptEnded { id, run_id, end });
        }
        Job::Rename {
            bot,
            conversation,
            title,
        } => {
            let outcome = cli::rename(
                program,
                &bot,
                conversation.as_deref(),
                &title,
                shutting_down.as_ref(),
            );
            let _ = tx.send(Msg::Renamed {
                bot,
                conversation,
                title,
                outcome,
            });
        }
    }
}

/// Runs one steps read on its own thread, after taking one of the two slots. A read still
/// waiting at quit takes no slot and starts nothing, so it is dropped, never started detached.
fn run_steps_read(
    program: &Program,
    tx: &Sender<Msg>,
    flag: &Arc<AtomicBool>,
    slots: &Arc<StepsSlots>,
    job: Job,
) {
    if !slots.take(flag) {
        return;
    }
    run_job(program, tx, flag, job);
    slots.give_back();
}

/// Ends the queue at quit: reads are dropped and writes, answers and verbs, are started detached.
///
/// A detached write is never waited for, because the write outlives the
/// screen and the quit path must not hold it open. A read that is already
/// running is stopped by the flag the call watches, so nothing here waits on
/// one either.
fn abandon(program: &Program, queue: VecDeque<Job>) {
    for job in queue {
        match job {
            Job::Answer { id, text, scope } => {
                let _ = cli::answer_detached(program, &id, &text, scope);
            }
            Job::SendAnswer(call) => {
                let _ = cli::send_answer_detached(program, &call);
            }
            Job::TakeBack { id } => {
                let _ = cli::take_back_detached(program, &id);
            }
            // The permission ends either way, and nobody is left to read which question opened.
            Job::TakePermission { grant_id } => {
                let _ = cli::revoke_detached(program, &grant_id);
            }
            Job::Verb { verb, bot } => {
                let _ = cli::send_verb_detached(program, verb, &bot);
            }
            // A rename left queued at quit is dropped: a title is the operator's to retype, and a
            // detached rename could land after a later one.
            Job::Fetch { .. }
            | Job::FetchRefresh { .. }
            | Job::FetchConversation { .. }
            | Job::Conversations { .. }
            | Job::Show { .. }
            | Job::Grants { .. }
            | Job::Permissions { .. }
            | Job::RunShow { .. }
            | Job::RunSteps { .. }
            | Job::Rename { .. } => {}
        }
    }
}

impl ChatWorker {
    /// Starts the chat worker thread beside the read worker.
    ///
    /// The thread is named and holds a guard that reports a panic on the message channel, as the
    /// read worker does.
    pub fn spawn(program: Program, tx: Sender<Msg>) -> ChatWorker {
        let (jobs, queue) = mpsc::channel::<ChatJob>();
        let stop = Arc::new(AtomicBool::new(false));
        let flag = Arc::clone(&stop);
        let handle = std::thread::Builder::new()
            .name("bots-ui-chat".to_string())
            .spawn(move || run_chat(program, queue, tx, &flag))
            .ok();
        ChatWorker {
            jobs: Some(jobs),
            stop,
            handle,
        }
    }

    /// Hands one chat send to the chat worker, or asks the send in flight to stop, and ignores
    /// every other effect.
    pub fn submit(&self, effect: &Effect) {
        let job = match effect {
            Effect::ChatStop => {
                self.stop.store(true, Ordering::Relaxed);
                return;
            }
            Effect::ChatSend { bot, text } => ChatJob {
                bot: bot.clone(),
                conversation: None,
                text: text.clone(),
            },
            Effect::ChatSendTo {
                bot,
                conversation,
                text,
            } => ChatJob {
                bot: bot.clone(),
                conversation: Some(conversation.clone()),
                text: text.clone(),
            },
            _ => return,
        };
        if let Some(jobs) = &self.jobs {
            let _ = jobs.send(job);
        }
    }

    /// Drops the job sender and returns at once, without joining the thread.
    ///
    /// A send in flight runs on in its own process group and appends its reply to the
    /// conversation file, so quitting never waits for it.
    pub fn shutdown(self) {
        drop(self.jobs);
        drop(self.handle);
    }
}

/// How long a stopped send's CLI has to end its run and record the stop before the screen kills
/// its group. The run's control timer looks for the stop once a second, and its executor then has
/// five seconds after SIGTERM, so this leaves room for both and the record.
const CHAT_STOP_GRACE: Duration = Duration::from_secs(10);

/// The chat worker thread's whole life: one send at a time until the job channel closes.
///
/// Each send starts with the stop flag down, so a stop asked for an earlier send never ends the
/// next one.
fn run_chat(program: Program, jobs: Receiver<ChatJob>, tx: Sender<Msg>, stop: &AtomicBool) {
    let _guard = ThreadGuard::new(tx.clone(), "chat");
    while let Ok(job) = jobs.recv() {
        stop.store(false, Ordering::Relaxed);
        let outcome = cli::chat_send_watched(
            &program,
            &job.bot,
            job.conversation.as_deref(),
            &job.text,
            stop,
            CHAT_STOP_GRACE,
            &mut |step: &str| {
                let _ = tx.send(Msg::ChatProgress {
                    bot: job.bot.clone(),
                    step: step.to_string(),
                });
            },
        );
        let _ = tx.send(Msg::ChatSent {
            bot: job.bot,
            conversation: job.conversation,
            text: job.text,
            outcome,
        });
    }
}

impl FollowWorker {
    /// Starts the follow worker thread beside the read worker, named and guarded as that one is.
    pub fn spawn(program: Program, tx: Sender<Msg>) -> FollowWorker {
        let (jobs, queue) = mpsc::channel();
        let handle = std::thread::Builder::new()
            .name("bots-ui-follow".to_string())
            .spawn(move || run_follows(program, queue, tx))
            .ok();
        FollowWorker {
            jobs: Some(jobs),
            stop: Arc::new(AtomicBool::new(false)),
            handle,
        }
    }

    /// Follows another run in place of the one before it, or stops that one, and ignores every
    /// other effect.
    ///
    /// The follow before it is stopped first and the thread takes one job at a time, so the next
    /// child starts only once the last one is gone.
    pub fn submit(&mut self, effect: &Effect) {
        match effect {
            Effect::FollowStop => self.stop.store(true, Ordering::Relaxed),
            Effect::Follow {
                id,
                bot,
                run,
                after,
            } => {
                self.stop.store(true, Ordering::Relaxed);
                self.stop = Arc::new(AtomicBool::new(false));
                let job = FollowJob {
                    id: *id,
                    bot: bot.clone(),
                    run: run.clone(),
                    after: *after,
                };
                if let Some(jobs) = &self.jobs {
                    let _ = jobs.send((job, Arc::clone(&self.stop)));
                }
            }
            _ => {}
        }
    }

    /// Stops the follow that is out and waits until its child is gone.
    pub fn shutdown(self) {
        self.stop.store(true, Ordering::Relaxed);
        drop(self.jobs);
        if let Some(handle) = self.handle {
            let _ = handle.join();
        }
    }
}

/// The follow worker thread's whole life: one run at a time until the job channel closes.
///
/// A job whose flag was raised while it waited starts no child. A stopped follow reports no end,
/// because whoever stopped it already knows.
fn run_follows(program: Program, jobs: Receiver<(FollowJob, Arc<AtomicBool>)>, tx: Sender<Msg>) {
    let _guard = ThreadGuard::new(tx.clone(), "follow");
    while let Ok((job, stop)) = jobs.recv() {
        let id = job.id;
        let end = cli::follow(&program, &job, &stop, &mut |records, unread| {
            let _ = tx.send(Msg::Steps {
                id,
                records,
                unread,
            });
        });
        if !stop.load(Ordering::Relaxed) {
            let _ = tx.send(Msg::FollowEnded { id, end });
        }
    }
}

impl ThreadGuard {
    /// Builds the guard around the channel and the thread's name.
    pub fn new(tx: Sender<Msg>, thread: &'static str) -> ThreadGuard {
        ThreadGuard { tx, thread }
    }
}

impl Drop for ThreadGuard {
    fn drop(&mut self) {
        if std::thread::panicking() {
            let _ = self.tx.send(Msg::ThreadLost {
                thread: self.thread,
            });
        }
    }
}

/// The deepest folder level the walk outside a git repository reads, the start folder being one.
const WALK_DEPTH: usize = 4;

/// How long `git ls-files` or the walk may run before the list is given up as empty.
const LIST_LIMIT: std::time::Duration = std::time::Duration::from_secs(2);

/// The files the at-sign list offers from `dir`, as paths relative to it, sorted, with every path
/// that has a part starting with `.` left out. Every path is kept, since the list narrows on the
/// typed text and caps only the matches it shows. No file is opened.
///
/// Inside a git repository the paths come from one `git ls-files --cached --others
/// --exclude-standard`, run with stdin closed and a two-second limit; a run past the limit or a
/// non-zero exit gives an empty list. Outside one, no `git` runs: the folder is walked four levels
/// deep, leaving out dot entries, under the same two-second limit, and a walk past it gives an
/// empty list too.
pub fn list_files(dir: &std::path::Path) -> Vec<String> {
    let mut paths = if in_git_repo(dir) {
        git_files(std::ffi::OsStr::new("git"), dir).unwrap_or_default()
    } else {
        walk_files(dir, LIST_LIMIT).unwrap_or_default()
    };
    paths.retain(|path| !path.split('/').any(|part| part.starts_with('.')));
    paths.sort();
    paths.dedup();
    paths
}

/// Whether `dir` or a folder above it holds a `.git` entry.
fn in_git_repo(dir: &std::path::Path) -> bool {
    dir.ancestors().any(|folder| folder.join(".git").exists())
}

/// The paths `git ls-files` prints for `dir`, absent on a non-zero exit, a failed start or a run
/// past the limit. The paths are split on NUL, so a space or a non-ASCII name arrives whole.
///
/// The program is an argument so a test can stand a slow one in for `git`.
fn git_files(git: &std::ffi::OsStr, dir: &std::path::Path) -> Option<Vec<String>> {
    use std::io::Read as _;
    let mut child = std::process::Command::new(git)
        .args([
            "ls-files",
            "-z",
            "--cached",
            "--others",
            "--exclude-standard",
        ])
        .current_dir(dir)
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::null())
        .spawn()
        .ok()?;
    // The output is read on a thread of its own, so a long listing never fills the pipe while
    // the wait below watches the clock.
    let mut stdout = child.stdout.take()?;
    let reader = std::thread::spawn(move || {
        let mut bytes = Vec::new();
        let _ = stdout.read_to_end(&mut bytes);
        bytes
    });
    let started = std::time::Instant::now();
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) if started.elapsed() < LIST_LIMIT => {
                std::thread::sleep(std::time::Duration::from_millis(10));
            }
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                return None;
            }
        }
    };
    let bytes = reader.join().ok()?;
    if !status.success() {
        return None;
    }
    Some(
        bytes
            .split(|byte| *byte == 0)
            .filter(|path| !path.is_empty())
            .map(|path| String::from_utf8_lossy(path).into_owned())
            .collect(),
    )
}

/// The files under `dir` to four levels deep, leaving out dot entries, absent once the walk runs
/// past `limit`, as a slow `git ls-files` is. The limit is an argument so a test can set it short.
fn walk_files(dir: &std::path::Path, limit: std::time::Duration) -> Option<Vec<String>> {
    let started = std::time::Instant::now();
    let mut found = Vec::new();
    let mut folders = VecDeque::from([(dir.to_path_buf(), String::new(), 1usize)]);
    while let Some((folder, prefix, depth)) = folders.pop_front() {
        let Ok(entries) = std::fs::read_dir(&folder) else {
            continue;
        };
        let mut entries: Vec<_> = entries.flatten().collect();
        entries.sort_by_key(|entry| entry.file_name());
        for entry in entries {
            if started.elapsed() >= limit {
                return None;
            }
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.starts_with('.') {
                continue;
            }
            let path = format!("{prefix}{name}");
            let Ok(kind) = entry.file_type() else {
                continue;
            };
            if kind.is_dir() {
                if depth < WALK_DEPTH {
                    folders.push_back((entry.path(), format!("{path}/"), depth + 1));
                }
            } else {
                found.push(path);
            }
        }
    }
    Some(found)
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cli::{test_dir, test_program};
    use crate::state::{ChatOk, FailKind};
    use std::path::Path;
    use std::time::{Duration, Instant};

    /// The verbs the fixture logged, in the order it logged them.
    fn logged_verbs(log: &Path) -> Vec<String> {
        std::fs::read_to_string(log)
            .unwrap_or_default()
            .lines()
            .filter_map(|line| line.split_whitespace().next().map(str::to_string))
            .collect()
    }

    /// The next message the worker sends, or a panic when none arrives.
    fn next(rx: &Receiver<Msg>) -> Msg {
        rx.recv_timeout(Duration::from_secs(15))
            .expect("the worker replies")
    }

    /// The next reply that is not a step report, since a send may report its step before it ends.
    fn next_reply(rx: &Receiver<Msg>) -> Msg {
        loop {
            let msg = next(rx);
            if !matches!(msg, Msg::ChatProgress { .. }) {
                return msg;
            }
        }
    }

    #[test]
    fn answer_jumps_queued_reads() {
        let dir = test_dir("answer-jumps-queued-reads");
        let log = dir.join("argv.log");
        let program = test_program(&log, "slow");
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        worker.submit(&Effect::Fetch {
            surface: Surface::Status,
            bot: None,
            generation: 1,
        });
        // Long enough for the worker to have started the status read, so the
        // three jobs below are queued behind a read that is already running.
        std::thread::sleep(Duration::from_millis(300));
        worker.submit(&Effect::Fetch {
            surface: Surface::Activity,
            bot: None,
            generation: 1,
        });
        worker.submit(&Effect::Fetch {
            surface: Surface::Inbox,
            bot: None,
            generation: 1,
        });
        worker.submit(&Effect::Answer {
            id: ItemId("20261125T211204Z-7c1e9a40".to_string()),
            text: "approve".to_string(),
            scope: Scope::Once,
        });

        let first = next(&rx);
        assert!(
            matches!(
                &first,
                Msg::Fetched {
                    surface: Surface::Status,
                    generation: 1,
                    ..
                }
            ),
            "{first:?}"
        );
        let second = next(&rx);
        assert!(matches!(&second, Msg::Answered { .. }), "{second:?}");
        let third = next(&rx);
        assert!(
            matches!(
                &third,
                Msg::Fetched {
                    surface: Surface::Activity,
                    ..
                }
            ),
            "{third:?}"
        );
        let fourth = next(&rx);
        assert!(
            matches!(
                &fourth,
                Msg::Fetched {
                    surface: Surface::Inbox,
                    ..
                }
            ),
            "{fourth:?}"
        );

        assert_eq!(
            logged_verbs(&log),
            vec!["status", "answer", "activity", "inbox"]
        );
        worker.shutdown();
    }

    /// A run waits on its own thread, so a read submitted behind it is answered first.
    #[test]
    fn io_12_a_read_behind_a_run_is_answered_first() {
        let dir = test_dir("io_12_a_read_behind_a_run_is_answered_first");
        let log = dir.join("argv.log");
        let mut program = test_program(&log, "run-slow");
        program.answer_timeout = Duration::from_secs(1);
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        worker.submit(&Effect::Verb {
            verb: Verb::Run,
            bot: BotId("digest".to_string()),
        });
        // Long enough for the worker to have started the run on its own thread, so
        // the read below is queued behind a run that is already in flight.
        std::thread::sleep(Duration::from_millis(300));
        worker.submit(&Effect::Fetch {
            surface: Surface::Status,
            bot: None,
            generation: 1,
        });

        let first = next(&rx);
        assert!(
            matches!(
                &first,
                Msg::Fetched {
                    surface: Surface::Status,
                    ..
                }
            ),
            "{first:?}"
        );
        let second = next(&rx);
        assert!(
            matches!(
                &second,
                Msg::VerbSent {
                    verb: Verb::Run,
                    outcome: Ok(_),
                    ..
                }
            ),
            "{second:?}"
        );
        worker.shutdown();
    }

    /// A verb is a write, so it is taken ahead of a read that waits in front of it.
    #[test]
    fn io_12_first_write_takes_a_verb_ahead_of_a_read() {
        let mut queue: VecDeque<Job> = VecDeque::new();
        queue.push_back(Job::Fetch {
            surface: Surface::Status,
            bot: None,
            generation: 1,
        });
        queue.push_back(Job::Verb {
            verb: Verb::Pause,
            bot: BotId("digest".to_string()),
        });

        assert_eq!(first_write(&queue), 1);
    }

    /// A verb still queued at quit is started detached, so it outlives the worker that took it.
    #[test]
    fn io_12_a_pause_queued_at_shutdown_still_runs() {
        let dir = test_dir("io_12_a_pause_queued_at_shutdown_still_runs");
        let log = dir.join("argv.log");
        let program = test_program(&log, "slow");
        let (tx, _rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        worker.submit(&Effect::Fetch {
            surface: Surface::Status,
            bot: None,
            generation: 1,
        });
        // Long enough for the status read to be running, so the pause below is
        // still waiting when the worker is told to quit.
        std::thread::sleep(Duration::from_millis(300));
        worker.submit(&Effect::Verb {
            verb: Verb::Pause,
            bot: BotId("digest".to_string()),
        });
        worker.shutdown();

        // The detached write outlives the worker, so its line lands after the shutdown returned.
        let deadline = Instant::now() + Duration::from_secs(10);
        loop {
            let ran = logged_verbs(&log).iter().any(|verb| verb == "pause");
            if ran {
                break;
            }
            assert!(Instant::now() < deadline, "the pause never ran");
            std::thread::sleep(Duration::from_millis(100));
        }
    }

    /// The named read passes `--conversation`, so a swap to the bot's own read fails here.
    #[test]
    fn io_33_the_worker_reads_the_named_conversation() {
        let dir = test_dir("io_33_the_worker_reads_the_named_conversation");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        worker.submit(&Effect::FetchConversation {
            bot: BotId("digest".to_string()),
            conversation: "standup".to_string(),
            generation: 1,
        });
        let _ = next(&rx);

        let calls = std::fs::read_to_string(&log).expect("the fixture logs its call");
        let named = calls.lines().find(|line| {
            let verb = line.find("chat");
            let flag = line.find("--conversation standup");
            matches!((verb, flag), (Some(verb), Some(flag)) if verb < flag)
        });
        assert!(named.is_some(), "{calls}");
        worker.shutdown();
    }

    #[test]
    fn child_past_timeout_is_killed() {
        let dir = test_dir("child-past-timeout-is-killed");
        let log = dir.join("argv.log");
        let mut program = test_program(&log, "slow");
        program.read_timeout = Duration::from_secs(1);
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        let started = Instant::now();
        worker.submit(&Effect::Fetch {
            surface: Surface::Status,
            bot: None,
            generation: 1,
        });
        let reply = next(&rx);
        let elapsed = started.elapsed();

        match reply {
            Msg::Fetched {
                surface,
                generation,
                outcome,
            } => {
                assert_eq!(surface, Surface::Status);
                assert_eq!(generation, 1);
                let error = outcome.expect_err("the slow read is killed at its deadline");
                assert_eq!(error.kind, FailKind::Timeout);
            }
            other => panic!("expected a fetch reply, got {other:?}"),
        }
        assert!(elapsed < Duration::from_millis(1900), "{elapsed:?}");
        worker.shutdown();
    }

    #[test]
    fn loop_thread_spawns_nothing() {
        let dir = test_dir("loop-thread-spawns-nothing");
        let log = dir.join("argv.log");
        let program = test_program(&log, "slow");
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        let started = Instant::now();
        worker.submit(&Effect::Fetch {
            surface: Surface::Status,
            bot: None,
            generation: 1,
        });
        let elapsed = started.elapsed();
        assert!(elapsed < Duration::from_millis(100), "{elapsed:?}");

        let reply = rx
            .recv_timeout(Duration::from_secs(5))
            .expect("the worker replies");
        match reply {
            Msg::Fetched {
                surface, outcome, ..
            } => {
                assert_eq!(surface, Surface::Status);
                assert!(outcome.is_ok(), "{outcome:?}");
            }
            other => panic!("expected a fetch reply, got {other:?}"),
        }
        worker.shutdown();
    }

    #[test]
    fn shutdown_drops_queued_reads() {
        let dir = test_dir("shutdown-drops-queued-reads");
        let log = dir.join("argv.log");
        let program = test_program(&log, "slow");
        let (tx, _rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        worker.submit(&Effect::Fetch {
            surface: Surface::Status,
            bot: None,
            generation: 1,
        });
        worker.submit(&Effect::Fetch {
            surface: Surface::Activity,
            bot: None,
            generation: 1,
        });
        // Long enough for the status read to be running and the activity read
        // to be waiting behind it.
        std::thread::sleep(Duration::from_millis(300));

        let started = Instant::now();
        worker.shutdown();
        let elapsed = started.elapsed();

        assert!(elapsed < Duration::from_millis(1500), "{elapsed:?}");
        assert_eq!(logged_verbs(&log), vec!["status"]);
    }

    /// A steps read runs on a thread of its own, so a read submitted behind it is answered
    /// while the steps read still runs.
    #[test]
    fn a_steps_job_runs_beside_the_queue_like_a_run_detail() {
        const SCRIPT: &str = r#"
if [ "$1" = "status" ]; then printf '{"version":1,"rows":[]}'; exit 0; fi
sleep 1
printf '{"v":1,"seq":1,"type":"end"}\n'
"#;
        let dir = test_dir("a-steps-job-runs-beside-the-queue");
        let mut program = test_program(&dir.join("argv.log"), "ok");
        program.leading = vec!["-c".to_string(), SCRIPT.to_string(), "bots".to_string()];
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        worker.submit(&Effect::FetchRunSteps {
            id: 1,
            bot: BotId("hello".to_string()),
            run_id: "r1".to_string(),
        });
        // Long enough for the steps read to be running on its own thread.
        std::thread::sleep(Duration::from_millis(300));
        worker.submit(&Effect::Fetch {
            surface: Surface::Status,
            bot: None,
            generation: 1,
        });

        // The status read is answered first, so the queue never waited on the steps read.
        let first = next(&rx);
        assert!(
            matches!(
                &first,
                Msg::Fetched {
                    surface: Surface::Status,
                    generation: 1,
                    ..
                }
            ),
            "{first:?}"
        );
        match next(&rx) {
            Msg::KeptSteps {
                id: 1,
                run_id,
                records,
                unread: 0,
            } => {
                assert_eq!(run_id, "r1");
                assert_eq!(records.len(), 1);
            }
            other => panic!("expected the kept steps, got {other:?}"),
        }
        assert!(matches!(
            next(&rx),
            Msg::KeptEnded {
                id: 1,
                run_id,
                end: FollowEnd::Ended
            } if run_id == "r1"
        ));
        worker.shutdown();
    }

    /// A steps job still queued at quit is dropped with the other reads, never started.
    #[test]
    fn a_steps_job_queued_at_quit_is_dropped() {
        let dir = test_dir("a-steps-job-queued-at-quit-is-dropped");
        let log = dir.join("argv.log");
        let program = test_program(&log, "slow");
        let (tx, _rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        worker.submit(&Effect::Fetch {
            surface: Surface::Status,
            bot: None,
            generation: 1,
        });
        // Long enough for the status read to be running, so the steps job below still waits.
        std::thread::sleep(Duration::from_millis(300));
        worker.submit(&Effect::FetchRunSteps {
            id: 1,
            bot: BotId("hello".to_string()),
            run_id: "r1".to_string(),
        });
        worker.shutdown();

        // The log holds the status call and no follow call: the steps job never started.
        assert_eq!(logged_verbs(&log), vec!["status"]);
        let calls = std::fs::read_to_string(&log).unwrap_or_default();
        assert!(!calls.contains("--follow"), "{calls}");
    }

    /// Never more than two steps reads run at once: the rest wait for a slot on their own
    /// thread, and every one of them still lands.
    #[test]
    fn at_most_two_steps_reads_run_at_once() {
        const SCRIPT: &str = r#"
echo "start $$" >> "$0"
sleep 1
printf '{"v":1,"seq":1,"type":"end"}\n'
echo "end $$" >> "$0"
"#;
        let dir = test_dir("at-most-two-steps-reads-run-at-once");
        let log = dir.join("children.log");
        let mut program = test_program(&log, "ok");
        program.leading = vec![
            "-c".to_string(),
            SCRIPT.to_string(),
            log.display().to_string(),
        ];
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        for id in 1..=5u64 {
            worker.submit(&Effect::FetchRunSteps {
                id,
                bot: BotId("hello".to_string()),
                run_id: format!("r{id}"),
            });
        }

        // Every read lands, its records first and then its end, under its own number.
        let mut ended = 0;
        while ended < 5 {
            match next(&rx) {
                Msg::KeptSteps { .. } => {}
                Msg::KeptEnded {
                    end: FollowEnd::Ended,
                    ..
                } => ended += 1,
                other => panic!("expected a kept read's messages, got {other:?}"),
            }
        }

        // The starts and the ends in the log never stand more than two deep.
        let mut running = 0i64;
        let mut most = 0i64;
        let mut starts = 0;
        for line in std::fs::read_to_string(&log)
            .expect("the children logged")
            .lines()
        {
            match line.split_whitespace().next() {
                Some("start") => {
                    running += 1;
                    starts += 1;
                    most = most.max(running);
                }
                Some("end") => running -= 1,
                _ => {}
            }
        }
        assert_eq!(starts, 5, "every read ran");
        assert_eq!(most, 2, "never more than two reads ran at once");
        worker.shutdown();
    }

    #[test]
    fn chat_job_replies_with_its_outcome() {
        let dir = test_dir("chat-job-replies-with-its-outcome");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = ChatWorker::spawn(program, tx);

        worker.submit(&Effect::ChatSend {
            bot: BotId("hello".to_string()),
            text: "hi".to_string(),
        });

        assert_eq!(
            next_reply(&rx),
            Msg::ChatSent {
                bot: BotId("hello".to_string()),
                conversation: None,
                text: "hi".to_string(),
                outcome: Ok(ChatOk {
                    code: 0,
                    warning: None,
                }),
            }
        );
        worker.shutdown();
    }

    #[test]
    fn chat_job_reply_names_the_conversation_it_was_sent_in() {
        // The failed-line restore compares this field with the open conversation,
        // so a reply that drops it hands the line back to the wrong draft.
        let dir = test_dir("chat-job-reply-names-the-conversation");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = ChatWorker::spawn(program, tx);

        worker.submit(&Effect::ChatSendTo {
            bot: BotId("hello".to_string()),
            conversation: "side".to_string(),
            text: "hi".to_string(),
        });

        match next_reply(&rx) {
            Msg::ChatSent { conversation, .. } => assert_eq!(
                conversation.as_deref(),
                Some("side"),
                "the send result lost the conversation it was written in"
            ),
            other => panic!("expected a chat result, got {other:?}"),
        }
        worker.shutdown();
    }

    /// A send reports its step while it runs, and a stop handed to the worker ends that send,
    /// which replies with the exit of a run the operator stopped.
    #[test]
    fn chat_stop_ends_the_send_after_its_step_arrives() {
        let dir = test_dir("chat-stop-ends-the-send-after-its-step-arrives");
        let program = test_program(&dir.join("argv.log"), "chat-stoppable");
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = ChatWorker::spawn(program, tx);

        worker.submit(&Effect::ChatSend {
            bot: BotId("hello".to_string()),
            text: "hi".to_string(),
        });
        assert_eq!(
            next(&rx),
            Msg::ChatProgress {
                bot: BotId("hello".to_string()),
                step: "working".to_string(),
            }
        );
        worker.submit(&Effect::ChatStop);

        match next(&rx) {
            Msg::ChatSent { outcome, .. } => {
                assert_eq!(outcome.expect("a stopped send still appended").code, 1)
            }
            other => panic!("expected a chat result, got {other:?}"),
        }
        worker.shutdown();
    }

    #[test]
    fn chat_shutdown_returns_while_a_send_runs() {
        let dir = test_dir("chat-shutdown-returns-while-a-send-runs");
        let log = dir.join("argv.log");
        let program = test_program(&log, "chat-slow");
        let (tx, _rx) = mpsc::channel::<Msg>();
        let worker = ChatWorker::spawn(program, tx);

        worker.submit(&Effect::ChatSend {
            bot: BotId("hello".to_string()),
            text: "hi".to_string(),
        });
        // Long enough for the chat worker to have started the send.
        std::thread::sleep(Duration::from_millis(300));

        let started = Instant::now();
        worker.shutdown();
        let elapsed = started.elapsed();
        assert!(elapsed < Duration::from_millis(200), "{elapsed:?}");

        // The send outlives the worker, so its own line lands after the shutdown returned.
        let deadline = Instant::now() + Duration::from_secs(10);
        loop {
            let done = std::fs::read_to_string(&log)
                .unwrap_or_default()
                .lines()
                .any(|line| line == "fixture-chat-done");
            if done {
                break;
            }
            assert!(Instant::now() < deadline, "the send never finished");
            std::thread::sleep(Duration::from_millis(100));
        }
    }

    /// A status read reads the checkout's branch on the worker after it, and sends it once it
    /// differs from the last one sent, so the loop thread never starts git and an unchanged branch
    /// costs no message.
    #[test]
    fn a_status_read_sends_the_branch_once_it_changes() {
        let dir = test_dir("a-status-read-sends-the-branch");
        let log = dir.join("argv.log");
        let repo = dir.join("checkout");
        std::fs::create_dir_all(&repo).expect("the checkout folder is made");
        let git = |args: &[&str]| {
            std::process::Command::new("git")
                .args([
                    "-c",
                    "user.name=bots",
                    "-c",
                    "user.email=bots@example.invalid",
                ])
                .args(args)
                .current_dir(&repo)
                .output()
                .is_ok_and(|output| output.status.success())
        };
        // A machine with no git reads no branch, which the state's own case holds.
        if !git(&["init", "-q", "-b", "trunk"]) {
            return;
        }
        assert!(git(&["commit", "-q", "--allow-empty", "-m", "one"]));
        let mut program = test_program(&log, "ok");
        program.repo = repo.clone();
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        worker.submit(&Effect::Fetch {
            surface: Surface::Status,
            bot: None,
            generation: 1,
        });
        assert!(matches!(next(&rx), Msg::Fetched { .. }));
        assert_eq!(
            next(&rx),
            Msg::Branch {
                name: Some("trunk".to_string())
            }
        );

        // The same branch on the next read sends nothing, so the next message is the read alone.
        worker.submit(&Effect::Fetch {
            surface: Surface::Status,
            bot: None,
            generation: 2,
        });
        worker.submit(&Effect::Fetch {
            surface: Surface::Inbox,
            bot: None,
            generation: 3,
        });
        assert!(matches!(next(&rx), Msg::Fetched { generation: 2, .. }));
        assert!(matches!(next(&rx), Msg::Fetched { generation: 3, .. }));
        worker.shutdown();
    }

    /// A follow of the hello bot's newest run.
    fn follow_effect(id: u64) -> Effect {
        Effect::Follow {
            id,
            bot: BotId("hello".to_string()),
            run: None,
            after: 0,
        }
    }

    /// Whether a process is left, one that ended and was not waited for among them.
    fn lives(pid: &str) -> bool {
        std::process::Command::new("kill")
            .args(["-0", pid])
            .stderr(std::process::Stdio::null())
            .status()
            .expect("kill runs")
            .success()
    }

    /// A follow hands on its records and then how it ended, each under its own number.
    #[test]
    fn follow_worker_sends_the_steps_and_the_end() {
        let dir = test_dir("follow-worker-sends-the-steps");
        let program = test_program(&dir.join("argv.log"), "ok");
        let (tx, rx) = mpsc::channel::<Msg>();
        let mut worker = FollowWorker::spawn(program, tx);

        worker.submit(&follow_effect(7));
        let mut read = 0;
        loop {
            match next(&rx) {
                Msg::Steps {
                    id: 7,
                    records,
                    unread: 0,
                } => read += records.len(),
                Msg::FollowEnded { id: 7, end } => {
                    assert_eq!(end, crate::state::FollowEnd::Ended);
                    break;
                }
                other => panic!("expected the follow's own message, got {other:?}"),
            }
        }
        assert_eq!(read, 41);
        worker.shutdown();
    }

    /// The next follow starts only once the child of the last one is gone, however many are asked
    /// for at once, and quitting leaves no child behind.
    ///
    /// Each child ignores SIGTERM and says whether the child before it still lives.
    #[test]
    fn follow_worker_runs_one_child_at_a_time() {
        const SCRIPT: &str = r#"trap '' TERM
last="$(tail -n 1 "$0" 2>/dev/null)"
if [ -n "$last" ] && kill -0 "${last##* }" 2>/dev/null; then echo "overlap" >> "$0"; fi
echo "pid $$" >> "$0"
sleep 60"#;
        let dir = test_dir("follow-worker-runs-one-child");
        let log = dir.join("children.log");
        let mut program = test_program(&log, "ok");
        program.leading = vec![
            "-c".to_string(),
            SCRIPT.to_string(),
            log.display().to_string(),
        ];
        let (tx, rx) = mpsc::channel::<Msg>();
        let mut worker = FollowWorker::spawn(program, tx);
        let children = || -> Vec<String> {
            let text = std::fs::read_to_string(&log).unwrap_or_default();
            text.lines().map(str::to_string).collect()
        };
        let wait_for_children = |count: usize| {
            let deadline = Instant::now() + Duration::from_secs(15);
            while children().len() < count {
                assert!(Instant::now() < deadline, "{:?}", children());
                std::thread::sleep(Duration::from_millis(20));
            }
        };

        worker.submit(&follow_effect(1));
        wait_for_children(1);
        // The middle one is replaced before its turn comes, so it never starts a child.
        worker.submit(&follow_effect(2));
        worker.submit(&follow_effect(3));
        wait_for_children(2);

        let started = Instant::now();
        worker.shutdown();
        assert!(started.elapsed() < Duration::from_secs(1));

        let children = children();
        assert_eq!(children.len(), 2, "{children:?}");
        for child in &children {
            let pid = child
                .strip_prefix("pid ")
                .unwrap_or_else(|| panic!("{child}"));
            assert!(!lives(pid), "{child} is left");
        }
        assert!(rx.try_recv().is_err(), "a stopped follow sends nothing");
    }

    /// A stop right behind a follow is not lost, wherever the follow stands by then.
    #[test]
    fn follow_worker_keeps_a_stop_sent_at_once() {
        let dir = test_dir("follow-worker-keeps-a-stop");
        let log = dir.join("argv.log");
        let program = test_program(&log, "follow-hold");
        let (tx, rx) = mpsc::channel::<Msg>();
        let mut worker = FollowWorker::spawn(program, tx);

        for id in 0..10 {
            worker.submit(&follow_effect(id));
            // Another wait each time, so the stop meets the follow at another place.
            std::thread::sleep(Duration::from_millis(id * 5));
            worker.submit(&Effect::FollowStop);
        }
        // The worker still runs here, so only the stops can have ended the children.
        let started = Instant::now();
        std::thread::sleep(Duration::from_millis(300));
        loop {
            let left: Vec<String> = std::fs::read_to_string(&log)
                .unwrap_or_default()
                .lines()
                .filter_map(|line| line.strip_prefix("fixture-follow-pid "))
                .filter(|pid| lives(pid))
                .map(str::to_string)
                .collect();
            if left.is_empty() {
                break;
            }
            assert!(started.elapsed() < Duration::from_secs(1), "{left:?}");
            std::thread::sleep(Duration::from_millis(20));
        }
        assert!(
            !rx.try_iter()
                .any(|msg| matches!(msg, Msg::FollowEnded { .. })),
            "a stopped follow reports no end"
        );
        worker.shutdown();
    }

    #[test]
    fn chat_read_goes_to_the_transcript_call() {
        let dir = test_dir("chat-read-goes-to-the-transcript-call");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        worker.submit(&Effect::Fetch {
            surface: Surface::Chat,
            bot: Some(BotId("hello".to_string())),
            generation: 1,
        });

        match next(&rx) {
            Msg::Fetched {
                surface,
                generation,
                outcome,
            } => {
                assert_eq!(surface, Surface::Chat);
                assert_eq!(generation, 1);
                assert!(outcome.is_ok(), "{outcome:?}");
            }
            other => panic!("expected a fetch reply, got {other:?}"),
        }

        let calls = std::fs::read_to_string(&log).expect("the fixture logs its call");
        let first = calls.lines().next().expect("the fixture logged one call");
        assert!(first.starts_with("chat --transcript --json"), "{first}");
        assert!(first.ends_with("-- hello"), "{first}");
        worker.shutdown();
    }

    #[test]
    fn chat_read_without_a_bot_is_refused() {
        let dir = test_dir("chat-read-without-a-bot-is-refused");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let (tx, rx) = mpsc::channel::<Msg>();
        let worker = Worker::spawn(program, tx);

        worker.submit(&Effect::Fetch {
            surface: Surface::Chat,
            bot: None,
            generation: 1,
        });

        match next(&rx) {
            Msg::Fetched {
                surface,
                generation,
                outcome,
            } => {
                assert_eq!(surface, Surface::Chat);
                assert_eq!(generation, 1);
                let error = outcome.expect_err("a chat read needs a bot");
                assert_eq!(error.kind, FailKind::Spawn);
            }
            other => panic!("expected a fetch reply, got {other:?}"),
        }

        let calls = std::fs::read_to_string(&log).unwrap_or_default();
        assert!(calls.is_empty(), "{calls}");
        worker.shutdown();
    }

    /// A walk outside a repository that runs past its limit is given up as an empty list, as a
    /// slow `git ls-files` is, so a huge start folder never keeps the list waiting. The stand-in
    /// folder is walked with a limit already spent, and with time to spare it lists every file.
    #[test]
    fn tx_28_a_walk_past_the_limit_gives_no_files() {
        let dir = test_dir("files-slow-walk");
        for at in 0..50 {
            std::fs::write(dir.join(format!("f{at:02}.rs")), "").expect("a file is written");
        }
        assert_eq!(walk_files(&dir, Duration::ZERO), None);
        let listed = walk_files(&dir, LIST_LIMIT).expect("the walk ends inside the limit");
        assert_eq!(listed.len(), 50);
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// A `git ls-files` that runs past the two-second limit is given up, so the list is empty
    /// and the wait ends long before the slow program would.
    #[test]
    fn tx_28_a_git_past_the_limit_gives_no_files() {
        let dir = test_dir("files-slow-git");
        let git = dir.join("git");
        std::fs::write(&git, "#!/bin/sh\nexec sleep 5\n").expect("the fake git is written");
        let status = std::process::Command::new("chmod")
            .arg("755")
            .arg(&git)
            .status()
            .expect("chmod runs");
        assert!(status.success());
        let started = Instant::now();
        assert_eq!(git_files(git.as_os_str(), &dir), None);
        assert!(
            started.elapsed() < Duration::from_secs(3),
            "the listing waited {:?}",
            started.elapsed()
        );
        let _ = std::fs::remove_dir_all(&dir);
    }
}
