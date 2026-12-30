// ───────────────────────────────────────────────────────────────────
// MODULE: Draw Loop
// ───────────────────────────────────────────────────────────────────

//! The loop that draws a frame and reads the next message.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::VecDeque;
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use ratatui::backend::{Backend, ClearType};
use ratatui::layout::{Position, Rect};
use ratatui::Terminal;

use crate::cli::Program;
use crate::data::{ChatWorker, FollowWorker, ThreadGuard, Worker};
use crate::event::EventSource;
use crate::ids::ItemId;
use crate::keys::{Action, Key};
use crate::notify_osc::OscBackend;
use crate::paste_burst::{CharDecision, FlushResult, PasteBurst};
use crate::screens::buttons::{button_at, buttons};
use crate::state::{
    card::Enter, Button, ConfirmLine, Effect, Focus, Locks, Msg, Settings, Source, State,
    StatusLine,
};
use crate::style::look::ThemeName;
use crate::{Options, Stored};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The loop's own state, its channel ends and the worker it hands effects to.
pub struct App<'t, B: Backend> {
    terminal: &'t mut Terminal<B>,
    /// Everything the reducer reads and the view draws.
    pub state: State,
    rx: Receiver<Msg>,
    tx: Sender<Msg>,
    worker: Option<Worker>,
    chat: Option<ChatWorker>,
    follow: Option<FollowWorker>,
    opts: Options,
    bell: bool,
    /// Whether a failed run posts a notice too, off unless the start asked for it.
    bell_failed: bool,
    /// The desktop notification a new item posts, or `None` for the plain bell.
    notifier: Option<OscBackend>,
    /// The waiting items a notice has already named, absent until the first inbox read sets them,
    /// so a read that swaps one item for another still rings for the new one.
    noticed: Option<Vec<ItemId>>,
    /// The failed runs a notice has already named, absent until the first status read sets them.
    noticed_failed: Option<Vec<(String, String)>>,
    /// The run ids a `run failed` notice has named. A failure notice's item id is its run's id, so
    /// the notice for the item and the one for the failed run, which arrive on two different
    /// reads, post once between them.
    rung_failed: Vec<String>,
    /// The open count the title last named, so a count that did not change writes nothing.
    title: Option<usize>,
    out: Box<dyn std::io::Write + Send>,
    /// Whether the working mark is moving, shared with the event source so it ticks faster only
    /// then.
    working: Arc<AtomicBool>,
    /// The paste-burst detector every message from the event source passes through.
    burst: PasteBurst,
    /// Where a copy goes.
    clipboard: crate::clipboard::Clipboard,
    /// The program that opens a web link, with any arguments before the link.
    opener: Vec<String>,
    /// When the window last came to the front, absent until it did.
    focused_at: Option<Instant>,
    /// The buttons of the last whole frame, and since when each stands in its place.
    stood: Vec<(Button, Rect, Instant)>,
    /// The last press: when, on which cell, and how many quick presses on that cell it ends.
    last_click: Option<(Instant, u16, u16, u8)>,
    /// The line the last whole frame showed for an `Enter` to send, and since when it has stood
    /// unchanged, so that `Enter` waits for the line to have stood.
    line_since: Option<(SendLine, Instant)>,
    /// When the last `Enter` reached the loop, so a doubled or held key sends at most once.
    last_enter: Option<Instant>,
    /// The size of the last whole frame, so a resize starts the send line's wait anew.
    last_frame_size: Option<(u16, u16)>,
    /// The times the input thread read each terminal event, shared with the event source.
    stamps: crate::event::StampQueue,
    /// The synchronized-output bracket each frame is drawn inside, absent on a test terminal. It
    /// also turns mouse capture on and off while the screen runs.
    bracket: Option<crate::terminal::Bracket>,
    /// Where a changed setting is kept, absent on a screen that keeps none.
    kept: Option<Kept>,
}

/// What a start hands the loop so a setting changed on screen is kept.
#[derive(Clone, Debug, Default)]
pub struct SettingsStart {
    /// The settings file, absent when the environment names no folder for it.
    pub path: Option<PathBuf>,
    /// The settings something else decided for this start.
    pub locks: Locks,
}

/// The settings file and the choices last read from it or set here. A setting held for this start
/// keeps the file's value here, so saving another one never writes the flag into the file.
struct Kept {
    path: Option<PathBuf>,
    stored: Stored,
}

/// What a start asked the bell for: a notice for each new waiting item under `--bell`, and one
/// for each failed run as well under `--bell-failed`.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Bell {
    /// A new waiting item posts a notice.
    pub items: bool,
    /// A failed run posts a notice too.
    pub failed: bool,
}

impl From<bool> for Bell {
    /// The plain `--bell` start: notices for waiting items, none for failed runs.
    fn from(items: bool) -> Bell {
        Bell {
            items,
            failed: false,
        }
    }
}

/// How long a button stands in its place, and a window at the front, before a press counts as meant
/// for the button. A hand that was already on its way lands within it.
const SETTLE: Duration = Duration::from_millis(300);

/// How long a line that an `Enter` would send, on a card or in the command menu, must stand
/// unchanged before it does.
const SEND_WAIT: Duration = Duration::from_millis(350);
/// How long since the last `Enter` before one sends: a doubled or held key can approve a command
/// nobody meant to approve. A held key by default repeats for the first time after 500 to 660 ms
/// on the systems the app runs on, and that is no second press.
const REPEAT_WAIT: Duration = Duration::from_millis(700);

/// A line an `Enter` would send, as a frame showed it.
#[derive(Clone, Debug, PartialEq, Eq)]
enum SendLine {
    /// The send line of the open card, with the card's turn.
    Card(ItemId, u64),
    /// The confirm line of the command menu.
    Menu(ConfirmLine),
}

/// How soon a second press on the same cell counts as a double-click, and a third as a triple.
pub const MULTI_CLICK: Duration = Duration::from_millis(500);

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The terminal title for a count of open items.
pub fn title_text(open: usize) -> String {
    if open == 0 {
        "bots".to_string()
    } else {
        format!("! {open} waiting - bots")
    }
}

/// How the line for a settings file that did not take a change begins.
const SAVE_FAILED: &str = "Could not save settings:";

/// The kind of the inbox item the runtime files when a run fails.
const FAILURE_NOTICE: &str = "failure-notice";

impl<'t, B: Backend> App<'t, B> {
    /// Builds the loop and starts its worker.
    pub fn new(terminal: &'t mut Terminal<B>, program: Program, opts: Options) -> App<'t, B> {
        let (tx, rx) = mpsc::channel::<Msg>();
        // The checkout names this screen's own identity, so it is read before the program moves on.
        let mut state = State {
            // Every clock the screen draws reads the machine's own zone, because a routine's next
            // fire is a time the operator has to act on.
            local_offset: crate::local_offset,
            mouse: opts.mouse,
            flat_boxes: flat_boxes(&opts),
            editor: crate::external_editor::resolve_editor_command().ok(),
            select: opts.select,
            alt_key: crate::keys::AltKey::of_this_system(),
            settings: crate::state::Settings {
                theme: match opts.mono || opts.theme == crate::style::look::ThemeName::Mono {
                    true => "mono",
                    false => "dark",
                },
                ascii: opts.ascii,
                no_motion: opts.no_motion,
                bell: false,
                bell_failed: false,
                locks: Locks::default(),
            },
            // The screen opens on Chat with the composer focused, and the checkout names its own
            // identity, so it is read before the program moves on.
            ..crate::state::start_state(Some(program.repo.to_string_lossy().into_owned()))
        };
        // An answer given at a terminal carries this name, so the page can say which one was yours.
        state.timelines.operator = std::env::var("USER").ok().filter(|name| !name.is_empty());
        // The loop thread never starts a process, so every read and write goes to the read worker
        // and every chat send to the chat worker.
        let chat = ChatWorker::spawn(program.clone(), tx.clone());
        let follow = FollowWorker::spawn(program.clone(), tx.clone());
        let worker = Worker::spawn(program, tx.clone());
        App {
            terminal,
            state,
            rx,
            tx,
            worker: Some(worker),
            chat: Some(chat),
            follow: Some(follow),
            opts,
            bell: false,
            bell_failed: false,
            notifier: None,
            noticed: None,
            noticed_failed: None,
            rung_failed: Vec::new(),
            title: None,
            out: Box::new(std::io::stdout()),
            working: Arc::new(AtomicBool::new(false)),
            burst: PasteBurst::default(),
            last_click: None,
            line_since: None,
            last_enter: None,
            last_frame_size: None,
            stamps: Arc::new(Mutex::new(VecDeque::new())),
            focused_at: None,
            stood: Vec::new(),
            clipboard: crate::clipboard::Clipboard::from_env(),
            opener: vec![if cfg!(target_os = "macos") {
                "open".to_string()
            } else {
                "xdg-open".to_string()
            }],
            bracket: None,
            kept: None,
        }
    }

    /// Keeps the settings changed on screen in the file a start names.
    pub fn keep_settings(&mut self, start: SettingsStart) {
        self.state.settings.locks = start.locks;
        let stored = start.path.as_deref().and_then(Stored::read);
        self.kept = Some(Kept {
            path: start.path,
            stored: stored.unwrap_or_default(),
        });
    }

    /// Puts the settings the last message changed into effect and saves them, before the next
    /// frame and the next key.
    fn apply_settings(&mut self, before: Settings, mouse_before: bool) {
        let after = self.state.settings;
        let mouse = self.state.mouse;
        if after == before && mouse == mouse_before {
            return;
        }
        let mono = after.theme == "mono";
        self.opts.mono = mono;
        self.opts.theme = if mono {
            ThemeName::Mono
        } else {
            ThemeName::Dark
        };
        self.opts.ascii = after.ascii;
        self.opts.no_motion = after.no_motion;
        self.opts.mouse = mouse;
        self.state.flat_boxes = flat_boxes(&self.opts);
        self.bell = after.bell;
        self.bell_failed = after.bell_failed;
        if mouse != mouse_before {
            if let Some(bracket) = &self.bracket {
                bracket.set_mouse(mouse);
            }
        }
        self.save_settings(before, mouse_before);
    }

    /// Writes the file whole with the changed choices. It is read again first, so a choice another
    /// screen saved before this one stays.
    fn save_settings(&mut self, before: Settings, mouse_before: bool) {
        let Some(kept) = self.kept.as_mut() else {
            return;
        };
        let after = self.state.settings;
        let mut stored = kept
            .path
            .as_deref()
            .and_then(Stored::read)
            .unwrap_or(kept.stored);
        if after.theme != before.theme {
            stored.mono = after.theme == "mono";
        }
        if self.state.mouse != mouse_before {
            stored.mouse = self.state.mouse;
        }
        if (after.bell, after.bell_failed) != (before.bell, before.bell_failed) {
            stored.notices = Bell {
                items: after.bell,
                failed: after.bell_failed,
            };
        }
        if after.no_motion != before.no_motion {
            stored.motion = !after.no_motion;
        }
        if after.ascii != before.ascii {
            stored.ascii = after.ascii;
        }
        kept.stored = stored;
        let failed = match kept.path.as_deref() {
            Some(path) => stored
                .write(path)
                .err()
                .map(|error| format!("{}: {error}", path.display())),
            None => Some("set HOME or XDG_CONFIG_HOME to name a folder".to_string()),
        };
        match failed {
            Some(reason) => {
                self.state.last_error = Some(StatusLine {
                    source: Source::Shell,
                    text: crate::text::printable(&format!("{SAVE_FAILED} {reason}")),
                });
            }
            // A line about an earlier write is no longer true.
            None => {
                let stale = self.state.last_error.as_ref();
                if stale.is_some_and(|line| line.text.starts_with(SAVE_FAILED)) {
                    self.state.last_error = None;
                }
            }
        }
    }

    /// Replaces the program that opens a web link, so a test opens nothing.
    pub fn set_opener(&mut self, opener: Vec<String>) {
        self.opener = opener;
    }

    /// Opens one web link on a thread of its own, and leaves a toast when it fails.
    fn open_url(&mut self, url: String) {
        let Some((program, before)) = self.opener.split_first() else {
            return;
        };
        let program = program.clone();
        let mut args = before.to_vec();
        args.push(url);
        let tx = self.tx.clone();
        std::thread::spawn(move || {
            if let Err(reason) = crate::cli::run_helper(&program, &args, None) {
                let _ = tx.send(Msg::Toast {
                    text: format!("Open failed: {reason}"),
                    failed: true,
                });
            }
        });
    }

    /// Replaces the paths a copy takes, so a test copies through tools it names.
    pub fn set_clipboard(&mut self, clipboard: crate::clipboard::Clipboard) {
        self.clipboard = clipboard;
    }

    /// Copies one selection: OSC 52 goes out through the sink at once, and the tools run on a
    /// thread of their own, since the loop thread starts no process, and report back as a message.
    fn copy(&mut self, text: String) {
        let written = self.clipboard.osc52
            && write!(self.out, "{}", crate::clipboard::osc52(&text)).is_ok()
            && self.out.flush().is_ok();
        let clipboard = self.clipboard.clone();
        let tx = self.tx.clone();
        std::thread::spawn(move || {
            let _ = tx.send(Msg::Copied(clipboard.run_tools(&text, written)));
        });
    }

    /// A second sender, for the event source and the worker.
    pub fn sender(&self) -> Sender<Msg> {
        self.tx.clone()
    }

    /// The flag the event source reads to tick faster while the working mark moves.
    pub fn working(&self) -> Arc<AtomicBool> {
        Arc::clone(&self.working)
    }

    /// Turns the bell on or off.
    pub fn set_bell(&mut self, on: bool) {
        self.bell = on;
        self.state.settings.bell = on;
    }

    /// Turns the notice a failed run posts on or off.
    pub fn set_bell_failed(&mut self, on: bool) {
        self.bell_failed = on;
        self.state.settings.bell_failed = on;
    }

    /// Sets the desktop notification a rise in the open count posts, or `None` for the plain bell.
    pub fn set_notifier(&mut self, notifier: Option<OscBackend>) {
        self.notifier = notifier;
    }

    /// Replaces the sink the screen writes outside the frame.
    pub fn set_out(&mut self, out: Box<dyn std::io::Write + Send>) {
        self.out = out;
    }

    /// Sets the bracket each frame is drawn inside, or `None` on a terminal that has none.
    pub fn set_bracket(&mut self, bracket: Option<crate::terminal::Bracket>) {
        self.bracket = bracket;
    }

    /// Writes the terminal title for a count of open items and remembers the count it named.
    ///
    /// The title goes through the sink, so a test can read it, and a write that fails is dropped,
    /// so a screen whose reader has gone never turns a title into a failure.
    pub fn write_title(&mut self, open: usize) {
        let _ = write!(self.out, "\x1b]2;{}\x1b\\", title_text(open));
        let _ = self.out.flush();
        self.title = Some(open);
    }

    /// Hands the terminal to the editor on a file holding the draft, then puts the file back as the
    /// draft and paints every cell again.
    ///
    /// The input loop stops reading first, so every key typed into the editor reaches it, and the
    /// modes go off around the editor as they do around a stop, so it inherits none of the
    /// screen's and the screen gets its mouse capture, bracketed paste and keyboard flags back.
    fn open_editor(&mut self, command: &[String], draft: &str) {
        let _idle = crate::event::pause_input(Duration::from_millis(1500));
        let outcome =
            crate::terminal::run_outside(|| crate::external_editor::run_editor(draft, command));
        crate::terminal::drop_interrupt();
        crate::event::resume_input();
        self.repaint();
        // Leaving the modes popped the title the screen pushed, so write it again.
        if let Some(open) = self.title {
            self.write_title(open);
        }
        crate::update::chat::on_editor_done(
            &mut self.state,
            outcome.map_err(|error| error.to_string()),
        );
    }

    /// Hands the terminal to the editor on one file, as the draft editor does, then draws whole
    /// and says how the edit went.
    fn edit_file(&mut self, command: &[String], path: &std::path::Path) {
        let _idle = crate::event::pause_input(Duration::from_millis(1500));
        let outcome =
            crate::terminal::run_outside(|| crate::external_editor::edit_file(path, command));
        crate::terminal::drop_interrupt();
        crate::event::resume_input();
        self.repaint();
        // Leaving the modes popped the title the screen pushed, so write it again.
        if let Some(open) = self.title {
            self.write_title(open);
        }
        crate::update::lists::on_bot_edited(
            &mut self.state,
            path,
            outcome.map_err(|error| error.to_string()),
        );
    }

    /// Paints every cell of the next frame again without asking the terminal anything.
    ///
    /// The clear asks for no cursor position and leaves both buffers blank, so a terminal that
    /// never answers a cursor request still gets every cell back rather than the cells that
    /// changed.
    fn repaint(&mut self) {
        let _ = self.terminal.backend_mut().clear_region(ClearType::All);
        self.terminal.swap_buffers();
    }

    /// Reduces one message, hands off its effects and reports a quit.
    pub fn handle(&mut self, msg: Msg) -> Option<i32> {
        let (settings, mouse) = (self.state.settings, self.state.mouse);
        let effects = crate::update::update(&mut self.state, msg);
        self.apply_settings(settings, mouse);
        // The event source ticks faster only while the working mark moves, so the flag follows
        // every message that can start or end a send.
        // A still screen draws no steps, so it never asks for them.
        let moving = crate::state::spinner_moving(&self.state) && !self.opts.no_motion;
        self.working.store(moving, Ordering::Relaxed);
        self.ring_on_new();
        self.retitle();
        for effect in effects {
            match effect {
                // A quit ends the loop at once, so nothing queued behind it is sent.
                Effect::Quit { code } => {
                    self.shutdown();
                    return Some(code);
                }
                // The repaint leaves both buffers blank, so the next draw paints every cell.
                Effect::Redraw => self.repaint(),
                Effect::Copy { text } => self.copy(text),
                Effect::OpenUrl { url } => self.open_url(url),
                // The modes are off across the stop, so the screen is repainted and the page read
                // again once the shell hands it back. A screen with no shell to stop to says so
                // and keeps drawing, because nothing would continue a screen that stopped itself.
                Effect::Suspend => {
                    if crate::terminal::suspend() {
                        self.repaint();
                        // Leaving the modes popped the title the screen pushed, so write it again.
                        if let Some(open) = self.title {
                            self.write_title(open);
                        }
                        for effect in crate::update::reads::refresh(&mut self.state) {
                            if let Some(worker) = &self.worker {
                                worker.submit(&effect);
                            }
                        }
                    } else {
                        self.state.last_error = Some(StatusLine {
                            source: Source::Shell,
                            text: "Ctrl+Z: no shell to suspend to".to_string(),
                        });
                    }
                }
                Effect::OpenEditor { command, draft } => self.open_editor(&command, &draft),
                Effect::EditFile { command, path } => self.edit_file(&command, &path),
                // The listing runs `git` or walks the folder, so it runs off the loop thread and
                // its answer comes back as a message.
                Effect::ListFiles { id } => {
                    let tx = self.tx.clone();
                    std::thread::spawn(move || {
                        let files = std::env::current_dir()
                            .map(|dir| crate::data::list_files(&dir))
                            .unwrap_or_default();
                        let _ = tx.send(Msg::FilesListed { id, files });
                    });
                }
                Effect::Fetch { .. }
                | Effect::FetchRefresh { .. }
                | Effect::FetchConversation { .. }
                | Effect::Answer { .. }
                | Effect::SendAnswer(_)
                | Effect::TakeBack { .. }
                | Effect::TakePermission { .. }
                | Effect::FetchPermissions { .. }
                | Effect::Verb { .. }
                | Effect::ListConversations { .. }
                | Effect::FetchShow { .. }
                | Effect::FetchGrants { .. }
                | Effect::FetchRun { .. }
                | Effect::FetchRunSteps { .. }
                | Effect::RenameConversation { .. } => {
                    if let Some(worker) = &self.worker {
                        worker.submit(&effect);
                    }
                }
                Effect::ChatSend { .. } | Effect::ChatSendTo { .. } | Effect::ChatStop => {
                    if let Some(chat) = &self.chat {
                        chat.submit(&effect);
                    }
                }
                Effect::Follow { .. } | Effect::FollowStop => {
                    if let Some(follow) = &mut self.follow {
                        follow.submit(&effect);
                    }
                }
            }
        }
        None
    }

    /// Hands one message to the reducer through the paste-burst detector, at the time the loop
    /// took it from its channel. Messages that queued behind a slow draw share one time.
    ///
    /// A terminal without bracketed paste sends a paste as a fast run of keys. A run inside the
    /// detector's window reaches the reducer as one paste, so it is one draft edit and never a
    /// shortcut, a confirm or a send. A key typed at a person's pace waits one window and then
    /// reaches the reducer as that key.
    pub fn feed(&mut self, msg: Msg, now: Instant) -> Option<i32> {
        // A quick second or third press on one cell is a double- or triple-click, reduced after
        // the press itself, so the press keeps every meaning a single click has.
        let multi = match msg {
            Msg::Press { column, row } => {
                let button = button_at(&self.state, column, row);
                let too_soon = self.presses_too_soon(button.as_ref(), (column, row), now);
                let multi = self.count_click(column, row, now);
                self.state.press_held = too_soon || multi.is_some();
                // The words of a button are nothing to select.
                multi.filter(|_| button.is_none())
            }
            Msg::Focus { focused: true } => {
                self.focused_at = Some(now);
                None
            }
            _ => None,
        };
        // An `Enter` that would send the open card, or say yes on the menu's confirm line, is
        // dropped until that line has stood unchanged for SEND_WAIT and no `Enter` came inside
        // REPEAT_WAIT, so a doubled or held key approves nothing nobody meant to approve. Every
        // `Enter` restarts that wait, one that was dropped or did nothing included, because it can
        // be the first of a held key whose repeat would otherwise send. An `Enter` the paste
        // detector would take as a line of a run stays a line of the paste and never waits, and
        // never restarts the wait either, so the last line of a paste does not delay a later meant
        // `Enter`.
        if let Msg::Key(key @ (Key::Enter | Key::ShiftEnter | Key::AltEnter)) = &msg {
            // A key the detector still holds goes first, because the reducer lets it go before it
            // reads this `Enter`: the guard must judge the same state the reducer will see.
            if self.takes_text() {
                if let Some(code) = self.flush_burst(now) {
                    return Some(code);
                }
            }
            // Only a plain `Enter` can be a line of a paste run.
            let in_paste = *key == Key::Enter
                && self.takes_text()
                && (self.burst.is_active() || self.burst.direct_insert_newline_should_insert(now));
            let previous = if in_paste {
                self.last_enter
            } else {
                self.last_enter.replace(now)
            };
            let asked = match crate::update::action_of(&self.state, key) {
                Some(Action::CardEnter) => self
                    .state
                    .card
                    .as_ref()
                    .filter(|card| matches!(card.enter(), Enter::Send(_)))
                    .map(|card| SendLine::Card(card.facts().item.clone(), card.turn())),
                Some(Action::PaletteConfirm) => {
                    crate::layout::palette::confirm_frame(&self.state).map(SendLine::Menu)
                }
                _ => None,
            };
            if let Some(asked) = asked {
                let stood = self.line_since.as_ref().is_some_and(|(line, since)| {
                    *line == asked && now.saturating_duration_since(*since) >= SEND_WAIT
                });
                let spaced =
                    previous.is_none_or(|at| now.saturating_duration_since(at) >= REPEAT_WAIT);
                if !(in_paste || (stood && spaced)) {
                    return None;
                }
            }
        }
        let code = self.feed_one(msg, now);
        if code.is_some() {
            return code;
        }
        multi.and_then(|msg| self.handle(msg))
    }

    /// Whether a press came too soon to be meant for the button under it.
    fn presses_too_soon(&self, button: Option<&Button>, cell: (u16, u16), now: Instant) -> bool {
        let (column, row) = cell;
        let Some(button) = button else {
            return self.presses_footer_again(row, now);
        };
        let within = |at: Instant, time| now.saturating_duration_since(at) < time;
        // The click that brings the window to the front is meant for the window. A terminal can
        // send it before or after it says that it has focus.
        let arrives = self.state.focus == Focus::Unfocused
            || self.focused_at.is_some_and(|at| within(at, SETTLE));
        // What sends can come to stand near the answer that was just chosen, so no press right
        // after another one sends.
        let after = matches!(button, Button::Send(_) | Button::Footer(Key::Enter, _))
            && self
                .last_click
                .is_some_and(|(at, ..)| within(at, MULTI_CLICK));
        // Messages that wait together are read before the next frame, so a button can have moved
        // here while the screen still shows it, or another one, in the old place.
        let stands = self.stood.iter().any(|(shown, cells, since)| {
            shown == button && cells.contains(Position::new(column, row)) && !within(*since, SETTLE)
        });
        arrives || after || !stands || self.presses_footer_again(row, now)
    }

    /// Whether a press on the footer follows another one there too fast to be meant for a new hint.
    /// Any cell of the row counts, because a hand moves the pointer a little between two presses.
    fn presses_footer_again(&self, row: u16, now: Instant) -> bool {
        row + 1 == self.state.size.rows
            && self.last_click.is_some_and(|(at, _, last, _)| {
                last == row && now.saturating_duration_since(at) <= MULTI_CLICK
            })
    }

    /// Counts a press on a cell against the last one and gives the multi-click it makes.
    fn count_click(&mut self, column: u16, row: u16, now: Instant) -> Option<Msg> {
        let count = match self.last_click {
            Some((at, c, r, n))
                if c == column && r == row && now.saturating_duration_since(at) <= MULTI_CLICK =>
            {
                (n + 1).min(3)
            }
            _ => 1,
        };
        self.last_click = Some((now, column, row, count));
        (count >= 2).then_some(Msg::MultiClick { column, row, count })
    }

    /// Hands one message to the reducer through the paste-burst detector.
    fn feed_one(&mut self, msg: Msg, now: Instant) -> Option<i32> {
        // A run means a paste only where a paste lands. Every other screen binds its keys and
        // drops a paste, so there the keys pass straight through and keys that arrive together,
        // from a link that batches its writes or a loop that fell behind, each still act.
        if !self.takes_text() {
            if let Some(code) = self.release_burst() {
                return Some(code);
            }
            self.burst.clear_window_after_non_char();
            return self.handle(msg);
        }
        // A held key or a finished run that fell due is let go before the new message, so the
        // detector never drops a held key for the next one.
        if let Some(code) = self.flush_burst(now) {
            return Some(code);
        }
        match msg {
            Msg::Key(Key::Char(ch)) => self.burst_char(ch, now),
            Msg::Key(Key::Enter) => {
                // An Enter inside a run, or just after one, is a line of the paste.
                if self.burst.append_control_char_if_active('\n', now) {
                    return None;
                }
                // A character the detector never holds is already in the draft, so a return
                // right behind it is a line of the same paste too.
                if self.burst.direct_insert_newline_should_insert(now) {
                    return self.handle(Msg::Paste("\n".to_string()));
                }
                self.handle(msg)
            }
            // A Tab inside a run is a character of the paste, so a pasted tab never moves the keys
            // to the other zone.
            Msg::Key(Key::Tab) if self.burst.append_control_char_if_active('\t', now) => None,
            Msg::Key(_) => {
                if let Some(code) = self.release_burst() {
                    return Some(code);
                }
                self.burst.clear_window_after_non_char();
                self.handle(msg)
            }
            Msg::Paste(_) => {
                if let Some(code) = self.release_burst() {
                    return Some(code);
                }
                self.burst.clear_after_explicit_paste();
                self.handle(msg)
            }
            other => self.handle(other),
        }
    }

    /// Whether a typed line holds the keys: the chat draft while typing, or an open overlay or
    /// menu, whose answer draft, filter and confirm line read a run as one paste.
    ///
    /// The live view takes no text, though it keeps the chat's mode for when it closes, so its keys
    /// each act however fast they come.
    fn takes_text(&self) -> bool {
        let state = &self.state;
        state.live.is_none()
            && (state.overlay.is_some()
                || state.palette.is_some()
                || state.chat_view.mode == crate::state::ChatMode::Typing)
    }

    /// Lets go of a held key or a finished run once its window has passed.
    pub fn flush_burst(&mut self, now: Instant) -> Option<i32> {
        let flushed = self.burst.flush_if_due(now);
        self.apply_flush(flushed)
    }

    /// How long the loop may wait for a message before a held key or a run falls due.
    fn burst_wait(&self) -> Option<Duration> {
        self.burst
            .is_active()
            .then(PasteBurst::recommended_flush_delay)
    }

    /// Lets go of whatever the detector holds at once, before a message that is not a run's key.
    fn release_burst(&mut self) -> Option<i32> {
        let flushed = self.burst.flush_pending();
        self.apply_flush(flushed)
    }

    /// Hands what the detector let go to the reducer: a run as one paste, a held key as itself.
    fn apply_flush(&mut self, flushed: FlushResult) -> Option<i32> {
        match flushed {
            FlushResult::Paste(text) => self.handle(Msg::Paste(text)),
            FlushResult::Typed(ch) => self.handle(Msg::Key(Key::Char(ch))),
            FlushResult::None => None,
        }
    }

    /// Runs one plain character through the detector and applies its decision.
    fn burst_char(&mut self, ch: char, now: Instant) -> Option<i32> {
        // A non-ASCII character is never held, because an input method's text would seem to lag.
        let decision = if ch.is_ascii() {
            Some(self.burst.on_plain_char(ch, now))
        } else {
            self.burst.on_plain_char_no_hold(now)
        };
        match decision {
            Some(CharDecision::RetainFirstChar) => None,
            Some(CharDecision::BeginBufferFromPending | CharDecision::BufferAppend) => {
                self.burst.append_char_to_buffer(ch, now);
                None
            }
            // The keys before this one already reached the reducer one by one, and only the
            // reducer holds the text they made, so the run is held from this key on rather than
            // taken back out of the draft.
            Some(CharDecision::BeginBuffer { .. }) => {
                self.burst.begin_with_retro_grabbed(String::new(), now);
                self.burst.append_char_to_buffer(ch, now);
                None
            }
            // A character the detector never holds lands at once, so a key it still holds goes
            // first and the run keeps its order.
            None => {
                if let Some(code) = self.release_burst() {
                    return Some(code);
                }
                self.handle(Msg::Key(Key::Char(ch)))
            }
        }
    }

    /// Posts one notice for the questions a read found waiting that no notice has named yet,
    /// naming the bot and the first words of the oldest question, and one `run failed` notice per
    /// bot for a new failure notice, or for a new failed run when that kind is on. The first read
    /// of each surface sets what counts as already named, so a start rings for nothing that was
    /// there before it.
    fn ring_on_new(&mut self) {
        // The items come oldest first, so the notice names the oldest new question.
        let waiting: Vec<(ItemId, String, String, bool)> = crate::state::waiting_items(&self.state)
            .into_iter()
            .map(|item| {
                (
                    item.id.clone(),
                    item.bot_id.clone(),
                    crate::model::asked_text(&item.facts, &item.question).to_string(),
                    item.kind.as_deref() == Some(FAILURE_NOTICE),
                )
            })
            .collect();
        let mut failed_runs: Vec<(String, String)> = Vec::new();
        if self.state.open_count.is_some() {
            let ids: Vec<ItemId> = waiting.iter().map(|item| item.0.clone()).collect();
            let fresh: Vec<&(ItemId, String, String, bool)> = match &self.noticed {
                Some(noticed) => waiting
                    .iter()
                    .filter(|item| !noticed.contains(&item.0))
                    .collect(),
                None => Vec::new(),
            };
            // Items still waiting stay named, so an answer that lands and a later read that lists
            // the item again post nothing.
            let mut kept = ids;
            if let Some(noticed) = &self.noticed {
                let older: Vec<ItemId> = noticed
                    .iter()
                    .filter(|id| !kept.contains(id))
                    .cloned()
                    .collect();
                kept.extend(older);
            }
            self.noticed = Some(kept);
            // A failure notice is news of a failed run, so it rings as one and not as a question.
            let questions: Vec<_> = fresh.iter().filter(|item| !item.3).collect();
            for item in fresh.iter().filter(|item| item.3) {
                failed_runs.push((item.1.clone(), item.0 .0.clone()));
            }
            if let Some((_, bot, question, _)) = questions.first().map(|item| **item) {
                let bot = crate::state::bot_name(&self.state, bot);
                let more = match questions.len() {
                    1 => String::new(),
                    n => format!(" (+{} more)", n - 1),
                };
                let text = format!("bots: {bot} asks: {}{more}", first_words(question));
                self.ring(&text);
            }
        }
        if self.state.status.last_ok_at.is_some() {
            let failed = crate::state::failed_runs(&self.state);
            let fresh: Vec<(String, String)> = match &self.noticed_failed {
                Some(noticed) => failed
                    .iter()
                    .filter(|run| !noticed.contains(run))
                    .cloned()
                    .collect(),
                None => Vec::new(),
            };
            let mut kept = failed;
            if let Some(noticed) = &self.noticed_failed {
                let older: Vec<(String, String)> = noticed
                    .iter()
                    .filter(|run| !kept.contains(run))
                    .cloned()
                    .collect();
                kept.extend(older);
            }
            self.noticed_failed = Some(kept);
            if self.bell_failed {
                failed_runs.extend(fresh);
            }
        }
        for (bot, run) in failed_runs {
            if self.rung_failed.contains(&run) {
                continue;
            }
            self.rung_failed.push(run);
            let bot = crate::state::bot_name(&self.state, &bot);
            self.ring(&format!("bots: {bot} run failed"));
        }
    }

    /// Posts one desktop notification, or rings the plain bell on a terminal that shows none.
    /// Inside tmux it does both.
    ///
    /// A write that fails is dropped, so a screen whose reader has gone never turns a bell into a
    /// failure.
    fn ring(&mut self, text: &str) {
        if !self.bell {
            return;
        }
        // A terminal that has focus is being watched, so the news is on the screen already. The
        // caller has recorded it as named either way, so it is never posted late on a focus loss.
        // A terminal that never reports focus rings as it always did.
        if self.state.focus == crate::state::Focus::Focused {
            return;
        }
        if let Some(notifier) = self.notifier.as_mut() {
            let _ = notifier.notify(&mut self.out, text);
            // tmux drops the wrapped sequence by default and while the pane is hidden, so the
            // plain bell follows it there and the flag always alerts something.
            if !notifier.passes_through_tmux() {
                return;
            }
        }
        let _ = self.out.write_all(&[0x07]);
        let _ = self.out.flush();
    }

    /// Rewrites the terminal title when the count of open items changed.
    ///
    /// The count is compared with the one the title already names, so the start write of `bots`
    /// is not repeated by a first read that finds nothing open.
    fn retitle(&mut self) {
        let Some(after) = self.state.open_count else {
            return;
        };
        if self.title == Some(after) {
            return;
        }
        self.write_title(after);
    }

    /// Handles worker replies, a Msg::ChatSent from the chat worker included, until nothing is in flight, false on timeout.
    pub fn settle(&mut self, deadline: Duration) -> bool {
        let started = Instant::now();
        loop {
            if self.idle() {
                return true;
            }
            let Some(left) = deadline.checked_sub(started.elapsed()) else {
                return false;
            };
            match self.rx.recv_timeout(left) {
                Ok(msg) => {
                    if self.handle(msg).is_some() {
                        return true;
                    }
                }
                Err(_) => return false,
            }
        }
    }

    /// Reduces the next message on the channel, waiting up to `wait` for one, and reports whether
    /// one came.
    pub fn pump(&mut self, wait: Duration) -> bool {
        match self.rx.recv_timeout(wait) {
            Ok(msg) => {
                self.handle(msg);
                true
            }
            Err(_) => false,
        }
    }

    /// Draws one frame from the state.
    pub fn draw(&mut self) {
        let _ = self.try_draw();
    }

    /// Stops the workers, once, however the loop leaves. The follow goes first, since its child
    /// would stay open longest. The chat worker is let go, never joined.
    fn shutdown(&mut self) {
        if let Some(follow) = self.follow.take() {
            follow.shutdown();
        }
        if let Some(worker) = self.worker.take() {
            worker.shutdown();
        }
        if let Some(chat) = self.chat.take() {
            chat.shutdown();
        }
    }

    /// Whether no read is out, no answer is waiting for its reply, no verb is waiting for its
    /// reply and no chat send or conversation list read is out.
    fn idle(&self) -> bool {
        !self.state.status.in_flight
            && !self.state.activity.in_flight
            && !self.state.inbox.in_flight
            && !self.state.routines.in_flight
            && !self.state.chat.in_flight
            && !self.state.chat_view.listing
            && self.state.chat_view.sending.is_none()
            && self.state.pending_answers.is_empty()
            && self.state.pending_verbs.is_empty()
    }

    /// Draws one frame and reports a terminal that refused it.
    fn try_draw(&mut self) -> std::io::Result<()> {
        self.try_draw_at(Instant::now())
    }

    /// Draws one frame at `now`, which the buttons on it count their time from.
    fn try_draw_at(&mut self, now: Instant) -> std::io::Result<()> {
        let shown = buttons(&self.state);
        self.state.hover = self.hovered(&shown);
        let state = &self.state;
        let opts = &self.opts;
        if let Some(bracket) = &self.bracket {
            bracket.begin();
        }
        let draw_started = Instant::now();
        let drawn = self
            .terminal
            .draw(|frame| crate::screens::draw(frame, state, opts));
        // The send line counts its wait from when the frame reached the terminal, not from when
        // the draw started, so a slow frame never lets an Enter pressed before the line was seen
        // send. On a test terminal the draw is instant, so the two times are the same.
        let after_draw = now.checked_add(draw_started.elapsed()).unwrap_or(now);
        // The close is written on a failed draw too, so a refused frame never leaves the terminal
        // holding its screen.
        if let Some(bracket) = &self.bracket {
            bracket.end();
        }
        let area = match drawn {
            Ok(frame) => frame.area,
            Err(error) => return Err(std::io::Error::other(error.to_string())),
        };
        // The frame reached the terminal, so what it drew of the open question counts as seen. A
        // terminal that shrank before the loop heard of it cut the frame, so that one shows nothing.
        let whole = (area.width, area.height) == (self.state.size.cols, self.state.size.rows);
        if whole {
            crate::layout::chat::card_drawn(&mut self.state);
            self.state.footer_unseen = false;
        } else {
            if let Some(card) = self.state.card.as_mut() {
                card.scrolled();
            }
            if let Some(menu) = self.state.palette.as_mut() {
                menu.drawn = None;
            }
        }
        // A resize moves every cell, so the send line starts its wait anew on the first whole
        // frame at the new size.
        let size_changed = self.last_frame_size != Some((area.width, area.height));
        self.last_frame_size = Some((area.width, area.height));
        // A send line counts its wait from the frame that first showed it unchanged: a line that
        // changed or moved starts the wait anew, and no line or no whole frame clears it.
        let menu = self.state.palette.as_ref();
        let line = match menu.and_then(|menu| menu.drawn.clone()) {
            Some(line) => Some(SendLine::Menu(line)),
            None => self
                .state
                .card
                .as_ref()
                .map(|card| SendLine::Card(card.facts().item.clone(), card.turn())),
        };
        self.line_since = line.filter(|_| whole).map(|line| {
            let since = self
                .line_since
                .as_ref()
                .filter(|(shown, _)| *shown == line && !size_changed)
                .map_or(after_draw, |(_, since)| *since);
            (line, since)
        });
        // A button that moved or that says something else now starts its time anew.
        let before = std::mem::take(&mut self.stood);
        if whole {
            self.stood = shown
                .into_iter()
                .map(|(button, cells)| {
                    let since = before
                        .iter()
                        .find(|(was, at, _)| *was == button && *at == cells)
                        .map_or(now, |(.., since)| *since);
                    (button, cells, since)
                })
                .collect();
        }
        Ok(())
    }

    /// The button under the pointer among the ones `shown`.
    fn hovered(&self, shown: &[(Button, Rect)]) -> Option<Button> {
        let (column, row) = self.state.pointer?;
        shown
            .iter()
            .find(|(_, cells)| cells.contains(Position::new(column, row)))
            .map(|(button, _)| button.clone())
    }

    /// Whether the pointer moved without leaving the button, or the empty place, it stands on, so
    /// a new frame would draw the same cells.
    fn hover_stays(&self) -> bool {
        let shown: Vec<(Button, Rect)> = self
            .stood
            .iter()
            .map(|(button, cells, _)| (button.clone(), *cells))
            .collect();
        self.hovered(&shown) == self.state.hover
    }
}

impl<'t, B: Backend> Drop for App<'t, B> {
    fn drop(&mut self) {
        self.shutdown();
    }
}

/// The first words of a question, at most `NOTICE_WORDS` characters cut on a word, so a notice
/// names what is asked without carrying the whole question.
fn first_words(question: &str) -> String {
    let words: Vec<&str> = question.split_whitespace().collect();
    let mut text = String::new();
    for word in words.iter() {
        let next = if text.is_empty() {
            word.chars().count()
        } else {
            text.chars().count() + 1 + word.chars().count()
        };
        if next > NOTICE_WORDS {
            if text.is_empty() {
                text = word.chars().take(NOTICE_WORDS).collect();
            }
            text.push_str("...");
            return text;
        }
        if !text.is_empty() {
            text.push(' ');
        }
        text.push_str(word);
    }
    text
}

/// The most characters of a question a notice carries.
const NOTICE_WORDS: usize = 60;

/// The notifier a start takes. The detection reads `TERM_PROGRAM` and `TMUX`, which only a
/// start that can post a notice uses: one with `--bell`, or one whose settings can turn it on.
fn notifier_for(bell: bool, detect: impl FnOnce() -> Option<OscBackend>) -> Option<OscBackend> {
    if bell {
        detect()
    } else {
        None
    }
}

/// How the loop ended: its exit code and, after a clean exit the menu's `print` asked for, the
/// conversation the caller writes once the terminal is restored.
#[derive(Debug, PartialEq, Eq)]
pub struct Exit {
    /// The exit code.
    pub code: i32,
    /// The shown conversation as plain text, present only after `print` and a clean exit.
    pub print: Option<String>,
}

/// Runs the loop until it quits and returns its exit code.
pub fn run<B: Backend>(
    terminal: &mut Terminal<B>,
    events: Box<dyn EventSource>,
    program: Program,
    opts: Options,
    bell: impl Into<Bell>,
) -> i32 {
    run_to_exit(terminal, events, program, opts, bell, None, None).code
}

/// Runs the loop until it quits and returns how it ended.
pub fn run_to_exit<B: Backend>(
    terminal: &mut Terminal<B>,
    events: Box<dyn EventSource>,
    program: Program,
    opts: Options,
    bell: impl Into<Bell>,
    bracket: Option<crate::terminal::Bracket>,
    settings: Option<SettingsStart>,
) -> Exit {
    run_with_detect(
        terminal,
        events,
        program,
        opts,
        bell,
        OscBackend::detect,
        (bracket, settings),
    )
}

/// Runs the loop with the notifier detection it is given, so a test can see whether a start
/// asked for the terminal variables.
fn run_with_detect<B: Backend>(
    terminal: &mut Terminal<B>,
    events: Box<dyn EventSource>,
    program: Program,
    opts: Options,
    bell: impl Into<Bell>,
    detect: impl FnOnce() -> Option<OscBackend>,
    (bracket, settings): (Option<crate::terminal::Bracket>, Option<SettingsStart>),
) -> Exit {
    let mut app = App::new(terminal, program, opts);
    app.set_bracket(bracket);
    if let Some(start) = settings {
        app.keep_settings(start);
    }
    let code = drive(&mut app, events, bell.into(), detect);
    let print = exit_print(code, &app.state);
    Exit { code, print }
}

/// The conversation an exit writes to the shell. A signal, a lost thread or a dead terminal is not
/// the operator's own quit, so only a clean exit prints.
fn exit_print(code: i32, state: &crate::state::State) -> Option<String> {
    if code == 0 {
        crate::state::print_text(state)
    } else {
        None
    }
}

/// Whether the screen draws no ground behind the box of a tool under these options.
fn flat_boxes(opts: &Options) -> bool {
    crate::style::Theme::new(opts)
        .look()
        .ground(|roles| roles.box_done)
        .is_none()
}

/// Runs the loop of an app until it quits and returns its exit code.
fn drive<B: Backend>(
    app: &mut App<'_, B>,
    mut events: Box<dyn EventSource>,
    bell: Bell,
    detect: impl FnOnce() -> Option<OscBackend>,
) -> i32 {
    app.set_bell(bell.items);
    app.set_bell_failed(bell.failed);
    // A screen that keeps its settings can turn notices on later, so it looks for the desktop's
    // notices at the start even while they are off.
    app.set_notifier(notifier_for(bell.items || app.kept.is_some(), detect));
    // The guard has entered title mode, so the screen names itself before the first read lands.
    app.write_title(0);
    let tx = app.sender();
    // A terminal that hangs up leaves no message behind, so the loop watches its own input when
    // the keys arrive from a terminal.
    let watched = crate::terminal::input_is_terminal();
    // The event source ticks faster while a send is out, so it reads the flag the loop sets.
    events.watch_working(app.working());
    // The input thread ends with the process, so it is never joined.
    let stamps = app.stamps.clone();
    let input = std::thread::Builder::new()
        .name("bots-ui-input".to_string())
        .spawn(move || {
            let _guard = ThreadGuard::new(tx.clone(), "input");
            events.run(tx, stamps);
        });
    if input.is_err() {
        app.shutdown();
        return 1;
    }
    if app.try_draw().is_err() {
        app.shutdown();
        return 1;
    }
    loop {
        // A hung-up terminal can leave the input thread stuck inside its read, so the loop wakes
        // on its own and takes a pending termination signal itself. A hang-up that arrives with no
        // signal is taken as the hang-up signal, because nothing else would end the screen.
        // A held key or a paste run falls due within one detector window, so the wait is cut to
        // that window while the detector holds something, and its end lets the run go.
        let burst_wait = app.burst_wait();
        let wait = burst_wait.unwrap_or(Duration::from_millis(250));
        let msg = match app.rx.recv_timeout(wait) {
            Ok(msg) => Some(msg),
            Err(mpsc::RecvTimeoutError::Timeout) if burst_wait.is_some() => None,
            Err(mpsc::RecvTimeoutError::Timeout) => match crate::event::signal_message() {
                Some(msg) => Some(msg),
                None if watched && crate::terminal::hung_up() => Some(Msg::Terminate {
                    signal: libc::SIGHUP,
                }),
                None => continue,
            },
            Err(mpsc::RecvTimeoutError::Disconnected) => {
                app.shutdown();
                return 1;
            }
        };
        // A pointer sends a message for each cell it crosses, and most of them change nothing.
        let mut only_points = matches!(msg, Some(Msg::Point { .. }));
        if let Some(msg) = msg {
            let stamp = crate::event::take_stamp(&app.stamps, &msg);
            if let Some(code) = app.feed(msg, stamp) {
                return code;
            }
        }
        // A burst of replies costs one draw, so every waiting message is taken before it.
        while let Ok(msg) = app.rx.try_recv() {
            only_points &= matches!(msg, Msg::Point { .. });
            let stamp = crate::event::take_stamp(&app.stamps, &msg);
            if let Some(code) = app.feed(msg, stamp) {
                return code;
            }
        }
        if let Some(code) = app.flush_burst(Instant::now()) {
            return code;
        }
        if only_points && burst_wait.is_none() && app.hover_stays() {
            continue;
        }
        // A message handled just before a hang-up draws on the dead terminal, so a pending signal
        // or the hang-up itself names the exit before the failed draw does.
        if app.try_draw().is_err() {
            let ended = match crate::event::signal_message() {
                Some(msg) => Some(msg),
                None if watched && crate::terminal::hung_up() => Some(Msg::Terminate {
                    signal: libc::SIGHUP,
                }),
                None => None,
            };
            if let Some(code) = ended.and_then(|msg| app.handle(msg)) {
                return code;
            }
            app.shutdown();
            return 1;
        }
    }
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cli::{test_dir, test_program};
    use crate::event::ScriptedEvents;
    use crate::ids::BotId;
    use crate::state::{ChatMode, Palette, Verb};
    use ratatui::backend::TestBackend;
    use std::sync::atomic::AtomicU64;

    /// A terminal the loop can draw into without a real screen.
    fn test_terminal() -> Terminal<TestBackend> {
        Terminal::new(TestBackend::new(80, 24)).expect("the test terminal starts")
    }

    /// The calls the fixture logged, one per line.
    fn logged(log: &std::path::Path) -> String {
        std::fs::read_to_string(log).unwrap_or_default()
    }

    /// The line that asks for the yes of the command menu, the pass's or a verb's.
    #[derive(Clone, Copy, Debug)]
    enum Asks {
        Pass,
        Pause,
    }

    /// Both lines of the menu, with the message box holding the keys and at rest.
    const LINES: [(Asks, bool); 4] = [
        (Asks::Pass, true),
        (Asks::Pass, false),
        (Asks::Pause, true),
        (Asks::Pause, false),
    ];

    const LINE_SIZE: (u16, u16) = (120, 40);

    /// The loop with one confirm line of the menu, and the time each step happens at.
    struct Line<'t> {
        app: App<'t, TestBackend>,
        start: Instant,
        log: std::path::PathBuf,
        _dir: crate::cli::TestDir,
    }

    impl<'t> Line<'t> {
        /// The menu over a question that was read to its end, with the entry picked out by typing
        /// and nothing confirmed yet.
        fn menu(
            terminal: &'t mut Terminal<TestBackend>,
            name: &str,
            asks: Asks,
            typing: bool,
            docked: bool,
        ) -> Self {
            let (cols, rows) = LINE_SIZE;
            let dir = test_dir(&format!("{name}-{asks:?}-{typing}"));
            let log = dir.join("argv.log");
            let _ = std::fs::remove_file(&log);
            let program = test_program(&log, "ok");
            let mut app = App::new(terminal, program, Options::default());
            app.set_out(Box::new(std::io::sink()));
            app.handle(Msg::Resize { cols, rows });
            app.state.mouse = true;
            app.state.now = 1_795_641_244_000;
            app.state.next_poll_at = i64::MAX;
            app.state.chat_view.bot = Some(BotId("hello".to_string()));
            app.state.inbox.last_ok_at = Some(1_795_641_244_000);
            app.state.inbox.generation = 1;
            let run_id = "20261125T211204Z-7c1e9a40".to_string();
            app.state.inbox.rows = vec![serde_json::from_value(serde_json::json!({
                "id": run_id, "botId": "hello", "kind": null,
                "question": "Delete the build folders?", "asked": "Delete the build folders?",
                "state": "open", "at": "2026-11-25T21:12:04.000Z", "options": null,
                "expiresAt": "2026-11-26T01:14:04.000Z", "answer": null,
                "asks": "approval", "args": { "command": "rm -r q000" }, "masked": false,
                "commandKinds": ["delete"], "kindShown": "delete",
                "where": { "kind": "checkout", "path": "~/code/shop", "branch": null },
                "standing": {
                    "offer": true, "kind": "delete", "covers": "action", "target": null,
                    "maxHours": 24
                },
            }))
            .expect("the question parses")];
            app.handle(Msg::Key(Key::Ctrl('n')));
            // The startup reads answer in real time, so take every reply now: one landing
            // mid-scene would change the card after it was read and void the read mark.
            assert!(app.settle(Duration::from_secs(10)));
            // The run read the card asked for does not count for settle's idle, so take its
            // reply here too, before any frame notes the card as read.
            for _ in 0..200 {
                let read = app.state.overlay_view.run.as_ref();
                if read.is_none_or(|read| read.detail.is_some()) {
                    break;
                }
                app.pump(Duration::from_millis(25));
            }
            app.handle(Msg::RunShown {
                run_id: run_id.clone(),
                outcome: Ok(crate::state::Read {
                    payload: crate::state::Payload::Run(Box::new(crate::model::RunDetail {
                        run_id,
                        ..Default::default()
                    })),
                    warning: None,
                }),
            });
            let mut line = Line {
                app,
                start: Instant::now(),
                log,
                _dir: dir,
            };
            line.draw(0);
            for step in 1..10 {
                let unread = line.app.state.card.as_ref();
                if unread.is_none_or(|card| card.unread().is_none()) {
                    break;
                }
                line.key(Key::Enter, step * 1_000);
                line.draw(step * 1_000);
            }
            line.key(Key::Esc, 20_000);
            line.draw(20_000);
            line.app.state.chat_view.mode = match typing {
                true => ChatMode::Typing,
                false => ChatMode::Main,
            };
            line.draw(20_100);
            line.key(Key::Char('/'), 21_000);
            line.draw(21_000);
            let filter = match asks {
                Asks::Pass => "no quest",
                Asks::Pause => "pause",
            };
            for (at, letter) in (0..).zip(filter.chars()) {
                line.key(Key::Char(letter), 22_000 + 300 * at);
            }
            // Under a conversation's input the menu draws no words to click. Docked as a panel
            // over the live view it has a footer that does.
            if docked {
                line.app.state.live = Some(Default::default());
            }
            line.draw(27_000);
            line
        }

        /// The menu with its confirm line drawn, picked by an `Enter` at 30 seconds.
        fn asked(
            terminal: &'t mut Terminal<TestBackend>,
            name: &str,
            asks: Asks,
            typing: bool,
            docked: bool,
        ) -> Self {
            let mut line = Self::menu(terminal, name, asks, typing, docked);
            line.key(Key::Enter, 30_000);
            line.draw(30_000);
            let menu = line.app.state.palette.as_ref();
            assert!(
                menu.is_some_and(Palette::confirming),
                "no confirm line:\n{}",
                line.screen()
            );
            line
        }

        fn at(&self, ms: u64) -> Instant {
            self.start + Duration::from_millis(ms)
        }

        fn key(&mut self, key: Key, ms: u64) {
            let at = self.at(ms);
            self.app.feed(Msg::Key(key), at);
            self.app.flush_burst(at + Duration::from_millis(1));
        }

        fn draw(&mut self, ms: u64) {
            let at = self.at(ms);
            self.app.try_draw_at(at).expect("the frame draws");
        }

        fn resize(&mut self, cols: u16, rows: u16) {
            self.app.terminal.backend_mut().resize(cols, rows);
            self.app.handle(Msg::Resize { cols, rows });
        }

        fn screen(&self) -> String {
            let buffer = self.app.terminal.backend().buffer();
            let area = buffer.area;
            (0..area.height)
                .map(|y| {
                    let row = (0..area.width).map(|x| buffer[(x, y)].symbol());
                    row.collect::<String>()
                })
                .collect::<Vec<_>>()
                .join("\n")
        }

        /// The cell of the footer's `Enter Yes`.
        fn yes_words(&self) -> (u16, u16) {
            let all = buttons(&self.app.state);
            let found = all
                .iter()
                .find(|(button, _)| matches!(button, Button::Footer(Key::Enter, _)));
            let (_, cells) = found.unwrap_or_else(|| panic!("no yes words in {all:?}"));
            (cells.x, cells.y)
        }

        fn click(&mut self, (column, row): (u16, u16), ms: u64) {
            let at = self.at(ms);
            self.app.feed(Msg::Press { column, row }, at);
            self.app.feed(Msg::Release { column, row }, at);
        }

        /// The yes and verb calls that left the loop.
        fn sent(&mut self) -> Vec<String> {
            assert!(self.app.settle(Duration::from_secs(10)));
            logged(&self.log)
                .lines()
                .filter(|call| call.starts_with("answer ") || call.starts_with("pause "))
                .map(str::to_string)
                .collect()
        }
    }

    fn line_terminal() -> Terminal<TestBackend> {
        Terminal::new(TestBackend::new(LINE_SIZE.0, LINE_SIZE.1)).expect("a terminal")
    }

    /// A frame without the line takes the yes away, though the window grows back before the next
    /// frame.
    #[test]
    fn no_yes_from_a_line_the_last_frame_did_not_show() {
        let mut bad = Vec::new();
        for (asks, typing) in LINES {
            let mut terminal = line_terminal();
            let mut line = Line::asked(&mut terminal, "line-gone", asks, typing, false);
            line.resize(30, 6);
            line.draw(40_000);
            line.resize(LINE_SIZE.0, LINE_SIZE.1);
            line.key(Key::Enter, 45_000);
            if !line.sent().is_empty() {
                bad.push(format!("{asks:?} typing={typing}"));
            }
        }
        assert_eq!(bad, Vec::<String>::new());
    }

    /// The terminal shrank and the loop has not heard of it, so the frame is cut and shows no line
    /// to say yes to, by key or by click.
    #[test]
    fn no_yes_after_a_frame_that_was_cut() {
        let mut bad = Vec::new();
        for (asks, typing) in LINES {
            for click in [true, false] {
                let mut terminal = line_terminal();
                let name = format!("line-cut-{click}");
                let mut line = Line::asked(&mut terminal, &name, asks, typing, click);
                let words = click.then(|| line.yes_words());
                line.app.terminal.backend_mut().resize(20, 4);
                line.draw(40_000);
                match words {
                    Some(words) => line.click(words, 45_000),
                    None => line.key(Key::Enter, 45_000),
                }
                if !line.sent().is_empty() {
                    bad.push(format!("{asks:?} typing={typing} click={click}"));
                }
            }
        }
        assert_eq!(bad, Vec::<String>::new());
    }

    /// A doubled `Enter` and a held one say yes to nothing, and the line stays.
    #[test]
    fn no_yes_from_a_doubled_or_held_enter() {
        let mut bad = Vec::new();
        for (asks, typing) in LINES {
            for gap in [33, 500] {
                let mut terminal = line_terminal();
                let name = format!("line-twice-{gap}");
                let mut line = Line::asked(&mut terminal, &name, asks, typing, false);
                line.key(Key::Enter, 30_000 + gap);
                let menu = line.app.state.palette.as_ref();
                let stays = menu.is_some_and(Palette::confirming);
                if !line.sent().is_empty() || !stays {
                    bad.push(format!("{asks:?} typing={typing} after {gap}ms"));
                }
            }
            let mut terminal = line_terminal();
            let mut line = Line::asked(&mut terminal, "line-held", asks, typing, false);
            for step in 1..=90 {
                line.key(Key::Enter, 30_000 + 33 * step);
                line.draw(30_000 + 33 * step);
            }
            if !line.sent().is_empty() {
                bad.push(format!("{asks:?} typing={typing} held"));
            }
        }
        assert_eq!(bad, Vec::<String>::new());
    }

    /// An `Enter` of its own sends once. One that came too early is not kept for later.
    #[test]
    fn a_meant_enter_on_the_menu_line_sends_once() {
        for (asks, typing) in LINES {
            let mut terminal = line_terminal();
            let mut line = Line::asked(&mut terminal, "line-meant", asks, typing, false);
            line.key(Key::Enter, 30_100);
            line.draw(31_000);
            assert_eq!(line.sent(), Vec::<String>::new(), "{asks:?} {typing}");
            line.key(Key::Enter, 31_000);
            line.draw(31_000);
            line.key(Key::Enter, 33_000);
            assert_eq!(line.sent().len(), 1, "{asks:?} {typing}");
        }
    }

    #[test]
    fn a_click_on_the_yes_words_of_the_menu_line_sends_once() {
        for (asks, typing) in LINES {
            let mut terminal = line_terminal();
            let mut line = Line::asked(&mut terminal, "line-click", asks, typing, true);
            let words = line.yes_words();
            line.click(words, 31_000);
            assert_eq!(line.sent().len(), 1, "{asks:?} {typing}");
        }
    }

    /// A read that lands behind the drawn confirm line changes what the line would say, while the
    /// frame still shows the old words. A click on its yes words and an `Enter` before the next
    /// frame send nothing; after a new frame and the full wait, one press sends the new line once.
    #[test]
    fn a_read_behind_the_drawn_line_sends_nothing_until_a_frame_shows_it() {
        for click in [true, false] {
            let mut terminal = line_terminal();
            let name = format!("line-read-{click}");
            let mut line = Line::asked(&mut terminal, &name, Asks::Pass, false, click);
            // The yes words as the drawn frame shows them.
            let words = click.then(|| line.yes_words());
            // A background read lands that gives the bot an alias, so the line would say other
            // words now, while the last frame still shows the old ones. The scene stands as if a
            // status read had landed before, so this one issues no first-read fetches.
            line.app.state.status.last_ok_at = Some(line.app.state.now);
            let mut payload = line.app.state.status.rows.clone();
            match payload
                .rows
                .iter_mut()
                .find(|row| row.kind == "bot" && row.bot_id == "hello")
            {
                Some(row) => row.alias = Some("helper".to_string()),
                None => payload.rows.push(crate::model::StatusRow {
                    kind: "bot".to_string(),
                    bot_id: "hello".to_string(),
                    alias: Some("helper".to_string()),
                    ..crate::model::StatusRow::default()
                }),
            }
            let generation = line.app.state.status.generation;
            line.app.handle(Msg::Fetched {
                surface: crate::ids::Surface::Status,
                generation,
                outcome: Ok(crate::state::Read {
                    payload: crate::state::Payload::Status(payload),
                    warning: None,
                }),
            });
            // The line the state would draw now is not the line the last frame drew.
            let drawn = line
                .app
                .state
                .palette
                .as_ref()
                .and_then(|menu| menu.drawn.clone());
            let now = crate::layout::palette::confirm_frame(&line.app.state);
            assert!(
                drawn.is_some() && now.is_some() && drawn != now,
                "click={click}: the read changed no line"
            );
            // Before the next frame, a click on the yes words and an `Enter` send nothing.
            match words {
                Some(words) => line.click(words, 31_500),
                None => line.key(Key::Enter, 31_500),
            }
            assert!(
                line.sent().is_empty(),
                "click={click}: a yes left on the old line"
            );
            // One frame shows the new line, and after the full wait one press sends it once.
            line.draw(32_000);
            match words {
                Some(words) => line.click(words, 33_000),
                None => line.key(Key::Enter, 33_000),
            }
            assert_eq!(
                line.sent().len(),
                1,
                "click={click}: the new line sends once"
            );
        }
    }

    /// A second press on the footer counts as a repeat one cell beside the first too, and a press
    /// elsewhere or after the double click time does not.
    #[test]
    fn a_quick_second_press_on_the_footer_repeats_on_any_cell() {
        let dir = test_dir("footer-press-repeats");
        let program = test_program(&dir.join("argv.log"), "ok");
        let mut terminal = test_terminal();
        let mut app = App::new(&mut terminal, program, Options::default());
        app.handle(Msg::Resize { cols: 80, rows: 24 });
        let start = Instant::now();
        for (first, second, wait, repeats) in [
            ((12, 23), (13, 23), 200, true),
            ((12, 23), (13, 23), 501, false),
            ((12, 20), (13, 20), 200, false),
            ((12, 20), (12, 23), 200, false),
        ] {
            app.last_click = None;
            for ((column, row), at) in [(first, 0), (second, wait)] {
                app.feed(
                    Msg::Press { column, row },
                    start + Duration::from_millis(at),
                );
            }
            let case = format!("{first:?} {second:?} {wait}");
            assert_eq!(app.state.press_held, repeats, "{case}");
        }
    }

    /// One open question under the mouse, whose frame was drawn a second before the time it gives.
    fn asked<'t>(
        terminal: &'t mut Terminal<TestBackend>,
        program: Program,
    ) -> (App<'t, TestBackend>, Instant) {
        let mut app = App::new(terminal, program, Options::default());
        app.set_out(Box::new(std::io::sink()));
        app.handle(Msg::Resize { cols: 80, rows: 24 });
        app.handle(Msg::Tick {
            now: 1_795_641_244_000,
        });
        assert!(app.settle(Duration::from_secs(10)));
        app.state.mouse = true;
        app.handle(Msg::Key(Key::Ctrl('n')));
        assert!(app.state.card.is_some(), "a question opens");
        let start = Instant::now();
        app.try_draw_at(start).expect("the frame draws");
        (app, start + Duration::from_secs(1))
    }

    /// Clicks the first cell of a button at one time and draws the frame after it.
    fn click_at(app: &mut App<'_, TestBackend>, is: fn(&Button) -> bool, now: Instant) {
        let all = buttons(&app.state);
        let found = all.iter().find(|(button, _)| is(button));
        let (_, cells) = found.unwrap_or_else(|| panic!("no such button in {all:?}"));
        let (column, row) = (cells.x, cells.y);
        app.feed(Msg::Press { column, row }, now);
        app.feed(Msg::Release { column, row }, now);
        app.try_draw_at(now).expect("the frame draws");
    }

    /// In these windows the answer with the permission does not fit. A frame that refuses it must
    /// leave nothing chosen on the card, or the next `Enter` sends what the screen never showed.
    #[test]
    fn a_yes_the_frame_refuses_never_leaves_the_loop() {
        for (cols, rows) in [(32, 8), (36, 8), (40, 8), (32, 9)] {
            let dir = test_dir(&format!("refused-yes-{cols}-{rows}"));
            let log = dir.join("argv.log");
            let program = test_program(&log, "ok");
            let mut terminal = Terminal::new(TestBackend::new(cols, rows)).expect("a terminal");
            let mut app = App::new(&mut terminal, program, Options::default());
            app.set_out(Box::new(std::io::sink()));
            app.handle(Msg::Resize { cols, rows });
            let row = serde_json::from_value(serde_json::json!({
                "id": "20261125T211204Z-7c1e9a40", "botId": "hello", "kind": null,
                "question": "Delete the build folders?", "asked": "Delete the build folders?",
                "state": "open", "at": "2026-11-25T21:12:04.000Z", "options": null,
                "expiresAt": "2026-11-26T01:14:04.000Z", "answer": null,
                "asks": "approval", "args": { "command": "rm -r q000" }, "masked": false,
                "commandKinds": ["delete"], "kindShown": "delete",
                "where": { "kind": "checkout", "path": "~/code/shop", "branch": null },
                "standing": {
                    "offer": true, "kind": "delete", "covers": "action", "target": null,
                    "maxHours": 24
                },
            }))
            .expect("the question parses");
            app.state.now = 1_795_641_244_000;
            app.state.next_poll_at = i64::MAX;
            app.state.chat_view.bot = Some(BotId("hello".to_string()));
            app.state.inbox.last_ok_at = Some(1_795_641_244_000);
            app.state.inbox.generation = 1;
            app.state.inbox.rows = vec![row];
            app.handle(Msg::Key(Key::Ctrl('n')));
            let start = Instant::now();
            app.try_draw_at(start).expect("the frame draws");
            // `Enter` reads on while part of the card is unread, then the permission is asked for
            // and sent.
            let reads = std::iter::repeat_n(Key::Enter, 8);
            let keys = reads.chain([Key::Char('2'), Key::Enter]);
            for (at, key) in (1..).step_by(3).zip(keys) {
                let now = start + Duration::from_secs(at);
                app.feed(Msg::Key(key), now);
                app.flush_burst(now + Duration::from_secs(1));
                app.try_draw_at(now + Duration::from_secs(1))
                    .expect("the frame draws");
            }
            assert!(app.settle(Duration::from_secs(10)));
            let calls = logged(&log);
            assert!(
                !calls.lines().any(|call| call.starts_with("answer ")),
                "{cols}x{rows}: {calls}"
            );
        }
    }

    /// A digit that chooses the yes and an `Enter` 20 ms behind it arrive in one batch, with no
    /// frame between them: no frame showed the yes chosen, so nothing is sent. One frame and the
    /// full wait later, one `Enter` sends exactly one yes.
    #[test]
    fn a_yes_chosen_and_entered_in_one_batch_waits_for_its_frame() {
        let (cols, rows) = (120, 40);
        let dir = test_dir("batch-yes-waits-for-frame");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = Terminal::new(TestBackend::new(cols, rows)).expect("a terminal");
        let mut app = App::new(&mut terminal, program, Options::default());
        app.set_out(Box::new(std::io::sink()));
        app.handle(Msg::Resize { cols, rows });
        let row = serde_json::from_value(serde_json::json!({
            "id": "20261125T211204Z-7c1e9a40", "botId": "hello", "kind": null,
            "question": "Delete the build folders?", "asked": "Delete the build folders?",
            "state": "open", "at": "2026-11-25T21:12:04.000Z", "options": null,
            "expiresAt": "2026-11-26T01:14:04.000Z", "answer": null,
            "asks": "approval", "args": { "command": "rm -r q000" }, "masked": false,
            "commandKinds": ["delete"], "kindShown": "delete",
            "where": { "kind": "checkout", "path": "~/code/shop", "branch": null },
            "standing": {
                "offer": true, "kind": "delete", "covers": "action", "target": null,
                "maxHours": 24
            },
        }))
        .expect("the question parses");
        app.state.now = 1_795_641_244_000;
        app.state.next_poll_at = i64::MAX;
        app.state.chat_view.bot = Some(BotId("hello".to_string()));
        app.state.inbox.last_ok_at = Some(1_795_641_244_000);
        app.state.inbox.generation = 1;
        app.state.inbox.rows = vec![row];
        app.handle(Msg::Key(Key::Ctrl('n')));
        // The startup reads answer in real time, so take every reply now: one landing mid-scene
        // would change the card after it was read and void the read mark.
        assert!(app.settle(Duration::from_secs(10)));
        // The run read the card asked for does not count for settle's idle, so take its reply
        // here too, before the digit and the `Enter` that follow it.
        for _ in 0..200 {
            let read = app.state.overlay_view.run.as_ref();
            if read.is_none_or(|read| read.detail.is_some()) {
                break;
            }
            app.pump(Duration::from_millis(25));
        }
        let start = Instant::now();
        app.try_draw_at(start).expect("the frame draws");
        // Read the card to its end, each `Enter` with the frame that shows what it read.
        for step in 1..10u64 {
            let now = start + Duration::from_secs(step);
            let unread = app
                .state
                .card
                .as_ref()
                .is_some_and(|card| card.unread().is_some());
            if !unread {
                break;
            }
            app.feed(Msg::Key(Key::Enter), now);
            app.flush_burst(now + Duration::from_millis(1));
            app.try_draw_at(now + Duration::from_millis(1))
                .expect("the frame draws");
        }
        let card = app.state.card.as_ref().expect("the card stands open");
        assert!(card.unread().is_none(), "the card was not read to its end");
        assert_eq!(card.chosen(), None, "nothing is chosen yet");
        // The card stands drawn with nothing chosen. The digit and the `Enter` 20 ms behind it
        // arrive in one batch, with no frame between them.
        let batch = start + Duration::from_secs(30);
        app.feed(Msg::Key(Key::Char('1')), batch);
        app.feed(Msg::Key(Key::Enter), batch + Duration::from_millis(20));
        assert!(app.settle(Duration::from_secs(10)));
        let calls = logged(&log);
        assert!(
            !calls.lines().any(|call| call.starts_with("answer ")),
            "a yes left before its frame: {calls}"
        );
        // The digit did choose the yes; only the send waits for a frame that shows it chosen.
        let card = app.state.card.as_ref().expect("the card stands open");
        assert_eq!(card.chosen(), Some(crate::state::card::Answer::Yes));
        // One frame shows the yes chosen, and after the full wait one `Enter` sends it once.
        let frame = batch + Duration::from_secs(1);
        app.try_draw_at(frame).expect("the frame draws");
        app.feed(Msg::Key(Key::Enter), frame + Duration::from_secs(2));
        assert!(app.settle(Duration::from_secs(10)));
        let calls = logged(&log);
        let sent: Vec<&str> = calls
            .lines()
            .filter(|call| call.starts_with("answer "))
            .collect();
        assert_eq!(sent.len(), 1, "exactly one yes is sent: {calls}");
    }

    fn an_answer(button: &Button) -> bool {
        matches!(button, Button::Answer(..))
    }

    fn says_yes(button: &Button) -> bool {
        matches!(button, Button::Answer(_, 1))
    }

    fn sends(button: &Button) -> bool {
        matches!(button, Button::Send(_))
    }

    fn chosen(app: &App<'_, TestBackend>) -> Option<usize> {
        app.state
            .card
            .as_ref()
            .and_then(|card| card.chosen_number())
    }

    /// The second press of a double click never sends, wherever it lands, and one that comes after
    /// the time of a double click does.
    #[test]
    fn no_press_right_after_another_one_sends() {
        let dir = test_dir("no-press-right-after-another-one-sends");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        let (mut app, start) = asked(&mut terminal, program);
        let answered = || logged(&log).lines().any(|line| line.starts_with("answer"));
        let after = |ms| start + Duration::from_millis(ms);

        click_at(&mut app, an_answer, start);
        let first = chosen(&app);
        assert!(first.is_some());
        click_at(&mut app, an_answer, after(200));
        assert_eq!(chosen(&app), first, "the second press changed the choice");

        // `Send` stands long enough by now, and the press before this one is too close.
        click_at(&mut app, sends, after(600));
        assert!(app.settle(Duration::from_secs(10)));
        assert!(!answered(), "a press 400 ms after another one sent");

        click_at(&mut app, sends, after(1_551));
        assert!(app.settle(Duration::from_secs(10)));
        assert!(answered(), "a click of its own sends");
    }

    /// An `Enter` that would send the open card sends nothing until the send line has stood
    /// unchanged for the wait and no `Enter` came inside it, so a doubled or held key approves
    /// nothing. A click on `Send` keeps its own guard, as the test above shows.
    #[test]
    fn no_enter_sends_until_the_send_line_has_stood() {
        let dir = test_dir("no-enter-sends-until-the-send-line-has-stood");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        let (mut app, start) = asked(&mut terminal, program);
        let answered = || logged(&log).lines().any(|line| line.starts_with("answer"));
        let after = |ms| start + Duration::from_millis(ms);

        // The choice draws the frame that shows the send line.
        click_at(&mut app, an_answer, start);
        let first = chosen(&app);
        assert!(first.is_some());
        assert!(matches!(
            app.state.card.as_ref().map(|card| card.enter()),
            Some(Enter::Send(_))
        ));

        // An `Enter` 100 ms after that frame sends nothing, and the choice stays.
        app.feed(Msg::Key(Key::Enter), after(100));
        assert_eq!(chosen(&app), first, "the dropped Enter changed the choice");
        assert!(app.settle(Duration::from_secs(10)));
        assert!(!answered(), "an Enter 100 ms after the frame sent");

        // A held `Enter`, one every 30 ms for two seconds, with the state clock moved on a
        // second after each second and a redraw after every key, sends nothing either.
        let mut clock = app.state.now;
        for step in 1..=66 {
            let at = after(100 + 30 * step);
            app.feed(Msg::Key(Key::Enter), at);
            app.try_draw_at(at).expect("the frame draws");
            if step % 33 == 0 {
                clock += 1_000;
                app.feed(Msg::Tick { now: clock }, at);
                app.try_draw_at(at).expect("the frame draws");
            }
        }
        assert_eq!(chosen(&app), first, "a dropped Enter changed the choice");
        assert!(app.settle(Duration::from_secs(10)));
        assert!(!answered(), "a held Enter sent");

        // One `Enter` a full wait after the last one sends, and exactly once.
        app.feed(Msg::Key(Key::Enter), after(100 + 30 * 66 + 700));
        assert!(app.settle(Duration::from_secs(10)));
        assert_eq!(
            logged(&log)
                .lines()
                .filter(|line| line.starts_with("answer"))
                .count(),
            1,
            "one Enter after the wait did not send exactly once"
        );
    }

    /// A key held since before the send line was drawn never sends: not after a first press that
    /// came too early, not after one that did nothing and not after a send that failed.
    #[test]
    fn a_key_held_since_before_the_send_line_never_sends() {
        for first_press in [100, 0] {
            let dir = test_dir(&format!(
                "a-held-key-from-before-the-send-line-{first_press}"
            ));
            let log = dir.join("argv.log");
            let program = test_program(&log, "ok");
            let mut terminal = test_terminal();
            let (mut app, start) = asked(&mut terminal, program);
            let answered = || logged(&log).lines().any(|line| line.starts_with("answer"));
            let after = |ms| start + Duration::from_millis(ms);

            // At 0 the key goes down with nothing chosen, so it does nothing. At 100 it goes down
            // on a send line that just appeared.
            if first_press == 0 {
                app.feed(Msg::Key(Key::Enter), start);
            }
            click_at(&mut app, an_answer, after(50));
            if first_press == 100 {
                app.feed(Msg::Key(Key::Enter), after(100));
            }
            for repeat in 0..30 {
                let at = after(first_press + 500 + 33 * repeat);
                app.feed(Msg::Key(Key::Enter), at);
                app.try_draw_at(at).expect("the frame draws");
            }
            assert!(app.settle(Duration::from_secs(10)));
            assert!(!answered(), "a key held from {first_press} ms sent");
        }
    }

    /// The repeats of the key that sent do not send again once the send failed.
    #[test]
    fn a_held_enter_does_not_send_again_after_a_failed_send() {
        let dir = test_dir("a-held-enter-does-not-send-again-after-a-failed-send");
        let log = dir.join("argv.log");
        let program = test_program(&log, "fail-answer");
        let mut terminal = test_terminal();
        let (mut app, start) = asked(&mut terminal, program);
        let sends = || {
            let log = logged(&log);
            log.lines()
                .filter(|line| line.starts_with("answer"))
                .count()
        };
        let after = |ms| start + Duration::from_millis(ms);

        click_at(&mut app, an_answer, start);
        app.feed(Msg::Key(Key::Enter), after(400));
        assert!(app.settle(Duration::from_secs(10)));
        app.try_draw_at(after(450)).expect("the frame draws");
        assert_eq!(sends(), 1);
        for repeat in 0..30 {
            let at = after(400 + 500 + 33 * repeat);
            app.feed(Msg::Key(Key::Enter), at);
            app.try_draw_at(at).expect("the frame draws");
        }
        assert!(app.settle(Duration::from_secs(10)));
        assert_eq!(sends(), 1, "a held Enter sent again");
    }

    /// One held `Enter` on a highlighted answer chooses it and never sends it: the first repeat of a
    /// key comes half a second after the press, when the send line has stood long enough.
    #[test]
    fn a_held_enter_that_chose_an_answer_never_sends_it() {
        let dir = test_dir("a-held-enter-that-chose-an-answer-never-sends-it");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        let (mut app, start) = asked(&mut terminal, program);
        let answered = || logged(&log).lines().any(|line| line.starts_with("answer"));
        let after = |ms| start + Duration::from_millis(ms);

        app.feed(Msg::Key(Key::Down), start);
        app.try_draw_at(start).expect("the frame draws");
        assert_eq!(chosen(&app), None, "a highlight chooses nothing");
        app.feed(Msg::Key(Key::Enter), after(400));
        app.try_draw_at(after(400)).expect("the frame draws");
        let first = chosen(&app);
        assert!(first.is_some(), "the press chooses");

        for repeat in 0..30 {
            let at = after(400 + 500 + 33 * repeat);
            app.feed(Msg::Key(Key::Enter), at);
            app.try_draw_at(at).expect("the frame draws");
        }
        assert!(app.settle(Duration::from_secs(10)));
        assert!(!answered(), "a held Enter sent");
        assert_eq!(chosen(&app), first);

        // A press of its own after the key was let go sends.
        app.feed(Msg::Key(Key::Enter), after(400 + 500 + 33 * 29 + 700));
        assert!(app.settle(Duration::from_secs(10)));
        assert!(answered(), "a second press sends");
    }

    /// A terminal that sleeps inside a frame for a wait the test sets, so the loop is busy
    /// drawing while keys arrive. The wait is taken out of the shared cell when a frame starts,
    /// so the source watches the cell reach zero and knows the slow frame is being drawn.
    struct SlowBackend {
        inner: TestBackend,
        slow_ms: Arc<AtomicU64>,
    }

    impl Backend for SlowBackend {
        type Error = std::io::Error;

        fn draw<'a, I>(&mut self, content: I) -> Result<(), Self::Error>
        where
            I: Iterator<Item = (u16, u16, &'a ratatui::buffer::Cell)>,
        {
            // Taking the wait out before the sleep is what tells the source the frame started.
            let ms = self.slow_ms.swap(0, Ordering::SeqCst);
            let Ok(()) = self.inner.draw(content);
            if ms > 0 {
                std::thread::sleep(Duration::from_millis(ms));
            }
            Ok(())
        }

        fn hide_cursor(&mut self) -> Result<(), Self::Error> {
            let Ok(()) = self.inner.hide_cursor();
            Ok(())
        }

        fn show_cursor(&mut self) -> Result<(), Self::Error> {
            let Ok(()) = self.inner.show_cursor();
            Ok(())
        }

        fn get_cursor_position(&mut self) -> Result<ratatui::layout::Position, Self::Error> {
            let Ok(position) = self.inner.get_cursor_position();
            Ok(position)
        }

        fn set_cursor_position<P: Into<ratatui::layout::Position>>(
            &mut self,
            position: P,
        ) -> Result<(), Self::Error> {
            let Ok(()) = self.inner.set_cursor_position(position);
            Ok(())
        }

        fn clear(&mut self) -> Result<(), Self::Error> {
            let Ok(()) = self.inner.clear();
            Ok(())
        }

        fn clear_region(&mut self, clear_type: ClearType) -> Result<(), Self::Error> {
            let Ok(()) = self.inner.clear_region(clear_type);
            Ok(())
        }

        fn size(&self) -> Result<ratatui::layout::Size, Self::Error> {
            let Ok(size) = self.inner.size();
            Ok(size)
        }

        fn window_size(&mut self) -> Result<ratatui::backend::WindowSize, Self::Error> {
            let Ok(size) = self.inner.window_size();
            Ok(size)
        }

        fn flush(&mut self) -> Result<(), Self::Error> {
            let Ok(()) = self.inner.flush();
            Ok(())
        }
    }

    /// The keys a test sends through the real loop, each stamped with the instant it is sent, as
    /// the input thread stamps the keys it reads. The script opens the waiting question, moves
    /// the mark to its first answer with the down key and chooses it with `Enter`, so the frame that shows the send line sleeps inside the
    /// terminal, and then sends the `Enter` keys the test is about.
    struct SlowFrameKeys {
        /// The fixture's argv log, polled so the script waits until the reads have landed.
        log: std::path::PathBuf,
        /// The wait each frame sleeps for, shared with the terminal.
        slow_ms: Arc<AtomicU64>,
        /// Whether two `Enter` of a double press are sent while the slow frame is drawn, or one
        /// `Enter` after it ended.
        double: bool,
    }

    impl SlowFrameKeys {
        /// Sends one message, stamped now when it carries the time it was read at.
        fn send(tx: &Sender<Msg>, stamps: &crate::event::StampQueue, msg: Msg) {
            if crate::event::carries_stamp(&msg) {
                stamps.lock().unwrap().push_back(Instant::now());
            }
            let _ = tx.send(msg);
        }

        /// Waits until the log names the inbox read and no new call has appeared for a while, so
        /// every read the tick started has landed, or until the deadline gives up.
        fn wait_for_reads(&self) {
            let deadline = Instant::now() + Duration::from_secs(30);
            let mut inbox_seen = false;
            let mut lines = 0;
            let mut quiet_since = Instant::now();
            while Instant::now() < deadline {
                let calls = logged(&self.log);
                let count = calls.lines().count();
                if count != lines {
                    lines = count;
                    quiet_since = Instant::now();
                }
                inbox_seen |= calls.lines().any(|line| line.starts_with("inbox"));
                if inbox_seen && quiet_since.elapsed() >= Duration::from_secs(2) {
                    return;
                }
                std::thread::sleep(Duration::from_millis(50));
            }
        }
    }

    impl EventSource for SlowFrameKeys {
        fn run(self: Box<Self>, tx: Sender<Msg>, stamps: crate::event::StampQueue) {
            Self::send(&tx, &stamps, Msg::Resize { cols: 80, rows: 24 });
            Self::send(
                &tx,
                &stamps,
                Msg::Tick {
                    now: 1_795_641_244_000,
                },
            );
            // The next-waiting key opens a card only once the inbox read has landed.
            self.wait_for_reads();
            Self::send(&tx, &stamps, Msg::Key(Key::Ctrl('n')));
            // The card's own frame and the run read it asks for land inside this wait.
            std::thread::sleep(Duration::from_secs(2));
            // The down key marks the first answer and chooses nothing.
            Self::send(&tx, &stamps, Msg::Key(Key::Down));
            std::thread::sleep(Duration::from_millis(500));
            // `Enter` chooses it, and the frame that then shows the send line sleeps 600 ms
            // inside the terminal.
            self.slow_ms.store(600, Ordering::SeqCst);
            Self::send(&tx, &stamps, Msg::Key(Key::Enter));
            // Wait until the terminal took the wait out of the cell: the slow frame is drawing.
            let deadline = Instant::now() + Duration::from_secs(30);
            while self.slow_ms.load(Ordering::SeqCst) != 0 && Instant::now() < deadline {
                std::thread::sleep(Duration::from_millis(5));
            }
            if self.double {
                // The two `Enter` of a double press, both stamped while the frame is drawn.
                Self::send(&tx, &stamps, Msg::Key(Key::Enter));
                std::thread::sleep(Duration::from_millis(60));
                Self::send(&tx, &stamps, Msg::Key(Key::Enter));
                // Well past the end of the frame, and then the loop ends.
                std::thread::sleep(Duration::from_secs(2));
            } else {
                // One `Enter` 500 ms after the 600 ms frame ended.
                std::thread::sleep(Duration::from_millis(1_100));
                Self::send(&tx, &stamps, Msg::Key(Key::Enter));
                // Time for the answer to reach the log, and then the loop ends.
                std::thread::sleep(Duration::from_secs(2));
            }
            let _ = tx.send(Msg::Terminate { signal: 15 });
        }
    }

    /// The second `Enter` of a double press never sends, proven through the real loop on a slow
    /// terminal: both keys are stamped while the frame that showed the send line is still being
    /// drawn, and the wait counts from when that frame reached the terminal, so neither key saw
    /// the line stand.
    #[test]
    fn a_double_enter_during_the_slow_send_line_frame_never_sends() {
        // The main loop reads the process-wide signal flag, so it must not run
        // beside a test that raises one.
        let _serial = crate::terminal::TEST_LOCK
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        // A signal left by an earlier test would otherwise end this loop early.
        let _ = crate::terminal::take_signal();

        let dir = test_dir("a-double-enter-during-the-slow-send-line-frame");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let slow_ms = Arc::new(AtomicU64::new(0));
        let mut terminal = Terminal::new(SlowBackend {
            inner: TestBackend::new(80, 24),
            slow_ms: Arc::clone(&slow_ms),
        })
        .expect("the slow terminal starts");
        let mut app = App::new(&mut terminal, program, Options::default());
        app.set_out(Box::new(std::io::sink()));
        let code = drive(
            &mut app,
            Box::new(SlowFrameKeys {
                log: log.clone(),
                slow_ms,
                double: true,
            }),
            false.into(),
            || None,
        );
        // The source ends the loop itself, after every key it sent was fed.
        assert_eq!(code, 128 + 15, "the loop did not run to the source's end");
        assert!(
            !logged(&log).lines().any(|line| line.starts_with("answer")),
            "a double Enter during the slow frame sent:\n{}",
            logged(&log)
        );
        // The card opened, the first `Enter` chose its first answer, and a whole frame was drawn at
        // that turn, so the send line stood on the screen while both `Enter` waited.
        let card = app
            .state
            .card
            .as_ref()
            .expect("the card did not stay open with its answer chosen");
        assert!(
            card.chosen_number().is_some(),
            "the first Enter chose no answer"
        );
        let Some((SendLine::Card(item, turn), _)) = app.line_since.as_ref() else {
            panic!("no frame set the send line's wait: {:?}", app.line_since);
        };
        assert_eq!(item, &card.facts().item, "the wait names another card");
        assert_eq!(
            *turn,
            card.turn(),
            "no frame was drawn after the answer was chosen"
        );
    }

    /// One `Enter` sent 500 ms after the slow frame that showed the send line ended sends the
    /// answer exactly once, through the same real loop: the wait counts from when the frame
    /// reached the terminal and has stood long enough by then.
    #[test]
    fn an_enter_after_the_slow_send_line_frame_sends_once() {
        // The main loop reads the process-wide signal flag, so it must not run
        // beside a test that raises one.
        let _serial = crate::terminal::TEST_LOCK
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        // A signal left by an earlier test would otherwise end this loop early.
        let _ = crate::terminal::take_signal();

        let dir = test_dir("an-enter-after-the-slow-send-line-frame");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let slow_ms = Arc::new(AtomicU64::new(0));
        let mut terminal = Terminal::new(SlowBackend {
            inner: TestBackend::new(80, 24),
            slow_ms: Arc::clone(&slow_ms),
        })
        .expect("the slow terminal starts");
        let mut app = App::new(&mut terminal, program, Options::default());
        app.set_out(Box::new(std::io::sink()));
        let code = drive(
            &mut app,
            Box::new(SlowFrameKeys {
                log: log.clone(),
                slow_ms,
                double: false,
            }),
            false.into(),
            || None,
        );
        // The source ends the loop itself, after every key it sent was fed.
        assert_eq!(code, 128 + 15, "the loop did not run to the source's end");
        assert_eq!(
            logged(&log)
                .lines()
                .filter(|line| line.starts_with("answer"))
                .count(),
            1,
            "one Enter after the wait did not send exactly once:\n{}",
            logged(&log)
        );
    }

    /// A resize moves the send line, so its wait starts anew from the first whole frame at the
    /// new size.
    #[test]
    fn a_resize_starts_the_send_line_wait_anew() {
        let dir = test_dir("a-resize-starts-the-send-line-wait-anew");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        let (mut app, start) = asked(&mut terminal, program);
        let answered = || logged(&log).lines().any(|line| line.starts_with("answer"));
        let after = |ms| start + Duration::from_millis(ms);

        click_at(&mut app, an_answer, start);

        // The terminal shrinks at 200 ms, and the first whole frame at the new size is drawn then.
        app.terminal.backend_mut().resize(80, 20);
        app.handle(Msg::Resize { cols: 80, rows: 20 });
        app.try_draw_at(after(200)).expect("the frame draws");

        // An `Enter` 200 ms after that frame sends nothing: the wait started anew at the resize.
        app.feed(Msg::Key(Key::Enter), after(400));
        assert!(app.settle(Duration::from_secs(10)));
        assert!(!answered(), "an Enter 200 ms after the resize sent");
    }

    /// The last line of a paste never restarts the send wait, so a meant `Enter` soon after a
    /// paste is not held back by a wait the paste started.
    #[test]
    fn the_last_line_of_a_paste_does_not_delay_a_meant_enter() {
        let mut terminal = test_terminal();
        let (mut app, _dir) = typing_app(&mut terminal, "paste-last-line");
        let t0 = Instant::now();

        // A paste arrives as a fast run of keys ending in a line feed.
        feed_burst(&mut app, "y\n", t0);
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(20)), None);

        // The paste's last `Enter` was a line of the paste, so it did not start the wait.
        assert!(
            app.last_enter.is_none(),
            "the paste line restarted the send wait"
        );

        // A meant `Enter` after the paste's window starts the wait itself.
        let t1 = t0 + Duration::from_millis(500);
        app.feed(Msg::Key(Key::Enter), t1);
        assert!(
            app.last_enter.is_some(),
            "the meant Enter did not start the send wait"
        );
    }

    /// Where an answer takes no words, an `Enter` with a modifier sends as a plain one does, so it
    /// waits as well.
    #[test]
    fn an_enter_with_a_modifier_waits_as_well() {
        for key in [Key::ShiftEnter, Key::AltEnter] {
            let dir = test_dir("an-enter-with-a-modifier-waits-as-well");
            let log = dir.join("argv.log");
            let program = test_program(&log, "questions");
            let mut terminal = test_terminal();
            let (mut app, start) = asked(&mut terminal, program);
            let answered = || logged(&log).lines().any(|line| line.starts_with("answer"));
            let after = |ms| start + Duration::from_millis(ms);

            // Walk to a question that can be answered yes, reading each one on first, because a
            // yes opens only once every part was on the screen.
            let before = start - Duration::from_secs(1);
            let open = |app: &App<'_, TestBackend>| {
                buttons(&app.state)
                    .iter()
                    .any(|(button, _)| says_yes(button))
            };
            for step in 0..24 {
                assert!(app.settle(Duration::from_secs(10)));
                app.try_draw_at(before).expect("the frame draws");
                if open(&app) {
                    break;
                }
                let next = if step % 4 == 3 {
                    Key::Ctrl('n')
                } else {
                    Key::Enter
                };
                app.handle(Msg::Key(next));
            }
            assert!(open(&app), "no question opened its yes");
            click_at(&mut app, says_yes, start);
            assert_eq!(chosen(&app), Some(1));
            app.feed(Msg::Key(key), after(100));
            assert!(app.settle(Duration::from_secs(10)));
            assert!(!answered(), "{key:?} sent 100 ms after the frame");

            app.feed(Msg::Key(key), after(800));
            assert!(app.settle(Duration::from_secs(10)));
            assert!(answered(), "{key:?} sends after the wait");
        }
    }

    /// The click that brings the window to the front presses no button, whether the terminal sends
    /// it before or after it says so.
    #[test]
    fn the_click_that_brings_the_window_to_the_front_presses_nothing() {
        let dir = test_dir("the-click-that-brings-the-window");
        let program = test_program(&dir.join("argv.log"), "ok");
        let mut terminal = test_terminal();
        let (mut app, start) = asked(&mut terminal, program);
        let after = |ms| start + Duration::from_millis(ms);

        app.feed(Msg::Focus { focused: false }, start);
        click_at(&mut app, an_answer, after(10));
        assert_eq!(chosen(&app), None, "a press without focus chose");

        app.feed(Msg::Focus { focused: true }, after(1_000));
        click_at(&mut app, an_answer, after(1_299));
        assert_eq!(chosen(&app), None, "a press right after the focus chose");

        click_at(&mut app, an_answer, after(1_900));
        assert!(chosen(&app).is_some(), "a later click chooses");
    }

    /// A button that only just came to stand under the pointer is not pressed, on a card that opened
    /// and on one that moved.
    #[test]
    fn a_button_that_just_came_under_the_pointer_is_not_pressed() {
        let dir = test_dir("a-button-that-just-came");
        let program = test_program(&dir.join("argv.log"), "ok");
        let mut terminal = test_terminal();
        let (mut app, start) = asked(&mut terminal, program);
        let after = |ms| start + Duration::from_millis(ms);

        // The frame that opened the card was drawn one second before.
        let opened = start - Duration::from_secs(1);
        click_at(&mut app, an_answer, opened + Duration::from_millis(299));
        assert_eq!(chosen(&app), None, "a card that just opened took a press");

        app.terminal.backend_mut().resize(80, 20);
        app.handle(Msg::Resize { cols: 80, rows: 20 });
        app.try_draw_at(after(0)).expect("the frame draws");
        click_at(&mut app, an_answer, after(299));
        assert_eq!(chosen(&app), None, "a card that just moved took a press");

        click_at(&mut app, an_answer, after(900));
        assert!(chosen(&app).is_some(), "a button that stands is pressed");

        // The card moves, and the press comes before any frame showed it there.
        let first = chosen(&app);
        app.handle(Msg::Key(Key::Esc));
        app.try_draw_at(after(2_000)).expect("the frame draws");
        assert_eq!(chosen(&app), None, "nothing is chosen any more");
        app.terminal.backend_mut().resize(120, 36);
        app.handle(Msg::Resize {
            cols: 120,
            rows: 36,
        });
        click_at(&mut app, an_answer, after(3_000));
        assert_eq!(
            chosen(&app),
            None,
            "a press met a button no frame showed there"
        );
        click_at(&mut app, an_answer, after(4_000));
        assert_eq!(chosen(&app), first, "once it stands there it is pressed");
    }

    #[test]
    fn closed_input_writes_nothing() {
        // The main loop reads the process-wide signal flag, so it must not run
        // beside a test that raises one.
        let _serial = crate::terminal::TEST_LOCK
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        let dir = test_dir("closed-input-writes-nothing");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        let mut app = App::new(&mut terminal, program, Options::default());

        assert_eq!(app.handle(Msg::Resize { cols: 80, rows: 24 }), None);
        assert_eq!(
            app.handle(Msg::Tick {
                now: 1_795_641_244_000
            }),
            None
        );
        assert!(app.settle(Duration::from_secs(10)));
        assert_eq!(app.state.inbox.rows.len(), 3);

        assert_eq!(app.handle(Msg::InputClosed), Some(0));

        let calls = logged(&log);
        assert!(
            calls.lines().any(|line| line.starts_with("inbox --json")),
            "{calls}"
        );
        assert!(
            calls.lines().any(|line| line.starts_with("status --json")),
            "{calls}"
        );
        assert!(
            !calls.lines().any(|line| line.starts_with("answer")),
            "{calls}"
        );

        let dir = test_dir("closed-input-writes-nothing-run");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        let events = Box::new(ScriptedEvents::new(vec![
            Msg::Resize { cols: 80, rows: 24 },
            Msg::Tick {
                now: 1_795_641_244_000,
            },
        ]));
        assert_eq!(
            run(&mut terminal, events, program, Options::default(), false),
            0
        );
        let calls = logged(&log);
        assert!(
            !calls.lines().any(|line| line.starts_with("answer")),
            "{calls}"
        );
    }

    #[test]
    fn empty_frame_draws() {
        let dir = test_dir("empty-frame-draws");
        let program = test_program(&dir.join("argv.log"), "ok");
        let mut terminal = test_terminal();
        {
            let mut app = App::new(&mut terminal, program, Options::default());
            app.draw();
        }
        let buffer = terminal.backend().buffer();
        for cell in buffer.content() {
            assert_eq!(cell.symbol(), " ");
        }
    }

    #[test]
    fn esc_writes_nothing() {
        let dir = test_dir("esc-writes-nothing");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        let mut app = App::new(&mut terminal, program, Options::default());

        assert_eq!(app.handle(Msg::Key(Key::Esc)), None);
        assert!(app.settle(Duration::from_secs(10)));

        let calls = logged(&log);
        assert!(
            !calls.lines().any(|line| line.starts_with("answer")),
            "{calls}"
        );
    }

    #[test]
    fn run_returns_the_quit_code() {
        // The main loop reads the process-wide signal flag, so it must not run
        // beside a test that raises one.
        let _serial = crate::terminal::TEST_LOCK
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        let dir = test_dir("run-returns-the-quit-code");
        let log = dir.join("argv.log");

        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        let events = Box::new(ScriptedEvents::new(vec![Msg::Terminate { signal: 15 }]));
        assert_eq!(
            run(&mut terminal, events, program, Options::default(), false),
            143
        );

        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        let events = Box::new(ScriptedEvents::new(vec![Msg::ThreadLost {
            thread: "input",
        }]));
        assert_eq!(
            run(&mut terminal, events, program, Options::default(), false),
            1
        );
    }

    #[test]
    fn chat_send_does_not_hold_the_quit() {
        let dir = test_dir("chat-send-does-not-hold-the-quit");
        let log = dir.join("argv.log");
        let program = test_program(&log, "chat-slow");
        let mut terminal = test_terminal();
        let mut app = App::new(&mut terminal, program, Options::default());

        // A key resolves against the size, so the terminal is sized before one is sent.
        assert_eq!(app.handle(Msg::Resize { cols: 80, rows: 24 }), None);
        app.state.chat_view.bot = Some(BotId("hello".into()));
        app.state.chat_view.mode = ChatMode::Typing;
        app.state.chat_view.draft = "hi".into();
        assert_eq!(app.handle(Msg::Key(Key::Enter)), None);
        // Long enough for the send to be out and the fixture to be sleeping on it.
        std::thread::sleep(Duration::from_millis(300));

        // The first press draws the exit hint, and the second one leaves at once.
        assert_eq!(app.handle(Msg::Key(Key::Ctrl('d'))), None);
        let started = Instant::now();
        assert_eq!(app.handle(Msg::Key(Key::Ctrl('d'))), Some(0));
        let elapsed = started.elapsed();
        assert!(elapsed < Duration::from_millis(500), "{elapsed:?}");

        let deadline = Instant::now() + Duration::from_secs(10);
        while Instant::now() < deadline && !logged(&log).contains("fixture-chat-done") {
            std::thread::sleep(Duration::from_millis(100));
        }
        let calls = logged(&log);
        assert!(calls.contains("fixture-chat-done"), "{calls}");
    }

    /// A chat send turns the event source's fast tick on and its reply turns it off, through the
    /// flag the App shares.
    #[test]
    fn tx_07_a_chat_send_sets_the_working_flag_and_its_reply_clears_it() {
        let dir = test_dir("a-chat-send-sets-the-working-flag-and-its-reply-clears-it");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        let mut app = App::new(&mut terminal, program, Options::default());

        // A key resolves against the size, so the terminal is sized before one is sent.
        assert_eq!(app.handle(Msg::Resize { cols: 80, rows: 24 }), None);
        app.state.chat_view.bot = Some(BotId("hello".into()));
        app.state.chat_view.mode = ChatMode::Typing;
        app.state.chat_view.draft = "hi".into();
        assert_eq!(app.handle(Msg::Key(Key::Enter)), None);
        assert!(app.working().load(Ordering::Relaxed));
        assert!(app.settle(Duration::from_secs(10)));
        assert!(!app.working().load(Ordering::Relaxed));
    }

    /// Under no motion a chat send leaves the working flag off, so the loop stays on its
    /// one-second clock while the mark stands still.
    #[test]
    fn a_still_screen_never_ticks_faster_for_a_send() {
        let dir = test_dir("a-still-screen-never-ticks-faster-for-a-send");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        let still = Options {
            no_motion: true,
            ..Options::default()
        };
        let mut app = App::new(&mut terminal, program, still);
        assert_eq!(app.handle(Msg::Resize { cols: 80, rows: 24 }), None);
        app.state.chat_view.bot = Some(BotId("hello".into()));
        app.state.chat_view.mode = ChatMode::Typing;
        app.state.chat_view.draft = "hi".into();
        assert_eq!(app.handle(Msg::Key(Key::Enter)), None);
        assert!(app.state.chat_view.sending.is_some(), "the send went out");
        assert!(!app.working().load(Ordering::Relaxed));
        assert!(app.settle(Duration::from_secs(10)));
    }

    /// The loop gives its working flag to the event source, so the source that ticks is the one
    /// the loop sets.
    #[test]
    fn tx_07_the_loop_hands_its_working_flag_to_the_event_source() {
        // The main loop reads the process-wide signal flag, so it must not run
        // beside a test that raises one.
        let _serial = crate::terminal::TEST_LOCK
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        let seen = Arc::new(std::sync::Mutex::new(false));
        struct Probe {
            seen: Arc<std::sync::Mutex<bool>>,
        }
        impl EventSource for Probe {
            fn watch_working(&mut self, _working: Arc<AtomicBool>) {
                *self.seen.lock().unwrap() = true;
            }

            fn run(self: Box<Self>, tx: Sender<Msg>, _stamps: crate::event::StampQueue) {
                let _ = tx.send(Msg::InputClosed);
            }
        }
        let dir = test_dir("the-loop-hands-its-working-flag-to-the-event-source");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        assert_eq!(
            run(
                &mut terminal,
                Box::new(Probe {
                    seen: Arc::clone(&seen),
                }),
                program,
                Options::default(),
                false
            ),
            0
        );
        assert!(*seen.lock().unwrap());
    }

    /// A terminal whose first frame lands and whose later frames fail. The failing draw raises
    /// SIGTERM first, so the signal is pending when the loop reads the failure.
    struct FailingBackend {
        inner: TestBackend,
        frames: usize,
    }

    impl Backend for FailingBackend {
        type Error = std::io::Error;

        fn draw<'a, I>(&mut self, content: I) -> Result<(), Self::Error>
        where
            I: Iterator<Item = (u16, u16, &'a ratatui::buffer::Cell)>,
        {
            self.frames += 1;
            if self.frames > 1 {
                // SAFETY: the installed handler only stores the number into an atomic, so raising
                // the signal records it instead of ending the test process.
                unsafe {
                    libc::raise(libc::SIGTERM);
                }
                return Err(std::io::Error::other("the terminal refused the frame"));
            }
            let Ok(()) = self.inner.draw(content);
            Ok(())
        }

        fn hide_cursor(&mut self) -> Result<(), Self::Error> {
            let Ok(()) = self.inner.hide_cursor();
            Ok(())
        }

        fn show_cursor(&mut self) -> Result<(), Self::Error> {
            let Ok(()) = self.inner.show_cursor();
            Ok(())
        }

        fn get_cursor_position(&mut self) -> Result<ratatui::layout::Position, Self::Error> {
            let Ok(position) = self.inner.get_cursor_position();
            Ok(position)
        }

        fn set_cursor_position<P: Into<ratatui::layout::Position>>(
            &mut self,
            position: P,
        ) -> Result<(), Self::Error> {
            let Ok(()) = self.inner.set_cursor_position(position);
            Ok(())
        }

        fn clear(&mut self) -> Result<(), Self::Error> {
            let Ok(()) = self.inner.clear();
            Ok(())
        }

        fn clear_region(&mut self, clear_type: ClearType) -> Result<(), Self::Error> {
            let Ok(()) = self.inner.clear_region(clear_type);
            Ok(())
        }

        fn size(&self) -> Result<ratatui::layout::Size, Self::Error> {
            let Ok(size) = self.inner.size();
            Ok(size)
        }

        fn window_size(&mut self) -> Result<ratatui::backend::WindowSize, Self::Error> {
            let Ok(size) = self.inner.window_size();
            Ok(size)
        }

        fn flush(&mut self) -> Result<(), Self::Error> {
            let Ok(()) = self.inner.flush();
            Ok(())
        }
    }

    /// A draw that fails inside the loop leaves through the termination signal waiting behind it,
    /// so the exit code names the signal rather than the failed draw.
    #[test]
    fn a_failed_draw_with_a_pending_sigterm_exits_143() {
        // The main loop reads the process-wide signal flag, so it must not run
        // beside a test that raises one.
        let _serial = crate::terminal::TEST_LOCK
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        crate::terminal::install_signal_handler().expect("the signal handler installs");
        // A signal left by an earlier test would otherwise be the one this test reads.
        let _ = crate::terminal::take_signal();

        /// Sends one tick and leaves the channel open, so the loop handles it and then draws.
        struct OneTick;
        impl EventSource for OneTick {
            fn run(self: Box<Self>, tx: Sender<Msg>, _stamps: crate::event::StampQueue) {
                let _ = tx.send(Msg::Tick { now: 0 });
            }
        }

        let dir = test_dir("a-failed-draw-with-a-pending-sigterm-exits-143");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = Terminal::new(FailingBackend {
            inner: TestBackend::new(80, 24),
            frames: 0,
        })
        .expect("the failing terminal starts");
        let code = run(
            &mut terminal,
            Box::new(OneTick),
            program,
            Options::default(),
            false,
        );
        assert_eq!(code, 128 + libc::SIGTERM);
        assert!(terminal.backend().frames >= 2, "the loop never drew again");
        assert_eq!(crate::terminal::take_signal(), None);
    }

    /// A changed setting acts before the next frame and saves that choice alone, so what another
    /// screen saved in the meantime stays, and a file that takes no write leaves one line and the
    /// change in force.
    #[test]
    fn a_changed_setting_acts_at_once_and_is_saved() {
        let dir = test_dir("a-changed-setting-acts-and-is-saved");
        let path = dir.join("config").join("ui.json");
        let mut terminal = Terminal::new(TestBackend::new(80, 24)).expect("the terminal opens");
        let program = test_program(&dir.join("argv.log"), "ok");
        let mut app = App::new(&mut terminal, program, Options::default());
        app.keep_settings(SettingsStart {
            path: Some(path.clone()),
            locks: Locks::default(),
        });
        let change = |app: &mut App<'_, TestBackend>, setting| {
            let (before, mouse) = (app.state.settings, app.state.mouse);
            assert!(crate::state::change_setting(&mut app.state, setting));
            app.apply_settings(before, mouse);
        };

        change(&mut app, crate::state::Setting::Glyphs);
        assert!(app.opts.ascii && app.state.flat_boxes);
        let mut other = Stored::read(&path).expect("the file is written");
        other.motion = false;
        other.write(&path).expect("the other screen writes");
        change(&mut app, crate::state::Setting::Theme);
        let saved = Stored::read(&path).expect("the file reads");
        assert!(saved.ascii && saved.mono && !saved.motion, "{saved:?}");

        std::fs::remove_file(&path).expect("the file goes");
        std::fs::create_dir(&path).expect("a folder takes its name");
        change(&mut app, crate::state::Setting::Notices);
        assert!(app.bell);
        let line = app.state.last_error.as_ref().expect("the failure is named");
        assert!(line.text.starts_with(SAVE_FAILED), "{}", line.text);
        assert!(line.text.contains("ui.json"), "{}", line.text);
    }

    /// A recording double for the modes a frame's bracket writes through.
    struct SyncLog(std::sync::Mutex<Vec<(crate::terminal::Mode, bool)>>);

    impl crate::terminal::Modes for SyncLog {
        fn set(&self, mode: crate::terminal::Mode, on: bool) -> std::io::Result<()> {
            self.0
                .lock()
                .unwrap_or_else(|error| error.into_inner())
                .push((mode, on));
            Ok(())
        }
    }

    /// A refused frame still closes the bracket it opened, so the terminal is never left holding a
    /// screen it will only show on its own timeout.
    #[test]
    fn dl_03_a_failed_draw_still_ends_the_bracket() {
        // The main loop reads the process-wide signal flag, so it must not run
        // beside a test that raises one.
        let _serial = crate::terminal::TEST_LOCK
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        crate::terminal::install_signal_handler().expect("the signal handler installs");
        // A signal left by an earlier test would otherwise be the one this test reads.
        let _ = crate::terminal::take_signal();

        /// Sends one tick and leaves the channel open, so the loop handles it and then draws.
        struct OneTick;
        impl EventSource for OneTick {
            fn run(self: Box<Self>, tx: Sender<Msg>, _stamps: crate::event::StampQueue) {
                let _ = tx.send(Msg::Tick { now: 0 });
            }
        }

        let dir = test_dir("dl-03-a-failed-draw-still-ends-the-bracket");
        let argv = dir.join("argv.log");
        let program = test_program(&argv, "ok");
        let mut terminal = Terminal::new(FailingBackend {
            inner: TestBackend::new(80, 24),
            frames: 0,
        })
        .expect("the failing terminal starts");
        let log = Arc::new(SyncLog(std::sync::Mutex::new(Vec::new())));
        let modes: Arc<dyn crate::terminal::Modes> = log.clone();
        let guard = crate::terminal::Guard::install(modes).expect("the guard installs");
        let code = run_to_exit(
            &mut terminal,
            Box::new(OneTick),
            program,
            Options::default(),
            false,
            Some(guard.bracket()),
            None,
        )
        .code;
        assert_eq!(code, 128 + libc::SIGTERM);

        // The guard is still installed, so a bracket entry can only come from a draw and a bracket
        // the failed draw left open would not be closed behind it.
        let entries: Vec<(crate::terminal::Mode, bool)> = log
            .0
            .lock()
            .unwrap_or_else(|error| error.into_inner())
            .iter()
            .filter(|(mode, _)| *mode == crate::terminal::Mode::SyncUpdate)
            .copied()
            .collect();
        for (index, (mode, on)) in entries.iter().enumerate() {
            assert_eq!(*mode, crate::terminal::Mode::SyncUpdate, "{entries:?}");
            assert_eq!(
                *on,
                index % 2 == 0,
                "entry {index} breaks the on and off alternation: {entries:?}"
            );
        }
        assert!(
            entries.iter().filter(|(_, on)| *on).count() >= 2,
            "the failed frame opened no bracket: {entries:?}"
        );
        assert_eq!(
            entries.last().map(|(_, on)| *on),
            Some(false),
            "the bracket was left open: {entries:?}"
        );
        assert_eq!(
            entries.iter().filter(|(_, on)| *on).count(),
            entries.iter().filter(|(_, on)| !on).count(),
            "{entries:?}"
        );
        drop(guard);
    }

    /// A start without `--bell` never asks for the terminal variables, and a start with it does.
    #[test]
    fn tx_01_only_a_bell_start_detects_the_notifier() {
        let mut asked = false;
        assert!(notifier_for(false, || {
            asked = true;
            None
        })
        .is_none());
        assert!(!asked, "a start without --bell read the terminal variables");

        let found = notifier_for(true, || {
            crate::notify_osc::NotificationCapabilities::from_env(
                true,
                Some(std::ffi::OsStr::new("iTerm.app")),
                None,
            )
            .map(OscBackend::new)
        });
        assert!(
            found.is_some(),
            "a --bell start keeps what the detection found"
        );
    }

    /// An armed print is written on a clean exit only: an exit by a signal or a lost thread
    /// prints nothing.
    #[test]
    fn tx_25_only_a_clean_exit_prints_the_conversation() {
        let mut state = crate::state::State {
            print_on_exit: true,
            ..crate::state::State::default()
        };
        state.chat.rows.messages = vec![crate::model::Message {
            role: crate::model::Role::Bot,
            text: "done".to_string(),
            ..Default::default()
        }];
        assert_eq!(exit_print(0, &state).as_deref(), Some("done\n"));
        assert_eq!(
            exit_print(128 + 15, &state),
            None,
            "a signal prints nothing"
        );
        assert_eq!(exit_print(1, &state), None, "a lost thread prints nothing");
    }

    /// The loop asks for the terminal variables only on a `--bell` start.
    #[test]
    fn tx_01_the_loop_detects_the_notifier_only_under_bell() {
        // The main loop reads the process-wide signal flag, so it must not run
        // beside a test that raises one.
        let _serial = crate::terminal::TEST_LOCK
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        for bell in [false, true] {
            let dir = test_dir(&format!("tx-01-loop-detects-{bell}"));
            let program = test_program(&dir.join("argv.log"), "ok");
            let mut terminal = test_terminal();
            let mut asked = false;
            let events = Box::new(ScriptedEvents::new(vec![Msg::InputClosed]));
            let code = run_with_detect(
                &mut terminal,
                events,
                program,
                Options::default(),
                bell,
                || {
                    asked = true;
                    None
                },
                (None, None),
            )
            .code;
            assert_eq!(code, 0);
            assert_eq!(asked, bell, "a start with bell {bell} asked: {asked}");
        }
    }

    /// An App on the page with a bot chosen and the draft open for typing, and the folder its
    /// program logs to, which the caller keeps until the App is gone.
    fn typing_app<'t>(
        terminal: &'t mut Terminal<TestBackend>,
        name: &str,
    ) -> (App<'t, TestBackend>, crate::cli::TestDir) {
        let dir = test_dir(name);
        let program = test_program(&dir.join("argv.log"), "ok");
        let mut app = App::new(terminal, program, Options::default());
        assert_eq!(app.handle(Msg::Resize { cols: 80, rows: 24 }), None);
        app.state.chat_view.bot = Some(BotId("hello".into()));
        app.state.chat_view.mode = ChatMode::Typing;
        (app, dir)
    }

    /// An App on the page with the menu's confirm line open on a pause.
    fn confirming_app<'t>(
        terminal: &'t mut Terminal<TestBackend>,
        log: &std::path::Path,
    ) -> App<'t, TestBackend> {
        let program = test_program(log, "ok");
        let mut app = App::new(terminal, program, Options::default());
        assert_eq!(app.handle(Msg::Resize { cols: 80, rows: 24 }), None);
        app.state.palette = Some(Palette {
            confirm: Some((Verb::Pause, BotId("hello".to_string()))),
            ..Palette::default()
        });
        app
    }

    /// Feeds each character of a text as one key at the same instant, an Enter for a line feed.
    fn feed_burst<B: Backend>(app: &mut App<'_, B>, text: &str, at: Instant) {
        for ch in text.chars() {
            let key = if ch == '\n' {
                Key::Enter
            } else {
                Key::Char(ch)
            };
            assert_eq!(app.feed(Msg::Key(key), at), None);
        }
    }

    /// Forty characters that arrive in one tick reach the draft as one edit: none of them shows
    /// until the run is over, and then all forty land together.
    #[test]
    fn tx_10_forty_characters_in_one_tick_insert_as_one_draft_edit() {
        let mut terminal = test_terminal();
        let (mut app, _dir) = typing_app(&mut terminal, "tx-10-forty");
        let text = "abcdefghij".repeat(4);
        let t0 = Instant::now();
        feed_burst(&mut app, &text, t0);
        assert_eq!(
            app.state.chat_view.draft, "",
            "no key of the run is typed alone"
        );
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(20)), None);
        assert_eq!(app.state.chat_view.draft, text);
        assert_eq!(app.state.chat_view.caret, 40);
    }

    /// Keys typed at a person's pace stay keys: each lands on its own once the next one shows it
    /// was not part of a run.
    #[test]
    fn tx_10_slow_typing_stays_per_key() {
        let mut terminal = test_terminal();
        let (mut app, _dir) = typing_app(&mut terminal, "tx-10-slow");
        let t0 = Instant::now();
        let step = Duration::from_millis(50);
        assert_eq!(app.feed(Msg::Key(Key::Char('a')), t0), None);
        assert_eq!(app.feed(Msg::Key(Key::Char('b')), t0 + step), None);
        assert_eq!(app.state.chat_view.draft, "a");
        assert_eq!(app.feed(Msg::Key(Key::Char('c')), t0 + step * 2), None);
        assert_eq!(app.state.chat_view.draft, "ab");
        assert_eq!(app.flush_burst(t0 + step * 3), None);
        assert_eq!(app.state.chat_view.draft, "abc");
    }

    /// An Enter inside a run, or just after it, is a line of the paste and sends nothing. An
    /// Enter pressed once the run's window has passed sends the whole draft.
    #[test]
    fn tx_10_a_burst_then_a_real_enter_sends_the_whole_burst() {
        let mut terminal = test_terminal();
        let (mut app, _dir) = typing_app(&mut terminal, "tx-10-enter");
        let t0 = Instant::now();
        feed_burst(&mut app, "one\ntwo", t0);
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(20)), None);
        assert_eq!(app.state.chat_view.draft, "one\ntwo");
        assert_eq!(
            app.feed(Msg::Key(Key::Enter), t0 + Duration::from_millis(40)),
            None
        );
        assert_eq!(app.state.chat_view.draft, "one\ntwo\n");
        assert!(
            app.state.chat_view.sending.is_none(),
            "a late paste line sent"
        );

        assert_eq!(
            app.feed(Msg::Key(Key::Enter), t0 + Duration::from_millis(400)),
            None
        );
        let sending = app
            .state
            .chat_view
            .sending
            .as_ref()
            .expect("the Enter sends");
        assert_eq!(sending.text, "one\ntwo");
        assert_eq!(app.state.chat_view.draft, "");
    }

    /// A run of more than ten lines lands through the paste path, so it draws as one chip that
    /// keeps the whole text.
    #[test]
    fn tx_10_a_burst_over_ten_lines_lands_as_one_chip() {
        let mut terminal = test_terminal();
        let (mut app, _dir) = typing_app(&mut terminal, "tx-10-chip");
        let text = (1..=11)
            .map(|n| format!("line {n}"))
            .collect::<Vec<_>>()
            .join("\n");
        let t0 = Instant::now();
        feed_burst(&mut app, &text, t0);
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(20)), None);
        assert_eq!(app.state.chat_view.draft, "[pasted 11 lines]");
        assert_eq!(
            app.state.chat_view.pastes,
            vec![("[pasted 11 lines]".to_string(), text)]
        );
        assert!(app.state.chat_view.sending.is_none());
    }

    /// A run that lands while the menu's confirm line is drawn is a paste, so the `y` inside it
    /// never confirms the verb.
    #[test]
    fn tx_10_a_burst_on_the_confirm_line_never_confirms() {
        let dir = test_dir("tx-10-confirm");
        let log = dir.join("argv.log");
        let mut terminal = test_terminal();
        let mut app = confirming_app(&mut terminal, &log);
        let t0 = Instant::now();
        feed_burst(&mut app, "yes please", t0);
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(20)), None);
        assert!(
            app.state
                .palette
                .as_ref()
                .is_some_and(|palette| palette.confirm.is_some()),
            "the confirm line is still open"
        );
        assert!(app.settle(Duration::from_secs(10)));
        let calls = logged(&log);
        assert!(
            !calls.lines().any(|line| line.starts_with("pause")),
            "{calls}"
        );
    }

    /// A lone key that waits to see whether a run follows reaches the reducer as that key, so a
    /// single `Enter` still confirms and a `y` never does.
    #[test]
    fn tx_10_a_lone_key_on_the_confirm_line_still_confirms() {
        let dir = test_dir("tx-10-confirm-key");
        let mut terminal = test_terminal();
        let mut app = confirming_app(&mut terminal, &dir.join("argv.log"));
        let t0 = Instant::now();
        app.draw();
        assert_eq!(app.feed(Msg::Key(Key::Char('y')), t0), None);
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(20)), None);
        assert!(app.state.palette.is_some(), "a letter confirms nothing");
        let t1 = t0 + Duration::from_millis(500);
        assert_eq!(app.feed(Msg::Key(Key::Enter), t1), None);
        assert_eq!(app.flush_burst(t1 + Duration::from_millis(20)), None);
        assert!(app.state.palette.is_none(), "the single Enter confirmed");
    }

    /// Types a text at one instant into a fresh draft and returns the draft once the run is over.
    fn burst_draft(name: &str, text: &str) -> String {
        let mut terminal = test_terminal();
        let (mut app, _dir) = typing_app(&mut terminal, name);
        let t0 = Instant::now();
        feed_burst(&mut app, text, t0);
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(200)), None);
        app.state.chat_view.draft.clone()
    }

    /// A held key goes before a non-ASCII character that follows it, so a run with an accent in
    /// its second place keeps its order.
    #[test]
    fn tx_10_a_non_ascii_second_character_keeps_the_order() {
        assert_eq!(burst_draft("tx-10-fur", "für"), "für");
        assert_eq!(burst_draft("tx-10-euro", "1€ deal"), "1€ deal");
    }

    /// Two non-ASCII characters after a held key lose nothing: the held key lands first and is
    /// never overwritten by the next one.
    #[test]
    fn tx_10_a_held_key_before_two_non_ascii_characters_is_kept() {
        assert_eq!(burst_draft("tx-10-aeeb", "aééb"), "aééb");
    }

    /// A pasted first line of two characters the detector never holds is still a line of the
    /// paste, so its return adds a line feed and sends nothing.
    #[test]
    fn tx_10_a_short_non_ascii_first_line_is_not_sent() {
        let mut terminal = test_terminal();
        let (mut app, _dir) = typing_app(&mut terminal, "tx-10-cjk");
        let t0 = Instant::now();
        feed_burst(&mut app, "你好\n世界世界", t0);
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(200)), None);
        assert!(
            app.state.chat_view.sending.is_none(),
            "the first line was sent"
        );
        assert_eq!(app.state.chat_view.draft, "你好\n世界世界");
    }

    /// A bracketed paste lets a held key go first, so the key and the paste land in order.
    #[test]
    fn tx_10_a_held_key_lands_before_a_bracketed_paste() {
        let mut terminal = test_terminal();
        let (mut app, _dir) = typing_app(&mut terminal, "tx-10-held-paste");
        let t0 = Instant::now();
        assert_eq!(app.feed(Msg::Key(Key::Char('a')), t0), None);
        assert_eq!(app.feed(Msg::Paste("b".to_string()), t0), None);
        assert_eq!(app.state.chat_view.draft, "ab");
    }

    /// The loop lets a held key go once its window ends, with no message behind it, so a lone
    /// key typed into the menu's filter draws at once rather than on the next message.
    #[test]
    fn tx_10_the_loop_lets_a_lone_held_key_go_on_its_own() {
        // The main loop reads the process-wide signal flag, so it must not run
        // beside a test that raises one.
        let _serial = crate::terminal::TEST_LOCK
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        struct LoneKey;
        impl EventSource for LoneKey {
            fn run(self: Box<Self>, tx: Sender<Msg>, stamps: crate::event::StampQueue) {
                for msg in [Msg::Resize { cols: 80, rows: 24 }, Msg::Key(Key::Char('/'))] {
                    if crate::event::carries_stamp(&msg) {
                        stamps.lock().unwrap().push_back(Instant::now());
                    }
                    let _ = tx.send(msg);
                }
                std::thread::sleep(Duration::from_millis(100));
                let msg = Msg::Key(Key::Char('z'));
                if crate::event::carries_stamp(&msg) {
                    stamps.lock().unwrap().push_back(Instant::now());
                }
                let _ = tx.send(msg);
                std::thread::sleep(Duration::from_millis(300));
                // The loop returns on the signal without a draw, so only a frame drawn before
                // it can show the key.
                let _ = tx.send(Msg::Terminate { signal: 15 });
            }
        }
        let dir = test_dir("tx-10-loop-flush");
        let program = test_program(&dir.join("argv.log"), "ok");
        let mut terminal = test_terminal();
        let code = run(
            &mut terminal,
            Box::new(LoneKey),
            program,
            Options::default(),
            false,
        );
        assert_eq!(code, 128 + 15);
        let symbols: Vec<&str> = terminal
            .backend()
            .buffer()
            .content()
            .iter()
            .map(|cell| cell.symbol())
            .collect();
        let rows: Vec<String> = symbols.chunks(80).map(|row| row.concat()).collect();
        assert!(
            rows.iter().any(|row| row.trim() == "/z"),
            "the last frame drew no filter of z:\n{}",
            rows.join("\n")
        );
    }

    /// Keys that reach the loop together on a screen that takes no text are keys, not a paste:
    /// a link that batches its writes still opens the list. The return behind the Tab was pressed
    /// before the list stood on the screen, so it waits for a drawn frame and picks no bot unseen.
    #[test]
    fn tx_10_a_tab_opens_the_list_and_a_return_beside_it_waits_for_the_frame() {
        let dir = test_dir("tx-10-list-enter");
        let program = test_program(&dir.join("argv.log"), "ok");
        let mut terminal = test_terminal();
        let mut app = App::new(&mut terminal, program, Options::default());
        // These cases read the page at rest, so the composer the screen opens on is left alone.
        app.state.start_on_chat = false;
        assert_eq!(
            app.handle(Msg::Resize {
                cols: 120,
                rows: 30
            }),
            None
        );
        assert_eq!(
            app.handle(Msg::Tick {
                now: 1_795_641_244_000
            }),
            None
        );
        assert!(app.settle(Duration::from_secs(10)));
        assert_eq!(app.state.zone, crate::state::Zone::Pane);
        let t0 = Instant::now();
        assert_eq!(app.feed(Msg::Key(Key::Tab), t0), None);
        assert_eq!(
            app.feed(Msg::Key(Key::Enter), t0 + Duration::from_millis(5)),
            None
        );
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(200)), None);
        assert_eq!(
            app.state.zone,
            crate::state::Zone::Panel,
            "the Tab was dropped or the return acted on a list nobody saw"
        );
        app.state.footer_unseen = false;
        assert_eq!(
            app.feed(Msg::Key(Key::Enter), t0 + Duration::from_millis(400)),
            None
        );
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(600)), None);
        assert_eq!(
            app.state.zone,
            crate::state::Zone::Pane,
            "the return after a drawn list was dropped"
        );
    }

    /// Two Tab keys at one instant on a screen that takes no text each move the keys once, and a
    /// Tab inside a typed run is a character of the paste, never a move.
    #[test]
    fn tx_10_two_tab_keys_at_one_instant_both_act() {
        let dir = test_dir("tx-10-two-tabs");
        let program = test_program(&dir.join("argv.log"), "ok");
        let mut terminal = test_terminal();
        let mut app = App::new(&mut terminal, program, Options::default());
        app.state.start_on_chat = false;
        assert_eq!(app.handle(Msg::Resize { cols: 80, rows: 24 }), None);
        // Tab has a list to go to once a status read names a bot.
        app.state.status.rows.rows = vec![crate::model::StatusRow {
            kind: "bot".to_string(),
            ..crate::model::StatusRow::default()
        }];
        let t0 = Instant::now();
        assert_eq!(app.feed(Msg::Key(Key::Tab), t0), None);
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(200)), None);
        assert_eq!(app.state.zone, crate::state::Zone::Panel);
        assert_eq!(app.feed(Msg::Key(Key::Tab), t0), None);
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(400)), None);
        assert_eq!(app.state.zone, crate::state::Zone::Pane);
    }

    /// A paste that arrives as a run of keys and holds a tab lands as text with its tab, and the
    /// keys never move to the panel.
    #[test]
    fn paste_with_tab_keeps_the_tab_in_the_draft() {
        let dir = test_dir("tx-10-paste-tab");
        let program = test_program(&dir.join("argv.log"), "ok");
        let mut terminal = test_terminal();
        let mut app = App::new(&mut terminal, program, Options::default());
        app.state.start_on_chat = false;
        assert_eq!(app.handle(Msg::Resize { cols: 80, rows: 24 }), None);
        app.state.chat_view.bot = Some(BotId("hello".to_string()));
        app.state.chat_view.mode = crate::state::ChatMode::Typing;
        let t0 = Instant::now();
        let mut at = t0;
        for key in [
            Key::Char('a'),
            Key::Char('b'),
            Key::Char('c'),
            Key::Tab,
            Key::Char('d'),
            Key::Char('e'),
        ] {
            assert_eq!(app.feed(Msg::Key(key), at), None);
            at += Duration::from_millis(1);
        }
        assert_eq!(app.flush_burst(at + Duration::from_millis(200)), None);
        assert_eq!(app.state.chat_view.draft, "abc\tde");
        assert_eq!(app.state.zone, crate::state::Zone::Pane);
        assert_eq!(app.state.chat_view.mode, crate::state::ChatMode::Typing);
    }

    /// The live view opens while a message is typed and keeps that mode, yet no key pressed in it is
    /// held back as a paste.
    #[test]
    fn the_live_view_takes_no_text() {
        let mut terminal = test_terminal();
        let (mut app, _dir) = typing_app(&mut terminal, "live-takes-no-text");
        assert!(app.takes_text());
        app.state.live = Some(crate::state::LiveView::default());
        assert!(!app.takes_text());
        // The find takes text, one key at a time, so nothing typed fast in it waits or is a paste.
        let find = crate::state::LiveFind {
            typing: true,
            ..crate::state::LiveFind::default()
        };
        app.state.live = Some(crate::state::LiveView {
            find: Some(find),
            ..crate::state::LiveView::default()
        });
        assert!(!app.takes_text());
    }

    /// Quitting ends the child of a follow before the loop returns, though it ignores SIGTERM.
    #[test]
    fn quitting_leaves_no_follow_child() {
        let dir = test_dir("quitting-leaves-no-follow-child");
        let log = dir.join("argv.log");
        let program = test_program(&log, "follow-hold");
        let mut terminal = test_terminal();
        let mut app = App::new(&mut terminal, program, Options::default());
        let follow = app.follow.as_mut().expect("the follow worker runs");
        follow.submit(&Effect::Follow {
            id: 1,
            bot: BotId("hello".to_string()),
            run: None,
            after: 0,
        });
        // The records come from the child, so it runs once the first ones are here.
        assert!(matches!(
            app.rx.recv_timeout(Duration::from_secs(15)),
            Ok(Msg::Steps { .. })
        ));
        let calls = logged(&log);
        let pid = calls
            .lines()
            .find_map(|line| line.strip_prefix("fixture-follow-pid "))
            .expect("the fixture logs its process id");

        let started = Instant::now();
        assert_eq!(app.handle(Msg::InputClosed), Some(0));
        assert!(started.elapsed() < Duration::from_secs(1));
        let alive = std::process::Command::new("kill")
            .args(["-0", pid])
            .stderr(std::process::Stdio::null())
            .status()
            .expect("kill runs");
        assert!(!alive.success(), "{pid} is left");
    }

    /// The filter a menu reads after its keys reached the loop on the page at rest.
    fn menu_filter_after(steps: &[(&str, u64)], name: &str) -> String {
        let dir = test_dir(name);
        let program = test_program(&dir.join("argv.log"), "ok");
        let mut terminal = test_terminal();
        let mut app = App::new(&mut terminal, program, Options::default());
        // These cases read the page at rest, so the composer the screen opens on is left alone.
        app.state.start_on_chat = false;
        assert_eq!(app.handle(Msg::Resize { cols: 80, rows: 24 }), None);
        let t0 = Instant::now();
        let mut last = t0;
        for (keys, at) in steps {
            last = t0 + Duration::from_millis(*at);
            feed_burst(&mut app, keys, last);
        }
        assert_eq!(app.flush_burst(last + Duration::from_millis(200)), None);
        app.state
            .palette
            .as_ref()
            .map(|palette| palette.filter.clone())
            .expect("the menu is open")
    }

    /// Keys that reach the menu's filter at one instant land as typed text, so none is lost.
    #[test]
    fn tx_10_a_command_typed_at_one_instant_lands_whole_in_the_filter() {
        assert_eq!(
            menu_filter_after(&[("/pau", 0)], "tx-10-filter-burst"),
            "pau"
        );
    }

    /// A key typed alone and two that follow it together all reach the filter, in order.
    #[test]
    fn tx_10_a_batched_pair_after_a_typed_key_lands_in_the_filter() {
        assert_eq!(
            menu_filter_after(&[("/", 0), ("r", 100), ("ou", 300)], "tx-10-filter-pair"),
            "rou"
        );
    }

    /// A `y` and a return that reach an open ask at one instant are a paste, so they answer
    /// nothing and the ask stays open.
    #[test]
    fn tx_10_a_burst_on_an_open_ask_never_answers() {
        let dir = test_dir("tx-10-ask-burst");
        let log = dir.join("argv.log");
        let program = test_program(&log, "ok");
        let mut terminal = test_terminal();
        let mut app = App::new(&mut terminal, program, Options::default());
        // The case reads the card the next-waiting key opens, so the composer is left alone.
        app.state.start_on_chat = false;
        assert_eq!(
            app.handle(Msg::Resize {
                cols: 120,
                rows: 30
            }),
            None
        );
        assert_eq!(
            app.handle(Msg::Tick {
                now: 1_795_641_244_000
            }),
            None
        );
        assert!(app.settle(Duration::from_secs(10)));
        let t0 = Instant::now();
        assert_eq!(app.feed(Msg::Key(Key::Alt('n')), t0), None);
        assert_eq!(app.flush_burst(t0 + Duration::from_millis(200)), None);
        assert!(app.settle(Duration::from_secs(10)));
        assert!(
            app.state
                .overlay
                .as_ref()
                .is_some_and(|overlay| overlay.phase == crate::state::Phase::Idle),
            "the ask did not open idle"
        );
        let t1 = t0 + Duration::from_millis(500);
        assert_eq!(app.feed(Msg::Key(Key::Char('y')), t1), None);
        assert_eq!(app.feed(Msg::Key(Key::Enter), t1), None);
        assert_eq!(app.flush_burst(t1 + Duration::from_millis(200)), None);
        assert!(
            app.state
                .card
                .as_ref()
                .is_some_and(|card| !card.is_closed()),
            "the burst answered the ask"
        );
        assert!(app.settle(Duration::from_secs(10)));
        let calls = logged(&log);
        assert!(
            !calls.lines().any(|line| line.starts_with("answer")),
            "{calls}"
        );
    }

    #[test]
    fn ui_16_title_text_reads_bots_or_the_waiting_count() {
        assert_eq!(title_text(0), "bots");
        assert_eq!(title_text(1), "! 1 waiting - bots");
        for open in [0, 1, 12] {
            let text = title_text(open);
            assert!(
                text.bytes().all(|byte| byte < 0x80),
                "{text} holds a byte at or above 0x80"
            );
        }
    }
}
