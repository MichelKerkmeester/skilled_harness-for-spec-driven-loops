// ───────────────────────────────────────────────────────────────────
// MODULE: Terminal Guard
// ───────────────────────────────────────────────────────────────────

//! The terminal guard and the signal handling.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::io::IsTerminal as _;
use std::io::Write as _;
use std::sync::atomic::{AtomicBool, AtomicI32, Ordering};
use std::sync::{Arc, Mutex, Once, OnceLock};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The live guard's modes and its restored flag, so the panic hook can reach them.
// One static holds both halves, so the panic hook reads them under a single lock.
#[allow(clippy::type_complexity)]
static ACTIVE: Mutex<Option<(Arc<dyn Modes>, Arc<AtomicBool>)>> = Mutex::new(None);

/// Guards the one-time panic hook install.
static HOOK: Once = Once::new();

/// Whether stdout is a terminal, filled on the first frame that brackets a draw.
static STDOUT_TERMINAL: OnceLock<bool> = OnceLock::new();

/// Whether the screen captures the mouse, so every leave turns capture off and a return from a
/// suspend turns it on again.
static MOUSE: AtomicBool = AtomicBool::new(false);
/// Whether the installed guard turned focus reports on, so every leave turns them off and a return
/// turns them on again. A report reaching a shell or an editor after the screen left would type
/// `ESC [ I` into it, so the flag is undone on the same paths as mouse capture.
static FOCUS: AtomicBool = AtomicBool::new(false);
/// Whether a frame's bracket is open, so a leave that interrupts a draw closes it first and a clean
/// leave writes no stray close.
static SYNC_OPEN: AtomicBool = AtomicBool::new(false);
/// The termination signal the handler recorded, or 0 when none is pending.
static SIGNAL: AtomicI32 = AtomicI32::new(0);

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// One terminal mode the guard turns on and off.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Mode {
    /// Raw input, so a key arrives without a line ending.
    Raw,
    /// The alternate screen, so the shell's scrollback survives.
    AlternateScreen,
    /// Bracketed paste, so a paste arrives as one event.
    BracketedPaste,
    /// Disambiguated keys, so a terminal that supports them reports Shift+Enter apart from Enter.
    /// A terminal that does not ignores both the push and the pop.
    KeyboardEnhancement,
    /// The hidden cursor.
    CursorHidden,
    /// The terminal's own title, saved on entry and restored on exit.
    Title,
    /// Mouse capture, so the wheel and a click arrive as events. On unless the start or the
    /// settings turn it off.
    MouseCapture,
    /// Synchronized output, opened before a frame is drawn and closed after it, so the terminal
    /// shows the frame whole rather than half painted.
    SyncUpdate,
    /// Focus reports, mode 1004, so the terminal says when its window or pane gains or loses
    /// focus. A terminal that does not support them ignores both sequences and never reports.
    FocusChange,
}

/// The terminal mode calls the guard makes.
pub trait Modes: Send + Sync {
    /// Turns one mode on or off.
    fn set(&self, mode: Mode, on: bool) -> std::io::Result<()>;
}

/// The production mode calls, made through crossterm.
pub struct CrosstermModes;

/// Restores every mode it turned on, once, however the loop leaves.
pub struct Guard {
    modes: Arc<dyn Modes>,
    restored: Arc<AtomicBool>,
}

/// Opens and closes the synchronized-output bracket around one frame. It holds its own handle on
/// the modes, so a draw never holds the guard's lock and the panic hook can always take it.
#[derive(Clone)]
pub struct Bracket {
    modes: Arc<dyn Modes>,
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Whether stdout is a terminal, asked of the operating system once because stdout does not change
/// what it is while the screen runs, so one answer serves every frame instead of a check per frame.
fn stdout_is_terminal() -> bool {
    *STDOUT_TERMINAL.get_or_init(|| std::io::stdout().is_terminal())
}

/// Writes one end of a frame's synchronized-output bracket to `out`. Nothing is written to a stream
/// that is not a terminal, because a pipe or a file would keep the bracket bytes as text.
///
/// The open is queued, so it rides in the frame's own flush rather than paying a flush of its own.
/// The close is executed, so it flushes and the terminal shows the frame the open held.
fn write_sync_bracket(
    out: &mut impl std::io::Write,
    on: bool,
    terminal: bool,
) -> std::io::Result<()> {
    // A pipe or a file would keep the bracket bytes as text.
    if !terminal {
        return Ok(());
    }
    if on {
        crossterm::queue!(out, crossterm::terminal::BeginSynchronizedUpdate)
    } else {
        crossterm::execute!(out, crossterm::terminal::EndSynchronizedUpdate)
    }
}

/// Takes the alternate screen and clears it. Mosh has no alternate screen and ignores the switch, so
/// without the clear the text of the shell stays behind every cell the first frame leaves blank.
fn take_screen(out: &mut impl std::io::Write) -> std::io::Result<()> {
    crossterm::execute!(
        out,
        crossterm::terminal::EnterAlternateScreen,
        crossterm::terminal::Clear(crossterm::terminal::ClearType::All)
    )
}

impl Modes for CrosstermModes {
    fn set(&self, mode: Mode, on: bool) -> std::io::Result<()> {
        match (mode, on) {
            // crossterm sets raw mode on descriptor 0, which is the interposer's pseudo-terminal
            // once it is in, so the real terminal behind it is set too.
            (Mode::Raw, true) => {
                crossterm::terminal::enable_raw_mode()?;
                crate::input::set_real_raw(true)
            }
            (Mode::Raw, false) => {
                let slave = crossterm::terminal::disable_raw_mode();
                let real = crate::input::set_real_raw(false);
                slave.and(real)
            }
            (Mode::AlternateScreen, true) => take_screen(&mut std::io::stdout()),
            (Mode::AlternateScreen, false) => {
                crossterm::execute!(std::io::stdout(), crossterm::terminal::LeaveAlternateScreen)
            }
            (Mode::BracketedPaste, true) => {
                crossterm::execute!(std::io::stdout(), crossterm::event::EnableBracketedPaste)
            }
            (Mode::BracketedPaste, false) => {
                crossterm::execute!(std::io::stdout(), crossterm::event::DisableBracketedPaste)
            }
            (Mode::KeyboardEnhancement, true) => crossterm::execute!(
                std::io::stdout(),
                crossterm::event::PushKeyboardEnhancementFlags(
                    crossterm::event::KeyboardEnhancementFlags::DISAMBIGUATE_ESCAPE_CODES
                )
            ),
            (Mode::KeyboardEnhancement, false) => crossterm::execute!(
                std::io::stdout(),
                crossterm::event::PopKeyboardEnhancementFlags
            ),
            (Mode::CursorHidden, true) => {
                crossterm::execute!(std::io::stdout(), crossterm::cursor::Hide)
            }
            (Mode::CursorHidden, false) => {
                crossterm::execute!(std::io::stdout(), crossterm::cursor::Show)
            }
            // The terminal keeps the title stack itself, so the two sequences are written raw.
            (Mode::Title, true) => {
                let mut out = std::io::stdout();
                out.write_all(b"\x1b[22;0t")?;
                out.flush()
            }
            (Mode::Title, false) => {
                let mut out = std::io::stdout();
                out.write_all(b"\x1b[23;0t")?;
                out.flush()
            }
            (Mode::MouseCapture, true) => {
                crossterm::execute!(std::io::stdout(), crossterm::event::EnableMouseCapture)
            }
            (Mode::MouseCapture, false) => {
                crossterm::execute!(std::io::stdout(), crossterm::event::DisableMouseCapture)
            }
            (Mode::FocusChange, true) => {
                crossterm::execute!(std::io::stdout(), crossterm::event::EnableFocusChange)
            }
            (Mode::FocusChange, false) => {
                crossterm::execute!(std::io::stdout(), crossterm::event::DisableFocusChange)
            }
            (Mode::SyncUpdate, true) => {
                write_sync_bracket(&mut std::io::stdout(), on, stdout_is_terminal())
            }
            (Mode::SyncUpdate, false) => {
                write_sync_bracket(&mut std::io::stdout(), on, stdout_is_terminal())
            }
        }
    }
}

/// Turns every mode off in the order that leaves the terminal usable, and ignores each error so
/// one failure cannot skip the rest.
fn leave_all(modes: &dyn Modes) {
    // A frame cut off mid-draw ends its bracket before any other mode, so the terminal shows what it
    // holds.
    if SYNC_OPEN.swap(false, Ordering::SeqCst) {
        let _ = modes.set(Mode::SyncUpdate, false);
    }
    // Focus reports go on after capture, so they go off before it, and only when they were on.
    if FOCUS.load(Ordering::SeqCst) {
        let _ = modes.set(Mode::FocusChange, false);
    }
    // Capture is on after the rest, so it goes off before them, and only when it was turned on.
    if MOUSE.load(Ordering::SeqCst) {
        let _ = modes.set(Mode::MouseCapture, false);
    }
    for mode in [
        Mode::Title,
        Mode::CursorHidden,
        Mode::KeyboardEnhancement,
        Mode::BracketedPaste,
        Mode::AlternateScreen,
        Mode::Raw,
    ] {
        let _ = modes.set(mode, false);
    }
}

/// Restores from the panic hook. `try_lock` rather than `lock` keeps a panic that interrupts a
/// restore from deadlocking on the lock that restore already holds. It reports whether the screen
/// held the terminal: `false` while the lock is held, because a stop or an editor has it then.
fn restore_active() -> bool {
    let active = match ACTIVE.try_lock() {
        Ok(active) => active,
        Err(std::sync::TryLockError::Poisoned(poisoned)) => poisoned.into_inner(),
        Err(std::sync::TryLockError::WouldBlock) => return false,
    };
    if let Some((modes, restored)) = active.as_ref() {
        if !restored.swap(true, Ordering::SeqCst) {
            leave_all(modes.as_ref());
        }
    }
    true
}

/// The panic hook's restore: the modes go off, then the real terminal goes back on descriptor 0
/// before the previous hook prints on it. While a stop or an editor has the terminal, both are
/// left alone: crossterm's reader is registered on the pseudo-terminal, and swapping descriptor 0
/// under it would leave the screen with no keys once the terminal comes back. The interposer then
/// comes out when the screen's own handle drops.
fn panic_restore() {
    if restore_active() {
        crate::input::uninstall();
    }
}

impl Guard {
    /// Turns the modes on and returns the guard that turns them off.
    ///
    /// # Errors
    ///
    /// Returns an error when a mode cannot be turned on or the signal handler cannot be installed.
    pub fn install(modes: Arc<dyn Modes>) -> std::io::Result<Guard> {
        Guard::install_with(modes, false)
    }

    /// Turns the modes on, and mouse capture too when `mouse` is set, and returns the guard that
    /// turns them all off.
    ///
    /// # Errors
    ///
    /// Returns an error when a mode cannot be turned on or the signal handler cannot be installed.
    pub fn install_with(modes: Arc<dyn Modes>, mouse: bool) -> std::io::Result<Guard> {
        Guard::install_reporting(modes, mouse, false)
    }

    /// Turns the modes on as `install_with` does, and focus reports after mouse capture when
    /// `focus` is set, and returns the guard that turns them all off.
    ///
    /// # Errors
    ///
    /// Returns an error when a mode cannot be turned on or the signal handler cannot be installed.
    pub fn install_reporting(
        modes: Arc<dyn Modes>,
        mouse: bool,
        focus: bool,
    ) -> std::io::Result<Guard> {
        MOUSE.store(false, Ordering::SeqCst);
        FOCUS.store(false, Ordering::SeqCst);
        SYNC_OPEN.store(false, Ordering::SeqCst);
        for mode in [
            Mode::Raw,
            Mode::AlternateScreen,
            Mode::BracketedPaste,
            Mode::KeyboardEnhancement,
            Mode::CursorHidden,
            Mode::Title,
        ] {
            if let Err(error) = modes.set(mode, true) {
                leave_all(modes.as_ref());
                return Err(error);
            }
        }
        if mouse {
            MOUSE.store(true, Ordering::SeqCst);
            if let Err(error) = modes.set(Mode::MouseCapture, true) {
                leave_all(modes.as_ref());
                MOUSE.store(false, Ordering::SeqCst);
                return Err(error);
            }
        }
        if focus {
            FOCUS.store(true, Ordering::SeqCst);
            if let Err(error) = modes.set(Mode::FocusChange, true) {
                leave_all(modes.as_ref());
                MOUSE.store(false, Ordering::SeqCst);
                FOCUS.store(false, Ordering::SeqCst);
                return Err(error);
            }
        }

        if let Err(error) = install_signal_handler() {
            leave_all(modes.as_ref());
            return Err(error);
        }

        let restored = Arc::new(AtomicBool::new(false));
        {
            let mut active = match ACTIVE.lock() {
                Ok(active) => active,
                Err(poisoned) => poisoned.into_inner(),
            };
            *active = Some((Arc::clone(&modes), Arc::clone(&restored)));
        }

        HOOK.call_once(|| {
            let previous = std::panic::take_hook();
            std::panic::set_hook(Box::new(move |info| {
                panic_restore();
                // The previous hook runs after the restore, so the backtrace prints on a usable
                // terminal.
                previous(info);
            }));
        });

        Ok(Guard { modes, restored })
    }

    /// Returns the handle that brackets one frame's draw through the guard's modes.
    pub fn bracket(&self) -> Bracket {
        Bracket::new(Arc::clone(&self.modes))
    }

    /// Turns the modes off, at most once.
    pub fn restore(&self) {
        if !self.restored.swap(true, Ordering::SeqCst) {
            leave_all(self.modes.as_ref());
            MOUSE.store(false, Ordering::SeqCst);
            FOCUS.store(false, Ordering::SeqCst);
        }

        let mut active = match ACTIVE.lock() {
            Ok(active) => active,
            Err(poisoned) => poisoned.into_inner(),
        };
        let mine = match active.as_ref() {
            Some((_, flag)) => Arc::ptr_eq(flag, &self.restored),
            None => false,
        };
        if mine {
            *active = None;
        }
    }
}

impl Drop for Guard {
    fn drop(&mut self) {
        self.restore();
    }
}

impl Bracket {
    /// Holds the modes one frame's bracket is written through.
    pub fn new(modes: Arc<dyn Modes>) -> Bracket {
        Bracket { modes }
    }

    /// Turns mouse capture on or off while the screen runs, so every later leave and return
    /// follows the newest choice. The flag is raised before capture goes on and lowered after it
    /// goes off, so a leave that lands in between still releases it.
    pub fn set_mouse(&self, on: bool) {
        if on {
            MOUSE.store(true, Ordering::SeqCst);
            if self.modes.set(Mode::MouseCapture, true).is_ok() {
                return;
            }
        }
        let _ = self.modes.set(Mode::MouseCapture, false);
        MOUSE.store(false, Ordering::SeqCst);
    }

    /// Opens the bracket, so the terminal holds the frame's bytes until the close arrives.
    pub fn begin(&self) {
        SYNC_OPEN.store(true, Ordering::SeqCst);
        let _ = self.modes.set(Mode::SyncUpdate, true);
    }

    /// Closes the bracket, when one is open, so the terminal shows the frame it holds.
    pub fn end(&self) {
        if SYNC_OPEN.swap(false, Ordering::SeqCst) {
            let _ = self.modes.set(Mode::SyncUpdate, false);
        }
    }
}

/// Stops the whole process group so the shell that started the screen takes the terminal back,
/// and turns the modes on again on return. Reports whether it stopped anything.
///
/// The signal goes to the group rather than to this process, so a parent that started the screen,
/// such as the node launcher, stops with it and the shell gets the terminal back. The write
/// children lead their own groups, so they keep running. A screen whose group leads its own
/// session has no shell holding job control over it and the kernel would drop the stop, so such
/// a screen stops nothing and leaves every mode on. A screen that installed no guard holds no
/// mode to turn off, so it stops nothing either and a test without a terminal stays up.
pub fn suspend() -> bool {
    let active = match ACTIVE.lock() {
        Ok(active) => active,
        Err(poisoned) => poisoned.into_inner(),
    };
    let Some((modes, _)) = active.as_ref() else {
        return false;
    };
    // SAFETY: both calls take no pointer and read this process's own session and group ids only.
    let orphaned = unsafe { libc::getsid(0) == libc::getpgrp() };
    if orphaned {
        return false;
    }
    // The interposer's copy thread stops reading first, so no byte typed at the shell is taken.
    let paused = crate::input::pause();
    leave_all(modes.as_ref());
    // SAFETY: a group id of 0 names this process's own group, which installs no handler for a
    // stop signal, so the default action stops every member until the shell continues it.
    unsafe {
        libc::kill(0, libc::SIGTSTP);
    }
    enter_all(modes.as_ref());
    drop(paused);
    true
}

/// Runs `f` with the terminal handed back to the shell's own modes, as a stop does, and turns
/// every mode on again after it, so a program `f` starts on the terminal, such as an editor,
/// inherits no mode of the screen. Without an installed guard `f` simply runs.
pub fn run_outside<T>(f: impl FnOnce() -> T) -> T {
    let active = match ACTIVE.lock() {
        Ok(active) => active,
        Err(poisoned) => poisoned.into_inner(),
    };
    let Some((modes, _)) = active.as_ref() else {
        drop(active);
        return f();
    };
    // The interposer's copy thread stops reading first, so every byte typed reaches the program.
    let paused = crate::input::pause();
    leave_all(modes.as_ref());
    let out = f();
    enter_all(modes.as_ref());
    drop(paused);
    out
}

/// Turns every mode on again after a stop, capture, then focus reports last, each only when the
/// guard turned it on.
///
/// The shell may have changed the modes while the screen was stopped, so every mode is set again
/// in the order the guard installs them, and one failure cannot skip the rest.
fn enter_all(modes: &dyn Modes) {
    for mode in [
        Mode::Raw,
        Mode::AlternateScreen,
        Mode::BracketedPaste,
        Mode::KeyboardEnhancement,
        Mode::CursorHidden,
        Mode::Title,
    ] {
        let _ = modes.set(mode, true);
    }
    if MOUSE.load(Ordering::SeqCst) {
        let _ = modes.set(Mode::MouseCapture, true);
    }
    if FOCUS.load(Ordering::SeqCst) {
        let _ = modes.set(Mode::FocusChange, true);
    }
}

/// Records the signal number and returns. It writes nothing to the terminal, because a handler
/// that wrote while the UI thread holds the output lock could deadlock.
extern "C" fn on_signal(signal: libc::c_int) {
    SIGNAL.store(signal, Ordering::SeqCst);
}

/// Installs the handler that records a termination signal.
///
/// # Errors
///
/// Returns an error when the operating system refuses to install the handler for a signal.
pub fn install_signal_handler() -> std::io::Result<()> {
    for signal in [libc::SIGTERM, libc::SIGHUP, libc::SIGINT] {
        // SAFETY: `sigaction` is a plain C struct of integers and a handler pointer, so an
        // all-zero value is a valid starting point and every field is set before the call.
        let mut action: libc::sigaction = unsafe { std::mem::zeroed() };
        action.sa_sigaction = on_signal as usize;
        // SAFETY: `sa_mask` is a live `sigset_t` inside `action`, and `sigemptyset` writes only
        // into the pointer it is given.
        unsafe {
            libc::sigemptyset(&mut action.sa_mask);
        }
        action.sa_flags = 0;
        // SAFETY: `action` outlives the call and names a handler with the C calling convention,
        // and the null old-action pointer tells `sigaction` to write nothing back.
        let result = unsafe { libc::sigaction(signal, &action, std::ptr::null_mut()) };
        if result != 0 {
            return Err(std::io::Error::last_os_error());
        }
    }
    Ok(())
}

/// Takes the pending termination signal, when one arrived.
pub fn take_signal() -> Option<i32> {
    // Reading clears the flag, so one signal turns into one message.
    match SIGNAL.swap(0, Ordering::SeqCst) {
        0 => None,
        signal => Some(signal),
    }
}

/// Forgets an interrupt that arrived while another program held the terminal.
///
/// With raw mode off the terminal turns a typed `Ctrl+C` into an interrupt for the whole
/// foreground group, so the one meant for an editor reaches the screen too. A hang-up or a
/// terminate stays pending.
pub fn drop_interrupt() {
    let _ = SIGNAL.compare_exchange(libc::SIGINT, 0, Ordering::SeqCst, Ordering::SeqCst);
}

/// Whether the screen's keys arrive from a terminal rather than a pipe or a file.
pub fn input_is_terminal() -> bool {
    // SAFETY: `isatty` reads the flags of descriptor 0 and touches no memory.
    unsafe { libc::isatty(0) == 1 }
}

/// Whether the terminal the screen's keys arrive from has hung up.
///
/// macOS reports the hang-up only when `POLLHUP` is one of the asked-for events, so it is named in
/// `events` rather than left to `revents`. The read loop of the terminal library never ends on a
/// hang-up, so the screen has to notice it from its own watch instead of waiting for that read to
/// return.
pub fn hung_up() -> bool {
    // Behind the interposer descriptor 0 is a pseudo-terminal that never hangs up, so the real
    // terminal is asked, and the copy thread's record of its end counts too.
    if crate::input::real_closed() {
        return true;
    }
    let mut polled = libc::pollfd {
        fd: crate::input::real_fd().unwrap_or(0),
        events: libc::POLLHUP,
        revents: 0,
    };
    // SAFETY: `polled` is one live `pollfd` and the call reads and writes only it. A timeout of 0
    // asks what is ready now and returns at once.
    let ready = unsafe { libc::poll(&mut polled, 1, 0) };
    ready > 0 && polled.revents & (libc::POLLHUP | libc::POLLERR | libc::POLLNVAL) != 0
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

/// The panic hook, `ACTIVE` and the signal flag are process-wide, so every test that touches
/// them or runs the main loop takes this lock and runs alone.
#[cfg(test)]
pub(crate) static TEST_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());

#[cfg(test)]
mod tests {
    use super::*;
    use crate::state::Msg;

    struct RecordingModes {
        log: Mutex<Vec<(Mode, bool)>>,
        fail_on: Option<Mode>,
    }

    impl RecordingModes {
        fn new(fail_on: Option<Mode>) -> Self {
            Self {
                log: Mutex::new(Vec::new()),
                fail_on,
            }
        }

        fn entries(&self) -> Vec<(Mode, bool)> {
            self.log
                .lock()
                .unwrap_or_else(|error| error.into_inner())
                .clone()
        }

        fn offs(&self) -> Vec<(Mode, bool)> {
            self.entries().into_iter().filter(|(_, on)| !on).collect()
        }
    }

    impl Modes for RecordingModes {
        fn set(&self, mode: Mode, on: bool) -> std::io::Result<()> {
            self.log
                .lock()
                .unwrap_or_else(|error| error.into_inner())
                .push((mode, on));
            if on && self.fail_on == Some(mode) {
                return Err(std::io::Error::other("recording modes refused"));
            }
            Ok(())
        }
    }

    fn serial() -> std::sync::MutexGuard<'static, ()> {
        TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner())
    }

    fn clear_active() {
        let mut active = ACTIVE.lock().unwrap_or_else(|error| error.into_inner());
        *active = None;
    }

    fn six_offs() -> Vec<(Mode, bool)> {
        vec![
            (Mode::Title, false),
            (Mode::CursorHidden, false),
            (Mode::KeyboardEnhancement, false),
            (Mode::BracketedPaste, false),
            (Mode::AlternateScreen, false),
            (Mode::Raw, false),
        ]
    }

    #[test]
    fn restore_runs_on_exit() {
        let _serial = serial();
        clear_active();
        let modes = Arc::new(RecordingModes::new(None));
        let dyn_modes: Arc<dyn Modes> = modes.clone();
        let guard = Guard::install(dyn_modes).unwrap();
        drop(guard);
        assert_eq!(
            modes.entries(),
            vec![
                (Mode::Raw, true),
                (Mode::AlternateScreen, true),
                (Mode::BracketedPaste, true),
                (Mode::KeyboardEnhancement, true),
                (Mode::CursorHidden, true),
                (Mode::Title, true),
                (Mode::Title, false),
                (Mode::CursorHidden, false),
                (Mode::KeyboardEnhancement, false),
                (Mode::BracketedPaste, false),
                (Mode::AlternateScreen, false),
                (Mode::Raw, false),
            ]
        );
    }

    /// A frame's bracket goes through the modes like any other, and a leave that interrupts a draw
    /// closes it before the rest, while a return to the screen never reopens it.
    #[test]
    fn dl_03_the_bracket_goes_through_modes_and_leave_all_ends_it() {
        let _serial = serial();
        clear_active();
        let modes = Arc::new(RecordingModes::new(None));
        let dyn_modes: Arc<dyn Modes> = modes.clone();
        let guard = Guard::install(dyn_modes).unwrap();
        let bracket = guard.bracket();
        bracket.begin();
        bracket.end();
        bracket.begin();
        drop(guard);
        let mut expected = vec![
            (Mode::SyncUpdate, true),
            (Mode::SyncUpdate, false),
            (Mode::SyncUpdate, true),
            (Mode::SyncUpdate, false),
        ];
        expected.extend(six_offs());
        let entries = modes.entries();
        assert_eq!(entries[6..].to_vec(), expected, "{entries:?}");

        clear_active();
        let later = Arc::new(RecordingModes::new(None));
        let dyn_later: Arc<dyn Modes> = later.clone();
        let guard = Guard::install(dyn_later).unwrap();
        let bracket = guard.bracket();
        bracket.begin();
        bracket.end();
        run_outside(|| ());
        drop(guard);
        let entries = later.entries();
        let closed = entries
            .iter()
            .position(|entry| *entry == (Mode::SyncUpdate, false))
            .expect("the bracket end writes a close");
        assert!(
            !entries[closed + 1..].contains(&(Mode::SyncUpdate, true)),
            "{entries:?}"
        );
        assert_eq!(
            entries
                .iter()
                .filter(|entry| entry.0 == Mode::SyncUpdate)
                .count(),
            2,
            "{entries:?}"
        );
    }

    /// The stream one bracket write lands in: the bytes it took and how often it was flushed.
    #[derive(Default)]
    struct BracketRecorder {
        bytes: Vec<u8>,
        flushes: usize,
    }

    impl std::io::Write for BracketRecorder {
        fn write(&mut self, buffer: &[u8]) -> std::io::Result<usize> {
            self.bytes.extend_from_slice(buffer);
            Ok(buffer.len())
        }

        fn flush(&mut self) -> std::io::Result<()> {
            self.flushes += 1;
            Ok(())
        }
    }

    /// A terminal that ignores the alternate screen, as Mosh does, still starts on an empty page.
    #[test]
    fn taking_the_screen_clears_it() {
        let mut taken = BracketRecorder::default();
        take_screen(&mut taken).unwrap();
        assert_eq!(taken.bytes, b"\x1b[?1049h\x1b[2J");
    }

    /// Opening a frame's bracket writes its bytes without flushing, so the open rides in the frame's
    /// own flush and a frame pays no flush of its own for it. Closing executes, so the frame the
    /// terminal held becomes visible, and a stream that is not a terminal takes no bracket at all.
    #[test]
    fn dl_03_the_open_rides_in_the_frames_flush() {
        let mut open = BracketRecorder::default();
        write_sync_bracket(&mut open, true, true).unwrap();
        assert_eq!(open.bytes, b"\x1b[?2026h");
        assert_eq!(open.flushes, 0, "the open flushed on its own");

        let mut close = BracketRecorder::default();
        write_sync_bracket(&mut close, false, true).unwrap();
        assert_eq!(close.bytes, b"\x1b[?2026l");
        assert!(close.flushes >= 1, "the close never flushed");

        let mut piped_open = BracketRecorder::default();
        write_sync_bracket(&mut piped_open, true, false).unwrap();
        let mut piped_close = BracketRecorder::default();
        write_sync_bracket(&mut piped_close, false, false).unwrap();
        assert!(piped_open.bytes.is_empty(), "{:?}", piped_open.bytes);
        assert!(piped_close.bytes.is_empty(), "{:?}", piped_close.bytes);
    }

    /// A panic inside a draw goes through the hook, which ends the frame's bracket before it turns
    /// any other mode off.
    #[test]
    fn dl_03_a_panic_inside_the_draw_ends_the_bracket_first() {
        let _serial = serial();
        clear_active();
        let modes = Arc::new(RecordingModes::new(None));
        let dyn_modes: Arc<dyn Modes> = modes.clone();
        let guard = Guard::install(dyn_modes).unwrap();
        let bracket = guard.bracket();
        bracket.begin();
        let _ = std::panic::catch_unwind(|| panic!("a draw that panics"));
        let mut expected = vec![(Mode::SyncUpdate, false)];
        expected.extend(six_offs());
        assert_eq!(modes.offs(), expected);
        drop(guard);
    }

    /// Without the flag the guard never turns capture on or off, so native selection stays.
    #[test]
    fn tx_26_the_guard_never_captures_the_mouse_without_the_flag() {
        let _serial = serial();
        clear_active();
        let modes = Arc::new(RecordingModes::new(None));
        let dyn_modes: Arc<dyn Modes> = modes.clone();
        drop(Guard::install_with(dyn_modes, false).unwrap());
        assert!(
            !modes
                .entries()
                .iter()
                .any(|(mode, _)| *mode == Mode::MouseCapture),
            "{:?}",
            modes.entries()
        );
    }

    /// With the flag the guard turns capture on last and off first, once each.
    #[test]
    fn tx_26_the_guard_captures_the_mouse_under_the_flag_and_releases_it() {
        let _serial = serial();
        clear_active();
        let modes = Arc::new(RecordingModes::new(None));
        let dyn_modes: Arc<dyn Modes> = modes.clone();
        let guard = Guard::install_with(dyn_modes, true).unwrap();
        guard.restore();
        drop(guard);
        let entries = modes.entries();
        assert_eq!(entries[6], (Mode::MouseCapture, true), "{entries:?}");
        assert_eq!(entries[7], (Mode::MouseCapture, false), "{entries:?}");
        assert_eq!(entries[8..].to_vec(), six_offs(), "{entries:?}");
        assert_eq!(entries.len(), 14, "{entries:?}");
        // A guard installed after it without the flag starts with capture off.
        clear_active();
        let later = Arc::new(RecordingModes::new(None));
        let dyn_later: Arc<dyn Modes> = later.clone();
        drop(Guard::install_with(dyn_later, false).unwrap());
        assert!(!later
            .entries()
            .iter()
            .any(|(mode, _)| *mode == Mode::MouseCapture));
    }

    /// Capture turned on or off while the screen runs is the choice every later leave undoes.
    #[test]
    fn the_guard_leaves_capture_as_the_screen_last_set_it() {
        let _serial = serial();
        for (at_start, set, releases) in [(false, true, true), (true, false, false)] {
            clear_active();
            let modes = Arc::new(RecordingModes::new(None));
            let dyn_modes: Arc<dyn Modes> = modes.clone();
            let guard = Guard::install_with(dyn_modes, at_start).unwrap();
            guard.bracket().set_mouse(set);
            let before = modes.entries().len();
            guard.restore();
            let released = modes.entries()[before..].contains(&(Mode::MouseCapture, false));
            assert_eq!(released, releases, "start {at_start}, set {set}");
        }
    }

    /// After a stop the modes come back as the guard set them: capture last under the flag, and
    /// never without it.
    #[test]
    fn tx_26_a_return_from_a_stop_captures_the_mouse_again_only_under_the_flag() {
        let _serial = serial();
        for mouse in [true, false] {
            clear_active();
            let modes = Arc::new(RecordingModes::new(None));
            let dyn_modes: Arc<dyn Modes> = modes.clone();
            let guard = Guard::install_with(dyn_modes, mouse).unwrap();
            let installed = modes.entries();
            leave_all(modes.as_ref());
            let left = modes.entries().len();
            enter_all(modes.as_ref());
            let back = modes.entries()[left..].to_vec();
            assert_eq!(back, installed, "mouse {mouse}");
            drop(guard);
        }
    }

    /// With focus reports the guard turns them on after capture, last of all, off before capture
    /// on a quit, around the editor, across a stop and on a panic, and on again once
    /// the screen has the terminal back. A refused report undoes every mode, and a guard installed
    /// without them never names the mode.
    #[test]
    fn focus_reports_are_off_on_every_way_out_and_back_on_after() {
        let _serial = serial();
        let focus = |entries: &[(Mode, bool)]| -> Vec<bool> {
            entries
                .iter()
                .filter(|(mode, _)| *mode == Mode::FocusChange)
                .map(|(_, on)| *on)
                .collect()
        };
        clear_active();
        let modes = Arc::new(RecordingModes::new(None));
        let dyn_modes: Arc<dyn Modes> = modes.clone();
        let guard = Guard::install_reporting(dyn_modes, true, true).unwrap();
        let entries = modes.entries();
        assert_eq!(
            entries[6..].to_vec(),
            vec![(Mode::MouseCapture, true), (Mode::FocusChange, true)],
            "{entries:?}"
        );
        run_outside(|| ());
        assert_eq!(focus(&modes.entries()), vec![true, false, true]);
        let left = modes.entries().len();
        leave_all(modes.as_ref());
        let mut expected = vec![(Mode::FocusChange, false), (Mode::MouseCapture, false)];
        expected.extend(six_offs());
        assert_eq!(modes.entries()[left..].to_vec(), expected);
        enter_all(modes.as_ref());
        assert_eq!(
            focus(&modes.entries()),
            vec![true, false, true, false, true]
        );
        let result = std::panic::catch_unwind(|| panic!("guard test panic"));
        assert!(result.is_err());
        assert_eq!(focus(&modes.entries()).last(), Some(&false));
        drop(guard);
        assert_eq!(
            focus(&modes.entries()),
            vec![true, false, true, false, true, false]
        );

        clear_active();
        let quit = Arc::new(RecordingModes::new(None));
        let dyn_quit: Arc<dyn Modes> = quit.clone();
        drop(Guard::install_reporting(dyn_quit, false, true).unwrap());
        assert_eq!(focus(&quit.entries()), vec![true, false]);

        clear_active();
        let refused = Arc::new(RecordingModes::new(Some(Mode::FocusChange)));
        let dyn_refused: Arc<dyn Modes> = refused.clone();
        assert!(Guard::install_reporting(dyn_refused, true, true).is_err());
        let mut undone = vec![(Mode::FocusChange, false), (Mode::MouseCapture, false)];
        undone.extend(six_offs());
        assert_eq!(refused.offs(), undone);

        clear_active();
        let plain = Arc::new(RecordingModes::new(None));
        let dyn_plain: Arc<dyn Modes> = plain.clone();
        let guard = Guard::install_with(dyn_plain, true).unwrap();
        run_outside(|| ());
        drop(guard);
        assert!(focus(&plain.entries()).is_empty());
    }

    #[test]
    fn restore_runs_on_panic() {
        let _serial = serial();
        clear_active();
        let modes = Arc::new(RecordingModes::new(None));
        let dyn_modes: Arc<dyn Modes> = modes.clone();
        let guard = Guard::install(dyn_modes).unwrap();
        let result = std::panic::catch_unwind(|| panic!("guard test panic"));
        assert!(result.is_err());
        assert_eq!(modes.offs(), six_offs());
        drop(guard);
        assert_eq!(modes.offs().len(), 6);
    }

    #[test]
    fn restore_is_idempotent() {
        let _serial = serial();
        clear_active();
        let modes = Arc::new(RecordingModes::new(None));
        let dyn_modes: Arc<dyn Modes> = modes.clone();
        let guard = Guard::install(dyn_modes).unwrap();
        guard.restore();
        guard.restore();
        drop(guard);
        assert_eq!(modes.offs().len(), 6);
    }

    #[test]
    fn enter_failure_restores() {
        let _serial = serial();
        clear_active();
        let modes = Arc::new(RecordingModes::new(Some(Mode::BracketedPaste)));
        let dyn_modes: Arc<dyn Modes> = modes.clone();
        let result = Guard::install(dyn_modes);
        assert!(result.is_err());
        assert_eq!(
            modes.entries(),
            vec![
                (Mode::Raw, true),
                (Mode::AlternateScreen, true),
                (Mode::BracketedPaste, true),
                (Mode::Title, false),
                (Mode::CursorHidden, false),
                (Mode::KeyboardEnhancement, false),
                (Mode::BracketedPaste, false),
                (Mode::AlternateScreen, false),
                (Mode::Raw, false),
            ]
        );
    }

    #[test]
    fn signal_becomes_terminate_event() {
        let _serial = serial();
        install_signal_handler().unwrap();
        // A signal left by an earlier test would otherwise be the one this test reads.
        let _ = take_signal();
        // SAFETY: the handler only stores the number into an atomic, so raising the signal
        // records it instead of ending the test process.
        unsafe {
            libc::raise(libc::SIGTERM);
        }
        let message = crate::event::signal_message();
        assert_eq!(
            message,
            Some(Msg::Terminate {
                signal: libc::SIGTERM
            })
        );
        assert_eq!(take_signal(), None);

        let mut terminal =
            ratatui::Terminal::new(ratatui::backend::TestBackend::new(80, 24)).unwrap();
        let dir = crate::cli::test_dir("signal_becomes_terminate_event");
        let log = dir.join("argv.log");
        let code = crate::app::run(
            &mut terminal,
            Box::new(crate::event::ScriptedEvents::new(vec![message.unwrap()])),
            crate::cli::test_program(&log, "ok"),
            crate::Options::default(),
            false,
        );
        assert_eq!(code, 128 + libc::SIGTERM);
    }

    /// A panic while the terminal is lent to an editor or a shell leaves descriptor 0 and the
    /// interposer alone, so crossterm's reader still works when the screen takes the terminal back.
    #[test]
    fn a_panic_while_the_terminal_is_lent_leaves_the_interposer_in() {
        let _serial = serial();
        clear_active();
        assert!(crate::input::install_stand_in(), "the stand-in installs");
        let lent = std::thread::spawn(|| {
            let modes: Arc<dyn Modes> = Arc::new(RecordingModes::new(None));
            *ACTIVE.lock().unwrap_or_else(|error| error.into_inner()) =
                Some((modes, Arc::new(AtomicBool::new(false))));
            run_outside(|| {
                let other = std::thread::spawn(panic_restore);
                other.join().expect("the restore ran");
                crate::input::installed()
            })
        });
        let still_in = lent.join().expect("the lent run ended");
        clear_active();
        crate::input::uninstall();
        assert!(
            still_in,
            "a panic while the terminal was lent took the interposer out"
        );
    }
}
