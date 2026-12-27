// ───────────────────────────────────────────────────────────────────
// MODULE: Kept Runs
// ───────────────────────────────────────────────────────────────────

//! The steps of finished runs, kept per run beside the one live store.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::BTreeMap;

use crate::model::StepRecord;

use super::live::StepStore;
use super::messages::FollowEnd;
use super::State;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES AND CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The most finished runs whose steps are kept. The one furthest back in use leaves when a new
/// one comes.
pub const RUNS_KEPT: usize = 40;

/// The steps of one finished run, read once through the bots command.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct KeptRun {
    /// The store the read filled. Reuses the live store wholesale: same merging, same caps.
    pub store: StepStore,
    /// The number of the read that fills this store, so a late reply of an older read is dropped.
    pub reader_id: u64,
    /// Whether a read for this run is out.
    pub reading: bool,
    /// How the read ended, absent while one is out and before the first.
    pub outcome: Option<FollowEnd>,
}

/// The finished runs whose steps the page holds, by run id.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct KeptRuns {
    /// The stores by run id.
    pub by_run: BTreeMap<String, KeptRun>,
    /// The number the next read takes.
    pub next_reader_id: u64,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

impl KeptRuns {
    /// The store of one run, absent while none is held.
    pub fn of(&self, run_id: &str) -> Option<&StepStore> {
        self.by_run.get(run_id).map(|kept| &kept.store)
    }

    /// The kept run itself, for its outcome and fold state.
    pub fn kept(&self, run_id: &str) -> Option<&KeptRun> {
        self.by_run.get(run_id)
    }

    /// Marks a run as asked for and returns the read's own number.
    ///
    /// A run's use is its read, so the number also orders the runs by how recently each was asked
    /// for: when the bound is passed, the run whose newest read began furthest back leaves first.
    /// The read names its run, so the store knows its run before the first record arrives and no
    /// record of it can point the store at another run.
    pub fn begin(&mut self, run_id: &str) -> u64 {
        self.next_reader_id += 1;
        let id = self.next_reader_id;
        let kept = self.by_run.entry(run_id.to_string()).or_default();
        kept.reader_id = id;
        kept.reading = true;
        kept.outcome = None;
        // A second read brings every step again, so what the first one left would count twice.
        kept.store = StepStore::default();
        kept.store.run_id = Some(run_id.to_string());
        kept.store.named = true;
        while self.by_run.len() > RUNS_KEPT {
            // The run whose newest read began furthest back leaves first.
            let Some(run_id) = self
                .by_run
                .iter()
                .min_by_key(|(_, kept)| kept.reader_id)
                .map(|(run_id, _)| run_id.clone())
            else {
                break;
            };
            self.by_run.remove(&run_id);
        }
        id
    }

    /// Holds the steps the follow read to the end of a run, so the page keeps them without a second
    /// read once the follow turns to another run.
    pub fn hold(&mut self, run_id: &str, store: StepStore) {
        self.begin(run_id);
        if let Some(kept) = self.by_run.get_mut(run_id) {
            kept.reading = false;
            kept.outcome = store.outcome.clone();
            kept.store = store;
        }
    }

    /// Takes the records of the read with this number, when it is still the newest for the run.
    pub fn add(&mut self, id: u64, run_id: &str, records: Vec<StepRecord>, unread: usize) -> bool {
        let Some(kept) = self.by_run.get_mut(run_id) else {
            return false;
        };
        if kept.reader_id != id {
            return false;
        }
        for record in records {
            kept.store.add(record);
        }
        kept.store.unread += unread;
        true
    }

    /// Notes how the read with this number ended.
    pub fn finish(&mut self, id: u64, run_id: &str, end: FollowEnd) -> bool {
        let Some(kept) = self.by_run.get_mut(run_id) else {
            return false;
        };
        if kept.reader_id != id {
            return false;
        }
        kept.reading = false;
        kept.outcome = Some(end);
        true
    }
}

impl State {
    /// The steps of one run: the live store while it names the run, else a kept store.
    /// This is the one selector the drawing and the scheduler both read.
    pub fn steps_of(&self, run_id: &str) -> Option<&StepStore> {
        if self.steps.run_id.as_deref() == Some(run_id) {
            return Some(&self.steps);
        }
        self.kept.of(run_id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// One `say` record, the smallest step a read can bring back.
    fn say(seq: u64, text: &str) -> StepRecord {
        StepRecord {
            seq,
            record: "say".to_string(),
            text: Some(text.to_string()),
            ..StepRecord::default()
        }
    }

    /// A kept store fills from the one read that was asked for, and its end is noted on the run.
    #[test]
    fn a_kept_store_fills_from_one_read() {
        let mut kept = KeptRuns::default();
        let id = kept.begin("run-1");
        assert!(kept.kept("run-1").is_some_and(|run| run.reading));
        let records = vec![
            StepRecord {
                seq: 1,
                record: "run".to_string(),
                run_id: Some("run-1".to_string()),
                ..StepRecord::default()
            },
            say(2, "hello"),
        ];
        assert!(kept.add(id, "run-1", records, 1));
        let store = kept.of("run-1").expect("the read fills the run's store");
        assert_eq!(store.steps.len(), 1);
        assert_eq!(store.unread, 1);
        assert_eq!(store.run_id.as_deref(), Some("run-1"));
        assert!(kept.kept("run-1").is_some_and(|run| run.reading));
        assert!(kept.finish(id, "run-1", FollowEnd::Ended));
        let run = kept
            .kept("run-1")
            .expect("the run stays held after its read");
        assert!(!run.reading);
        assert_eq!(run.outcome, Some(FollowEnd::Ended));
    }

    /// A reply that arrives after a newer read began for the same run is not for this store, and
    /// a reply for a run that is not held is dropped with it.
    #[test]
    fn a_late_reply_of_a_superseded_read_is_dropped() {
        let mut kept = KeptRuns::default();
        let first = kept.begin("run-1");
        let second = kept.begin("run-1");
        assert_ne!(first, second);
        assert!(!kept.add(first, "run-1", vec![say(1, "late")], 0));
        assert!(!kept.finish(first, "run-1", FollowEnd::Ended));
        // The newer read is still out and its store still empty.
        let run = kept.kept("run-1").expect("the run is held");
        assert!(run.reading);
        assert_eq!(run.store.steps.len(), 0);
        assert!(kept.add(second, "run-1", vec![say(1, "on time")], 0));
        assert!(kept.finish(second, "run-1", FollowEnd::Ended));
        assert_eq!(kept.of("run-1").expect("the store filled").steps.len(), 1);
        // A run that was never asked for takes no reply either.
        assert!(!kept.add(second, "run-2", vec![say(1, "stranger")], 0));
        assert!(!kept.finish(second, "run-2", FollowEnd::Ended));
    }

    /// The live store answers for the run it names, even when a kept store holds the same run,
    /// and a kept store answers for every other run it holds.
    #[test]
    fn steps_of_prefers_the_live_store() {
        let mut state = State::default();
        let id = state.kept.begin("run-1");
        state.kept.add(id, "run-1", vec![say(1, "kept")], 0);
        state.kept.finish(id, "run-1", FollowEnd::Ended);
        // The live store names another run, so the kept store answers for run-1.
        state.steps.run_id = Some("run-2".to_string());
        state.steps.add(say(1, "live"));
        state.steps.add(say(2, "live again"));
        assert_eq!(
            state
                .steps_of("run-1")
                .expect("the kept store answers")
                .steps
                .len(),
            1
        );
        // The live store answers for the run it names, with its own steps.
        state.steps.run_id = Some("run-1".to_string());
        let live = state.steps_of("run-1").expect("the live store answers");
        assert!(std::ptr::eq(live, &state.steps));
        assert_eq!(live.steps.len(), 2);
        // A run neither store names has no steps.
        assert!(state.steps_of("run-3").is_none());
    }

    /// A read that ended with no steps kept stays remembered on the run, so the page can say the
    /// work was not kept instead of asking again every pass.
    #[test]
    fn a_read_that_named_no_steps_kept_is_remembered() {
        let mut kept = KeptRuns::default();
        let id = kept.begin("run-1");
        assert!(kept.finish(id, "run-1", FollowEnd::NothingKept));
        let run = kept.kept("run-1").expect("the run stays held");
        assert!(!run.reading);
        assert_eq!(run.outcome, Some(FollowEnd::NothingKept));
        assert!(kept.of("run-1").is_some());
        // A new read for the run clears the remembered end while it is out.
        let second = kept.begin("run-1");
        assert_ne!(id, second);
        let run = kept.kept("run-1").expect("the run is held");
        assert!(run.reading);
        assert_eq!(run.outcome, None);
    }

    /// A run read again after a read that broke off holds each step once.
    #[test]
    fn a_second_read_starts_from_an_empty_store() {
        let mut kept = KeptRuns::default();
        let first = kept.begin("run-1");
        assert!(kept.add(first, "run-1", vec![say(1, "one")], 2));
        assert!(kept.finish(first, "run-1", FollowEnd::NoEnd));
        let second = kept.begin("run-1");
        assert!(kept.add(second, "run-1", vec![say(1, "one"), say(2, "two")], 0));
        let store = kept.of("run-1").expect("the run is held");
        assert_eq!(store.steps.len(), 2);
        assert_eq!(store.unread, 0);
        assert_eq!(store.run_id.as_deref(), Some("run-1"));
    }

    /// The bound holds: a new run pushes out the one whose newest read began furthest back, a run
    /// asked for again counts as newly used, and a reply of the run that left is dropped.
    #[test]
    fn forty_runs_are_kept_and_the_one_furthest_back_in_use_leaves_first() {
        let mut kept = KeptRuns::default();
        let mut ids = Vec::new();
        for n in 0..RUNS_KEPT {
            ids.push(kept.begin(&format!("run-{n}")));
        }
        assert_eq!(kept.by_run.len(), RUNS_KEPT);
        // One more run passes the bound, and the first read began furthest back.
        kept.begin("run-new");
        assert_eq!(kept.by_run.len(), RUNS_KEPT);
        assert!(kept.kept("run-0").is_none());
        assert!(kept.kept("run-1").is_some());
        assert!(kept.kept("run-new").is_some());
        // The reply of the run that left finds no store and is dropped.
        assert!(!kept.add(ids[0], "run-0", vec![say(1, "late")], 0));
        assert!(!kept.finish(ids[0], "run-0", FollowEnd::Ended));
        // A run asked for again is the newest in use, so the next new run pushes out the one
        // whose read began furthest back among the rest.
        kept.begin("run-1");
        kept.begin("run-newer");
        assert_eq!(kept.by_run.len(), RUNS_KEPT);
        assert!(kept.kept("run-2").is_none());
        assert!(kept.kept("run-1").is_some());
        assert!(kept.kept("run-3").is_some());
        assert!(kept.kept("run-newer").is_some());
    }
}
