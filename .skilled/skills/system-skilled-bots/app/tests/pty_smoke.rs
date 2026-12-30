// ───────────────────────────────────────────────────────────────────
// MODULE: Pseudo-Terminal Smoke Test
// ───────────────────────────────────────────────────────────────────

//! Runs the built `bots-ui` binary in a pseudo-terminal against the crate's fake bots CLI.
//! It presses the keys that approve one inbox item and proves the answer was written, and it
//! proves the terminal title names the screen before the first read, names the waiting count and
//! is put back on exit.

use std::ffi::{CStr, CString};
use std::fs::File;
use std::io::{Read as _, Write as _};
use std::os::fd::{FromRawFd, OwnedFd, RawFd};
use std::os::unix::process::CommandExt as _;
use std::path::Path;
use std::process::{Child, Command, ExitStatus, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

/// The columns the pseudo-terminal is set to, so the screen draws a full frame.
const COLS: usize = 80;

/// The rows the pseudo-terminal is set to, so the screen draws a full frame.
const ROWS: usize = 24;

/// The columns the Orca phone app's key rail draws its terminal at.
const PHONE_COLS: usize = 46;

/// The rows the Orca phone app's key rail draws its terminal at.
const PHONE_ROWS: usize = 36;

/// How long a press of the phone rail may take to show on the screen.
const PHONE_LIMIT: Duration = Duration::from_secs(15);

/// The clear a repaint asks the terminal for, which leaves every cell of the frame to draw again.
const CLEAR: &[u8] = b"\x1b[2J";

/// How often a wait looks at the screen or at the child.
const POLL: Duration = Duration::from_millis(50);

/// The fake bots CLI the shim hands every call to.
const FIXTURE: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/fixtures/bots");

/// The fixture's inbox payload, so the title's count comes from the file the screen reads.
const INBOX: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/tests/fixtures/payloads/inbox.json"
);

/// The fixture's first open item, so the first Enter selects it.
const ITEM: &str = "20261125T211204Z-7c1e9a40";

/// A spawned screen that is killed and reaped when the test leaves, however it leaves.
struct Running {
    /// The child the test drives.
    child: Child,
}

impl Drop for Running {
    fn drop(&mut self) {
        if let Ok(None) = self.child.try_wait() {
            let _ = self.child.kill();
            let _ = self.child.wait();
        }
    }
}

/// A screen running on a pseudo-terminal, with the handles a test drives it with.
struct Screen {
    /// The child the test drives.
    running: Running,
    /// The key writer, which is the pseudo-terminal master.
    keys: File,
    /// Everything the terminal wrote.
    output: Arc<Mutex<Vec<u8>>>,
    /// The thread that collects the writes.
    reader: std::thread::JoinHandle<()>,
}

/// Opens a pseudo-terminal and returns its master and slave descriptors.
///
/// The slave is opened by path rather than through `openpty`, because `openpty` needs libutil on
/// Linux and this crate links nothing extra.
fn open_pty() -> (RawFd, RawFd) {
    // `ptsname` answers from one buffer the whole process shares, so two cases opening a terminal
    // at once could read each other's slave path. One case names its slave at a time.
    static NAMING: Mutex<()> = Mutex::new(());
    let _naming = NAMING
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    // Every descriptor here closes on exec. The cases run in parallel and each one starts a
    // screen, so a descriptor left inheritable would reach the screens of the other cases, and a
    // slave held there keeps a Linux master open after its own screen has gone.
    // SAFETY: `posix_openpt` takes flags only and returns a descriptor this function owns.
    let master = unsafe { libc::posix_openpt(libc::O_RDWR | libc::O_NOCTTY | libc::O_CLOEXEC) };
    assert!(
        master >= 0,
        "posix_openpt failed: {}",
        std::io::Error::last_os_error()
    );

    // SAFETY: `master` is the descriptor `posix_openpt` just returned.
    let granted = unsafe { libc::grantpt(master) };
    assert_eq!(
        granted,
        0,
        "grantpt failed: {}",
        std::io::Error::last_os_error()
    );

    // SAFETY: `master` is the descriptor `posix_openpt` just returned.
    let unlocked = unsafe { libc::unlockpt(master) };
    assert_eq!(
        unlocked,
        0,
        "unlockpt failed: {}",
        std::io::Error::last_os_error()
    );

    // SAFETY: `master` is an unlocked pseudo-terminal master, so `ptsname` returns a pointer to
    // a NUL-terminated path that stays valid until the next call on the same master.
    let name = unsafe { libc::ptsname(master) };
    assert!(
        !name.is_null(),
        "ptsname failed: {}",
        std::io::Error::last_os_error()
    );

    // SAFETY: `name` is a NUL-terminated string owned by the C library and only read here.
    let path = unsafe { CStr::from_ptr(name) }
        .to_string_lossy()
        .into_owned();
    let slave_path = CString::new(path).expect("the slave path holds no NUL");

    // SAFETY: `slave_path` is a NUL-terminated path and the flags ask for a read-write
    // descriptor that does not become this process's controlling terminal.
    let slave = unsafe {
        libc::open(
            slave_path.as_ptr(),
            libc::O_RDWR | libc::O_NOCTTY | libc::O_CLOEXEC,
        )
    };
    assert!(
        slave >= 0,
        "opening the pseudo-terminal slave failed: {}",
        std::io::Error::last_os_error()
    );

    (master, slave)
}

/// Sets the pseudo-terminal to the size the other cases read, so the screen draws a full frame.
///
/// Without this the screen reads a zero size and draws nothing at all.
fn set_size(slave: RawFd) {
    set_size_to(slave, COLS, ROWS);
}

/// Sets the pseudo-terminal to `cols` by `rows`, so a case can draw the frame at a size of its own.
///
/// Without this the screen reads a zero size and draws nothing at all.
fn set_size_to(slave: RawFd, cols: usize, rows: usize) {
    let size = libc::winsize {
        ws_row: rows as libc::c_ushort,
        ws_col: cols as libc::c_ushort,
        ws_xpixel: 0,
        ws_ypixel: 0,
    };
    // SAFETY: `slave` is an open descriptor and `size` is a live `winsize` that `TIOCSWINSZ`
    // only reads.
    let result = unsafe { libc::ioctl(slave, libc::TIOCSWINSZ as _, &size) };
    assert_eq!(
        result,
        0,
        "TIOCSWINSZ failed: {}",
        std::io::Error::last_os_error()
    );
}

/// Duplicates the slave descriptor into a standard stream the child owns.
fn slave_stdio(slave: RawFd) -> Stdio {
    // The copy closes on exec like the slave itself. The child still gets it, because the
    // standard library places it on the child's own stream with `dup2`, which clears the flag.
    // SAFETY: `slave` is an open descriptor for the length of the call and the call returns a
    // fresh descriptor that nothing else owns.
    let copy = unsafe { libc::fcntl(slave, libc::F_DUPFD_CLOEXEC, 0) };
    assert!(copy >= 0, "dup of the pseudo-terminal slave failed");
    // SAFETY: `copy` is a fresh descriptor from `dup`, so the `OwnedFd` is its only owner.
    Stdio::from(unsafe { OwnedFd::from_raw_fd(copy) })
}

/// The file beside a shim's log that names the scenario the fake CLI answers, absent for `ok`.
const SCENARIO_FILE: &str = "scenario";

/// The node expression every shim passes as `--fixture-scenario`, read from the file beside its log.
///
/// A case writes the scenario it wants into that file before the screen starts, so one shim serves
/// every case and a case that writes none reaches the fixture's own `ok` answer.
fn scenario_argument(log: &Path) -> String {
    let file = log.with_file_name(SCENARIO_FILE);
    let file =
        serde_json::to_string(file.to_string_lossy().as_ref()).expect("the scenario path quotes");
    format!("(fs.existsSync({file}) ? fs.readFileSync({file}, 'utf8').trim() : 'ok')")
}

/// Writes the shim that hands every call to the fake bots CLI.
///
/// The two paths are baked into the text, so the screen's one fixed program path reaches the
/// fixture without an environment variable the screen would have to read. The scenario comes from
/// the file beside the log, so a case pins the answer it needs without a shim of its own.
fn write_shim(path: &Path, log: &Path) {
    let fixture = serde_json::to_string(FIXTURE).expect("the fixture path quotes");
    let scenario = scenario_argument(log);
    let log = serde_json::to_string(log.to_string_lossy().as_ref()).expect("the log path quotes");
    let text = format!(
        "const {{ spawnSync }} = require('node:child_process');\n\
         const fs = require('node:fs');\n\
         const result = spawnSync('bash', [{fixture}, '--fixture-log', {log}, \
         '--fixture-scenario', {scenario}, ...process.argv.slice(2)], {{ stdio: 'inherit' }});\n\
         process.exit(result.status === null ? 1 : result.status);\n"
    );
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).expect("the shim folder is created");
    }
    std::fs::write(path, text).expect("the shim is written");
}

/// The file whose presence lets the held shim show every open item, in the folder of its log.
const SHOWN_MARKER: &str = "show-every-item";

/// Writes a shim that hands every call to the fake bots CLI, as `write_shim` does, and holds back
/// the first open item of every inbox read until a marker file stands beside the log.
///
/// The open count then rises on the first read after the test makes the marker, which is the rise
/// `--bell` reports.
fn write_held_shim(path: &Path, log: &Path) {
    let fixture = serde_json::to_string(FIXTURE).expect("the fixture path quotes");
    let scenario = scenario_argument(log);
    let marker = log.with_file_name(SHOWN_MARKER);
    let marker =
        serde_json::to_string(marker.to_string_lossy().as_ref()).expect("the marker path quotes");
    let log = serde_json::to_string(log.to_string_lossy().as_ref()).expect("the log path quotes");
    let text = format!(
        "const {{ spawnSync }} = require('node:child_process');\n\
         const fs = require('node:fs');\n\
         const args = process.argv.slice(2);\n\
         const result = spawnSync('bash', [{fixture}, '--fixture-log', {log}, \
         '--fixture-scenario', {scenario}, ...args], {{ encoding: 'utf8', \
         stdio: ['inherit', 'pipe', 'inherit'] }});\n\
         let out = result.stdout || '';\n\
         const hold = (text) => {{ const doc = JSON.parse(text); \
         const at = doc.items.findIndex((item) => item.state === 'open'); \
         if (at >= 0) doc.items.splice(at, 1); return JSON.stringify(doc); }};\n\
         if (args.includes('inbox') && !fs.existsSync({marker})) {{\n\
           try {{\n\
             const doc = JSON.parse(out);\n\
             if (Array.isArray(doc.items)) out = hold(out);\n\
             else if (doc.parts && doc.parts.inbox) {{\n\
               doc.parts.inbox.stdout = hold(doc.parts.inbox.stdout);\n\
               out = JSON.stringify(doc);\n\
             }}\n\
           }} catch (_) {{}}\n\
         }}\n\
         fs.writeSync(1, out);\n\
         process.exit(result.status === null ? 1 : result.status);\n"
    );
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).expect("the shim folder is created");
    }
    std::fs::write(path, text).expect("the shim is written");
}

/// Starts the thread that collects everything the terminal writes.
///
/// The master returns an error once the child is gone, so a failed read ends the thread rather
/// than the test.
fn start_reader(master: RawFd, output: Arc<Mutex<Vec<u8>>>) -> std::thread::JoinHandle<()> {
    // SAFETY: `master` is an open descriptor and the call returns a fresh one the thread owns,
    // closed on exec so no screen started meanwhile inherits it.
    let copy = unsafe { libc::fcntl(master, libc::F_DUPFD_CLOEXEC, 0) };
    assert!(copy >= 0, "dup of the pseudo-terminal master failed");
    // SAFETY: `copy` is a fresh descriptor from `dup` and the thread is its only owner.
    let mut reader = unsafe { File::from_raw_fd(copy) };
    std::thread::spawn(move || {
        let mut chunk = [0u8; 4096];
        loop {
            match reader.read(&mut chunk) {
                Ok(0) => break,
                Ok(read) => {
                    let mut bytes = output
                        .lock()
                        .unwrap_or_else(|poisoned| poisoned.into_inner());
                    bytes.extend_from_slice(&chunk[..read]);
                }
                Err(_) => break,
            }
        }
    })
}

/// Writes one key press to the terminal and flushes it, so the screen sees it at once.
fn press(keys: &mut File, bytes: &[u8]) {
    keys.write_all(bytes).expect("the key press is written");
    keys.flush().expect("the key press is flushed");
}

/// Reads one CSI parameter, defaulting to 1 the way a terminal does.
fn number(param: Option<&str>) -> usize {
    param
        .and_then(|text| text.parse::<usize>().ok())
        .filter(|value| *value > 0)
        .unwrap_or(1)
}

/// Reads the drawn screen out of the bytes the terminal wrote, at the size the other cases run at.
fn screen(bytes: &[u8]) -> Vec<String> {
    screen_at(bytes, COLS, ROWS)
}

/// Reads the drawn screen out of the bytes the terminal wrote, drawn at `cols` by `rows`.
///
/// The model is deliberately small. The crossterm backend moves the cursor with a `CSI`
/// cursor-position sequence whose two parameters are the row and the column, clears with a
/// `CSI 2 J` and styles with a `CSI ... m`, so those three are all a frame needs. The grid is the
/// size the terminal was set to, so a character past the last cell of a frame is dropped rather
/// than carried onto a row the terminal never wrote it to.
fn screen_at(bytes: &[u8], cols: usize, rows: usize) -> Vec<String> {
    let text = String::from_utf8_lossy(bytes);
    let mut grid = vec![vec![' '; cols]; rows];
    let mut row = 0usize;
    let mut col = 0usize;
    let mut chars = text.chars().peekable();
    while let Some(ch) = chars.next() {
        match ch {
            '\x1b' => match chars.next() {
                Some('[') => {
                    let mut params = String::new();
                    let mut last = None;
                    for next in chars.by_ref() {
                        if ('@'..='~').contains(&next) {
                            last = Some(next);
                            break;
                        }
                        params.push(next);
                    }
                    match last {
                        Some('H') | Some('f') => {
                            let mut parts = params.split(';');
                            row = number(parts.next()).saturating_sub(1);
                            col = number(parts.next()).saturating_sub(1);
                        }
                        Some('J') if params == "2" => {
                            grid = vec![vec![' '; cols]; rows];
                        }
                        _ => {}
                    }
                }
                Some(']') => {
                    while let Some(next) = chars.next() {
                        if next == '\x07' {
                            break;
                        }
                        if next == '\x1b' && chars.peek() == Some(&'\\') {
                            chars.next();
                            break;
                        }
                    }
                }
                Some(_) => {}
                None => {}
            },
            '\r' => col = 0,
            '\n' => row = row.saturating_add(1),
            ch if (ch as u32) < 0x20 => {}
            ch => {
                if row < rows && col < cols {
                    grid[row][col] = ch;
                }
                col = col.saturating_add(1);
            }
        }
    }
    grid.into_iter()
        .map(|line| line.into_iter().collect())
        .collect()
}

/// The characters the bytes draw in reverse video, one row after another, so a mono frame's
/// reversed selection or active tab can be read by name.
fn reversed_text(bytes: &[u8], cols: usize, rows: usize) -> String {
    let text = String::from_utf8_lossy(bytes);
    let mut grid = vec![vec![' '; cols]; rows];
    let mut row = 0usize;
    let mut col = 0usize;
    let mut reversed = false;
    let mut chars = text.chars().peekable();
    while let Some(ch) = chars.next() {
        match ch {
            '\x1b' => match chars.next() {
                Some('[') => {
                    let mut params = String::new();
                    let mut last = None;
                    for next in chars.by_ref() {
                        if ('@'..='~').contains(&next) {
                            last = Some(next);
                            break;
                        }
                        params.push(next);
                    }
                    match last {
                        Some('H') | Some('f') => {
                            let mut parts = params.split(';');
                            row = number(parts.next()).saturating_sub(1);
                            col = number(parts.next()).saturating_sub(1);
                        }
                        Some('J') if params == "2" => {
                            grid = vec![vec![' '; cols]; rows];
                        }
                        Some('m') => {
                            for part in params.split(';') {
                                match part {
                                    "0" | "" => reversed = false,
                                    "7" => reversed = true,
                                    "27" => reversed = false,
                                    _ => {}
                                }
                            }
                        }
                        _ => {}
                    }
                }
                Some(']') => {
                    while let Some(next) = chars.next() {
                        if next == '\x07' {
                            break;
                        }
                        if next == '\x1b' && chars.peek() == Some(&'\\') {
                            chars.next();
                            break;
                        }
                    }
                }
                Some(_) | None => {}
            },
            '\r' => col = 0,
            '\n' => row = row.saturating_add(1),
            ch if (ch as u32) < 0x20 => {}
            ch => {
                if row < rows && col < cols {
                    grid[row][col] = if reversed { ch } else { ' ' };
                }
                col = col.saturating_add(1);
            }
        }
    }
    grid.into_iter()
        .map(|line| line.into_iter().collect::<String>())
        .collect::<Vec<String>>()
        .join("\n")
}

/// The bot a frame shows, read from the reversed name of its active tab or panel row.
fn active_bot(bytes: &[u8], cols: usize, rows: usize) -> Option<&'static str> {
    let reversed = reversed_text(bytes, cols, rows);
    ["archive", "digest", "hello", "nightly-report"]
        .into_iter()
        .find(|name| reversed.contains(name))
}

/// Waits until the reversed frame names a bot matching `ready`.
fn wait_phone_bot(
    output: &Arc<Mutex<Vec<u8>>>,
    what: &str,
    limit: Duration,
    ready: impl Fn(Option<&'static str>) -> bool,
) -> Vec<String> {
    let started = Instant::now();
    loop {
        let bytes = output
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone();
        let name = active_bot(&bytes, PHONE_COLS, PHONE_ROWS);
        if ready(name) {
            return screen_at(&bytes, PHONE_COLS, PHONE_ROWS);
        }
        assert!(
            started.elapsed() < limit,
            "the screen never drew {what} within {limit:?}. Last screen:\n{}\nREVERSED:\n{}",
            screen_at(&bytes, PHONE_COLS, PHONE_ROWS).join("\n"),
            reversed_text(&bytes, PHONE_COLS, PHONE_ROWS)
        );
        std::thread::sleep(POLL);
    }
}

/// Waits until some row of the drawn screen holds `text`, and returns the screen it found.
///
/// The panic prints every row of the last screen, so a timeout names what was on the screen
/// rather than only what was missing.
fn wait_screen(output: &Arc<Mutex<Vec<u8>>>, text: &str, limit: Duration) -> Vec<String> {
    let what = format!("{text:?}");
    wait_screen_from(output, 0, COLS, ROWS, &what, limit, |rows| {
        rows.iter().any(|row| row.contains(text))
    })
}

/// Waits until the page's footer names the bots that wait, which only the inbox read can say, so
/// the first frame has landed whole. The cue stands on the footer's first line while another bot
/// waits and no notice takes the line.
fn wait_inbox_count(output: &Arc<Mutex<Vec<u8>>>, limit: Duration) -> Vec<String> {
    wait_screen_from(
        output,
        0,
        COLS,
        ROWS,
        "the footer's waiting cue",
        limit,
        |rows| rows.iter().any(|row| row.contains("needs you")),
    )
}

/// The screen opens on the first bot's page at every width and focuses the message box once the
/// first status read lands. A case that needs the keys off the message box waits for it, then
/// presses Esc, as an operator would, and waits for the box to give the keys back to the page.
///
/// The box draws no key legend any more, so the waits read what the page draws instead: the
/// input row with its prompt marks the box drawn, and the terminal's cursor marks it focused,
/// since only a focused box draws the caret. Esc at rest would open the bots list, so the press
/// goes only once the cursor shows the box holds the keys.
fn leave_chat_start(output: &Arc<Mutex<Vec<u8>>>, keys: &mut File, cols: usize, rows: usize) {
    let limit = Duration::from_secs(15);
    wait_screen_from(
        output,
        0,
        cols,
        rows,
        "the Chat composer the screen opens on",
        limit,
        composer_row,
    );
    wait_cursor(output, cols, rows, true, "the composer's caret", limit);
    press(keys, b"\x1b");
    wait_cursor(output, cols, rows, false, "the page after Esc", limit);
}

/// Shows hello's page with the message box at rest, from the page of the bot the screen chose at
/// start-up, once the footer names the bots that wait. A box still focused is left with Esc first.
/// The walk goes longest-waiting first, and digest's question has waited longer than hello's here,
/// so the first Alt+N puts digest's card in front of the reader and the second puts hello's, and
/// Esc leaves the card on hello's page. Each press waits for the frame it writes, because Esc and
/// the next key written together arrive as Alt with that key.
///
/// The page draws no key legend any more, so the waits read what the page draws instead: the input
/// row marks the box drawn, the terminal's cursor marks it focused, and the card's own words mark
/// it open. A card covers the input row and the footer while it stands, so the frame Esc writes
/// draws them again, and each wait for a card reads only the bytes its own press wrote, never words an
/// earlier frame already drew.
fn show_hello(output: &Arc<Mutex<Vec<u8>>>, keys: &mut File, cols: usize, rows: usize) {
    let limit = Duration::from_secs(10);
    wait_screen_from(
        output,
        0,
        cols,
        rows,
        "the message box, focused or at rest",
        limit,
        composer_row,
    );
    let bytes = output
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone();
    if cursor_shown(&bytes) {
        press(keys, b"\x1b");
        wait_cursor(output, cols, rows, false, "the composer at rest", limit);
    }
    let from = written(output);
    press(keys, b"\x1bn");
    wait_screen_from(
        output,
        from,
        cols,
        rows,
        "digest's waiting question",
        limit,
        |drawn| holds(drawn, "digest asks"),
    );
    let from = written(output);
    press(keys, b"\x1bn");
    wait_screen_from(
        output,
        from,
        cols,
        rows,
        "hello's waiting question",
        limit,
        |drawn| holds(drawn, "Ship the release?"),
    );
    let from = written(output);
    press(keys, b"\x1b");
    wait_screen_from(
        output,
        0,
        cols,
        rows,
        "hello's page with the card left",
        limit,
        // The diff after the card may leave a cell the card already drew, so the screen is read
        // whole. The card covers the input row and the footer until this press is drawn.
        |drawn| empty_box_of(drawn, "hello"),
    );
    // The box must be at rest once the card is left, because the keys a case presses next read
    // differently on a focused box. The wait above can return mid-frame, and a wait for the mode
    // the screen already held would pass on an earlier frame's cursor sequence, so the cursor is
    // read only once the bytes the press wrote end at a frame's close: a frame writes its cursor
    // sequence last, so the sequence that close follows names the mode that frame left.
    wait_tail_cursor_hidden(output, from, cols, rows, limit);
}

/// Waits until the screen drawn from the bytes after `from` passes `ready`, and returns it.
///
/// `from` is the byte the frame to read starts at. Zero reads the session whole, because a screen
/// holds every cell the frames so far wrote, while the byte past a clear reads the frame that clear
/// left to draw. The panic names what the wait wanted and prints every row of the last screen, so a
/// timeout says what the terminal drew rather than only which condition never held.
fn wait_screen_from(
    output: &Arc<Mutex<Vec<u8>>>,
    from: usize,
    cols: usize,
    rows: usize,
    what: &str,
    limit: Duration,
    ready: impl Fn(&[String]) -> bool,
) -> Vec<String> {
    let started = Instant::now();
    loop {
        let drawn = screen_at(&after(output, from), cols, rows);
        if ready(&drawn) {
            return drawn;
        }
        assert!(
            started.elapsed() < limit,
            "the screen never drew {what} within {limit:?}. Last screen:\n{}",
            drawn.join("\n")
        );
        std::thread::sleep(POLL);
    }
}

/// Whether `rows` draws `text` on `row`, so one band of the frame is read where the frame draws it.
fn row_holds(rows: &[String], row: usize, text: &str) -> bool {
    rows.get(row).is_some_and(|line| line.contains(text))
}

/// Whether any row of `rows` draws `text`.
fn holds(rows: &[String], text: &str) -> bool {
    rows.iter().any(|line| line.contains(text))
}

/// Whether the bytes leave the terminal's cursor shown, which only a frame that draws the
/// composer's caret does: every frame ends by showing the cursor at the caret or hiding it, so
/// the last of the two sequences names the mode the last frame drew. A focused message box shows
/// it; the page at rest hides it.
fn cursor_shown(bytes: &[u8]) -> bool {
    let show = bytes.windows(6).rposition(|window| window == b"\x1b[?25h");
    let hide = bytes.windows(6).rposition(|window| window == b"\x1b[?25l");
    match (show, hide) {
        (Some(at_show), Some(at_hide)) => at_show > at_hide,
        (Some(_), None) => true,
        _ => false,
    }
}

/// Waits until the last frame the terminal wrote left the cursor shown or hidden, and returns
/// the bytes it read. The panic prints the last screen, so a timeout names what was on it.
fn wait_cursor(
    output: &Arc<Mutex<Vec<u8>>>,
    cols: usize,
    rows: usize,
    shown: bool,
    what: &str,
    limit: Duration,
) -> Vec<u8> {
    let started = Instant::now();
    loop {
        let bytes = output
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone();
        if cursor_shown(&bytes) == shown {
            return bytes;
        }
        assert!(
            started.elapsed() < limit,
            "the screen never drew {what} within {limit:?}. Last screen:\n{}",
            screen_at(&bytes, cols, rows).join("\n")
        );
        std::thread::sleep(POLL);
    }
}

/// Asserts that the last complete frame the bytes after `from` hold left the terminal's cursor
/// hidden, so the message box is at rest rather than focused.
///
/// The bytes must end at a frame's close before the cursor is read: a frame writes its cursor
/// sequence last, so the sequence a close follows names the mode that frame left, while a read
/// mid-frame could still see the sequence of the frame before the press. A wait for the mode the
/// screen already held would otherwise pass on that earlier sequence without proving anything.
fn wait_tail_cursor_hidden(
    output: &Arc<Mutex<Vec<u8>>>,
    from: usize,
    cols: usize,
    rows: usize,
    limit: Duration,
) {
    let started = Instant::now();
    loop {
        let tail = after(output, from);
        let closed = tail
            .windows(8)
            .rposition(|window| window == b"\x1b[?2026l")
            .is_some_and(|close| close + 8 == tail.len());
        if closed {
            assert!(
                !cursor_shown(&tail),
                "the last frame left the message box focused instead of at rest:\n{}",
                screen_at(&tail, cols, rows).join("\n")
            );
            return;
        }
        assert!(
            started.elapsed() < limit,
            "the bytes written after the press never ended at a frame's close within {limit:?}"
        );
        std::thread::sleep(POLL);
    }
}

/// The input's first row, the one between the box's two rules, absent while no box is drawn: a
/// card covers it, and a page without a bot chosen draws none.
fn input_row(rows: &[String]) -> Option<&str> {
    rows.windows(3)
        .find(|three| {
            three[0].starts_with('\u{2500}')
                && three[1].starts_with(" \u{276f}")
                && three[2].starts_with('\u{2500}')
        })
        .map(|three| three[1].trim_end())
}

/// Whether the message box stands with no draft in it: the prompt alone, or the offer to answer
/// while a question of the shown bot waits. A page draws the box only with a bot chosen.
fn composer_row(rows: &[String]) -> bool {
    input_row(rows).is_some_and(|row| row == " \u{276f}" || row.starts_with(" \u{276f} Answer "))
}

/// Whether `bot`'s page stands with an empty box that offers no answer: the input row holds the
/// prompt alone, and the footer's first line names the bot, after the folder where there is room.
fn empty_box_of(rows: &[String], bot: &str) -> bool {
    let footer = rows.len().checked_sub(2).map_or("", |at| rows[at].as_str());
    input_row(rows) == Some(" \u{276f}")
        && (footer.starts_with(bot) || footer.starts_with(&format!("repo \u{b7} {bot}")))
}

/// Waits until some row of the drawn screen holds the composer prompt with `first` and the row
/// under it holds `second`, and returns the screen it found.
///
/// The pair is what a draft holding two lines draws, so a line feed that reached the screen as a
/// send leaves neither row and the panic prints every row of the last screen.
fn wait_draft_rows(
    output: &Arc<Mutex<Vec<u8>>>,
    first: &str,
    second: &str,
    limit: Duration,
) -> Vec<String> {
    let prompt = format!("❯ {first}");
    // A row is read inside the pane's rule, so the rule's own glyphs never join the words.
    let inner = |row: &str| {
        let row = row.trim();
        let row = row.strip_prefix('\u{2502}').unwrap_or(row);
        let row = row.strip_suffix('\u{2502}').unwrap_or(row);
        // The framed composer's first row opens on the `WRITE  <bot>` chip before its prompt.
        let row = row.trim();
        let row = row
            .strip_prefix("WRITE  ")
            .and_then(|rest| rest.split_once(' ').map(|(_, after)| after))
            .unwrap_or(row);
        row.trim().to_string()
    };
    let started = Instant::now();
    loop {
        let rows = {
            let bytes = output
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            screen(&bytes)
        };
        let drawn = rows
            .windows(2)
            .any(|pair| inner(&pair[0]) == prompt.as_str() && inner(&pair[1]) == second);
        if drawn {
            return rows;
        }
        assert!(
            started.elapsed() < limit,
            "the composer never drew {first:?} over {second:?} within {limit:?}. Last screen:\n{}",
            rows.join("\n")
        );
        std::thread::sleep(POLL);
    }
}

/// The offset of the first `needle` in `bytes`, absent when it never appears.
fn find(bytes: &[u8], needle: &[u8]) -> Option<usize> {
    bytes
        .windows(needle.len())
        .position(|window| window == needle)
}

/// How many times `needle` appears in `bytes`.
fn count(bytes: &[u8], needle: &[u8]) -> usize {
    bytes
        .windows(needle.len())
        .filter(|window| *window == needle)
        .count()
}

/// Whether one SGR parameter names a colour rather than a weight or the terminal's own default.
fn is_colour(parameter: &str) -> bool {
    match parameter.parse::<u16>() {
        // 39 and 49 clear a foreground and a background back to the terminal's default, so a mono
        // frame sets them without asking for a colour. 38 and 48 open the extended forms, whose
        // own arguments follow, so the opening number is what marks those as colour.
        Ok(value) => matches!(value, 30..=38 | 40..=48 | 90..=97 | 100..=107),
        Err(_) => false,
    }
}

/// Every colour sequence a byte stream holds.
///
/// A sequence is a colour only when its final byte is `m`, so every other escape is stepped over
/// whole rather than read as parameters up to the next `m`.
fn colour_sgr(bytes: &[u8]) -> Vec<String> {
    let mut found = Vec::new();
    let mut index = 0;
    while index + 2 < bytes.len() {
        if &bytes[index..index + 2] != b"\x1b[" {
            index += 1;
            continue;
        }
        let start = index + 2;
        let mut end = start;
        while end < bytes.len() && matches!(bytes[end], 0x30..=0x3f) {
            end += 1;
        }
        let mut last = end;
        while last < bytes.len() && matches!(bytes[last], 0x20..=0x2f) {
            last += 1;
        }
        let params = std::str::from_utf8(&bytes[start..end]).unwrap_or("");
        if last < bytes.len() && bytes[last] == b'm' && params.split(';').any(is_colour) {
            found.push(format!("{params}m"));
        }
        index = if last < bytes.len() { last + 1 } else { end }.max(index + 1);
    }
    found
}

/// The number of bytes the terminal has written so far, so a later read holds only newer bytes.
fn written(output: &Arc<Mutex<Vec<u8>>>) -> usize {
    output
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .len()
}

/// A copy of the bytes the terminal wrote after `offset`.
fn after(output: &Arc<Mutex<Vec<u8>>>, offset: usize) -> Vec<u8> {
    let bytes = output
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    bytes.get(offset..).unwrap_or_default().to_vec()
}

/// Waits until the terminal wrote more bytes than `offset` holds, so one more frame drew, and
/// returns the new length. Every frame closes its synchronized-output bracket, so a frame that
/// changed no cell still writes bytes.
fn wait_frame(output: &Arc<Mutex<Vec<u8>>>, offset: usize, limit: Duration) -> usize {
    let started = Instant::now();
    loop {
        let now = written(output);
        if now > offset {
            return now;
        }
        assert!(
            started.elapsed() < limit,
            "the screen drew no further frame within {limit:?}"
        );
        std::thread::sleep(POLL);
    }
}

/// Waits until the bytes written after `offset` hold `needle`, and returns those bytes.
///
/// A timeout prints everything written after `offset`, so the panic names what the terminal drew
/// rather than only the sequence that never came.
fn wait_bytes(
    output: &Arc<Mutex<Vec<u8>>>,
    offset: usize,
    needle: &[u8],
    limit: Duration,
) -> Vec<u8> {
    let started = Instant::now();
    loop {
        let tail = after(output, offset);
        if find(&tail, needle).is_some() {
            return tail;
        }
        let wanted = String::from_utf8_lossy(needle);
        assert!(
            started.elapsed() < limit,
            "the terminal never wrote {wanted:?} within {limit:?}. Wrote:\n{}",
            String::from_utf8_lossy(&tail)
        );
        std::thread::sleep(POLL);
    }
}

/// Waits until the frame drawn from the bytes after `offset` holds `text`, and returns those bytes.
///
/// Only the bytes after `offset` are drawn into a frame, so a text the frame before already held
/// never counts as this frame's text.
fn wait_frame_after(
    output: &Arc<Mutex<Vec<u8>>>,
    offset: usize,
    text: &str,
    limit: Duration,
) -> Vec<u8> {
    let started = Instant::now();
    loop {
        let tail = after(output, offset);
        let rows = screen(&tail);
        if rows.iter().any(|row| row.contains(text)) {
            return tail;
        }
        assert!(
            started.elapsed() < limit,
            "the screen never drew {text:?} within {limit:?}. Wrote:\n{}",
            String::from_utf8_lossy(&tail)
        );
        std::thread::sleep(POLL);
    }
}

/// Waits until the screen holds `text` and `output` ends at the close of the frame that drew it,
/// and returns that byte offset.
///
/// A frame is bracketed by the synchronized-output sequences, so a byte offset taken after only
/// the text arrived can cut the frame in two.
fn wait_complete_frame(
    output: &Arc<Mutex<Vec<u8>>>,
    from: usize,
    text: &str,
    limit: Duration,
) -> usize {
    let started = Instant::now();
    loop {
        let bytes = output
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        if let Some(close) = bytes
            .windows(8)
            .rposition(|window| window == b"\x1b[?2026l")
        {
            let end = close + 8;
            if end > from
                && end == bytes.len()
                && screen(&bytes).iter().any(|row| row.contains(text))
            {
                return end;
            }
        }
        let drawn = screen(&bytes);
        drop(bytes);
        assert!(
            started.elapsed() < limit,
            "the screen never finished drawing {text:?} within {limit:?}. Last screen:\n{}",
            drawn.join("\n")
        );
        std::thread::sleep(POLL);
    }
}

/// Answers every cursor position request the screen sends, until the test asks it to stop.
///
/// A real terminal answers that request itself, and a pseudo-terminal leaves it to the test. The
/// screen asks for the cursor before it clears the terminal, so an unanswered request turns its
/// clear into an error and the next frame paints only the cells that changed.
fn answer_cursor_requests(
    output: &Arc<Mutex<Vec<u8>>>,
    keys: &File,
    stop: &Arc<AtomicBool>,
    limit: Duration,
) -> std::thread::JoinHandle<()> {
    let mut writer = keys.try_clone().expect("the key writer clones");
    let output = Arc::clone(output);
    let stop = Arc::clone(stop);
    std::thread::spawn(move || {
        let started = Instant::now();
        let mut answered = 0usize;
        while !stop.load(Ordering::SeqCst) && started.elapsed() < limit {
            let requests = count(&after(&output, 0), b"\x1b[6n");
            while answered < requests {
                if writer.write_all(b"\x1b[1;1R").is_err() || writer.flush().is_err() {
                    return;
                }
                answered += 1;
            }
            std::thread::sleep(POLL);
        }
    })
}

/// The open items the fixture's inbox payload lists, which is the count the title names.
fn fixture_open_items() -> usize {
    let text = std::fs::read_to_string(INBOX).expect("the fixture inbox payload is readable");
    let payload: serde_json::Value =
        serde_json::from_str(&text).expect("the fixture inbox payload parses");
    payload["items"]
        .as_array()
        .expect("the fixture inbox payload lists items")
        .iter()
        .filter(|item| item["state"] == "open")
        .count()
}

/// The environment an interposer case runs under: a 256-colour terminal and the two variables a
/// screen reads for a colour request cleared to nothing.
///
/// The interposer cases pin the environment themselves, so a runner's own `TERM` or `NO_COLOR`
/// cannot decide them.
fn pinned_envs() -> [(&'static str, &'static str); 3] {
    [
        ("TERM", "xterm-256color"),
        ("COLORTERM", ""),
        ("NO_COLOR", ""),
    ]
}

/// Starts the screen on a pseudo-terminal over the fixture CLI and returns what drives it.
///
/// The temp folder, the shim, the pseudo-terminal and the reader thread are all set up here, so a
/// test only presses keys and reads the bytes.
fn start_screen(dir: &Path) -> Screen {
    start_screen_at(dir, COLS, ROWS)
}

/// Starts the screen on a pseudo-terminal of `cols` by `rows` over the fixture CLI and returns what
/// drives it.
///
/// The frame is drawn at the size the terminal is set to, so a case that reads a phone's own frame
/// sets that size here instead of drawing a wide one and cutting it.
fn start_screen_at(dir: &Path, cols: usize, rows: usize) -> Screen {
    start_screen_with(dir, cols, rows, &[])
}

/// Starts the screen as `start_screen_at` does, with more flags after the two paths.
fn start_screen_with(dir: &Path, cols: usize, rows: usize, extra: &[&str]) -> Screen {
    start_screen_env(dir, cols, rows, extra, &[], write_shim)
}

/// Spawns the screen over the fixture CLI on a pseudo-terminal of `cols` by `rows`, with `extra`
/// after the two paths, `envs` set in its environment and the shim `shim` writes.
///
/// It returns as soon as the screen runs, before the first frame, so a test can answer what the
/// screen asks at start instead of hearing the question after the frame drew. A case that only
/// presses keys wants `start_screen_env`, which also waits for the Chat start to be left.
///
/// The screen picks its notifier from `TERM_PROGRAM` and `TMUX`, so both are taken out of the
/// environment the suite runs in, and a test that wants one sets it in `envs`. The suite then
/// behaves the same in iTerm, in tmux and in CI.
fn spawn_screen_env(
    dir: &Path,
    cols: usize,
    rows: usize,
    extra: &[&str],
    envs: &[(&str, &str)],
    shim: fn(&Path, &Path),
) -> Screen {
    let tree = dir.join("tree");
    let repo = dir.join("repo");
    std::fs::create_dir_all(&repo).expect("the repo folder is created");
    let log = dir.join("argv.log");
    shim(&tree.join(".skilled/bin/bots.cjs"), &log);

    let (master, slave) = open_pty();
    set_size_to(slave, cols, rows);

    let mut command = Command::new(env!("CARGO_BIN_EXE_bots-ui"));
    command.arg("--repo").arg(&repo);
    command.arg("--skilled-tree").arg(&tree);
    // No case may read the settings of the person who runs the suite.
    command.env("XDG_CONFIG_HOME", tree.join("config"));
    command.args(extra);
    command.env_remove("TERM_PROGRAM");
    command.env_remove("TMUX");
    // A runner's own TERM decides mouse capture, so pin it; a case may still override it.
    command.env("TERM", "xterm-256color");
    command.envs(envs.iter().copied());
    command.stdin(slave_stdio(slave));
    command.stdout(slave_stdio(slave));
    command.stderr(slave_stdio(slave));
    // SAFETY: the closure runs in the child between `fork` and `exec`, and it only makes the
    // two async-signal-safe calls that give the child the slave as its controlling terminal.
    unsafe {
        command.pre_exec(|| {
            if libc::setsid() < 0 {
                return Err(std::io::Error::last_os_error());
            }
            if libc::ioctl(0, libc::TIOCSCTTY as _, 0) < 0 {
                return Err(std::io::Error::last_os_error());
            }
            Ok(())
        });
    }
    let child = command.spawn().expect("the screen starts");
    let running = Running { child };
    // SAFETY: `slave` is the parent's own copy and the child holds its own duplicates, so
    // closing it here only lets the master read end when the child exits.
    unsafe {
        libc::close(slave);
    }

    let output = Arc::new(Mutex::new(Vec::new()));
    let reader = start_reader(master, Arc::clone(&output));
    // SAFETY: `master` is the descriptor `open_pty` returned and the writer is its only owner.
    let keys = unsafe { File::from_raw_fd(master) };
    Screen {
        running,
        keys,
        output,
        reader,
    }
}

/// Starts the screen as `start_screen_with` does, with `envs` set in its environment and the shim
/// `shim` writes.
///
/// It returns once the message box has given the keys back, so a case that only presses keys
/// begins on the page.
fn start_screen_env(
    dir: &Path,
    cols: usize,
    rows: usize,
    extra: &[&str],
    envs: &[(&str, &str)],
    shim: fn(&Path, &Path),
) -> Screen {
    let mut screen = spawn_screen_env(dir, cols, rows, extra, envs, shim);
    leave_chat_start(&screen.output, &mut screen.keys, cols, rows);
    screen
}

/// Runs the screen with its stdout on a pipe when `stdout_on_pipe` is true and on the terminal
/// otherwise, and returns everything stdout held once the screen quit.
///
/// The tree, the shim, the pseudo-terminal, its reader and the session setup are the ones
/// `start_screen_at` uses, so the only thing that changes between the two runs is the stream the
/// frames are written to. The environment never turns the colour off, because `TERM` names one
/// that asks for colour and the two variables a screen reads for a colour request are cleared.
/// Stdout on the write end of a pipe is read to its end on a thread of its own, so the screen
/// never blocks on a full pipe, and the master is always read too, so the terminal never fills.
fn piped_screen_bytes(dir: &Path, stdout_on_pipe: bool) -> Vec<u8> {
    piped_screen_steps(dir, stdout_on_pipe, &[])
}

/// Runs the screen as `piped_screen_bytes` does and, before the quit, presses each step's bytes
/// and waits until the screen drawn from stdout holds the step's text, so a key never lands
/// before the frame it answers.
fn piped_screen_steps(dir: &Path, stdout_on_pipe: bool, steps: &[(&[u8], &str)]) -> Vec<u8> {
    let tree = dir.join("tree");
    let repo = dir.join("repo");
    std::fs::create_dir_all(&repo).expect("the repo folder is created");
    let log = dir.join("argv.log");
    write_shim(&tree.join(".skilled/bin/bots.cjs"), &log);

    let (master, slave) = open_pty();
    set_size(slave);

    let mut command = Command::new(env!("CARGO_BIN_EXE_bots-ui"));
    command.arg("--repo").arg(&repo);
    command.arg("--skilled-tree").arg(&tree);
    // No case may read the settings of the person who runs the suite.
    command.env("XDG_CONFIG_HOME", tree.join("config"));
    // The environment alone must never turn the colour off, so the two variables a screen reads
    // for a colour request are cleared and TERM names one that asks for colour.
    command.env_remove("NO_COLOR");
    command.env("TERM", "xterm-256color");
    command.env_remove("COLORTERM");
    command.stdin(slave_stdio(slave));
    // Stdout is the stream under test: the write end of a pipe, whose bytes a thread of its own
    // collects, or the terminal, whose bytes the reader on the master collects.
    let piped = if stdout_on_pipe {
        let (reader, writer) = std::io::pipe().expect("the pipe opens");
        command.stdout(writer);
        let output = Arc::new(Mutex::new(Vec::new()));
        let sink = Arc::clone(&output);
        let collecting = std::thread::spawn(move || {
            let mut reader = reader;
            let mut chunk = [0u8; 4096];
            loop {
                match reader.read(&mut chunk) {
                    Ok(0) => break,
                    Ok(read) => {
                        let mut bytes =
                            sink.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
                        bytes.extend_from_slice(&chunk[..read]);
                    }
                    Err(_) => break,
                }
            }
        });
        Some((output, collecting))
    } else {
        command.stdout(slave_stdio(slave));
        None
    };
    command.stderr(slave_stdio(slave));
    // SAFETY: the closure runs in the child between `fork` and `exec`, and it only makes the
    // two async-signal-safe calls that give the child the slave as its controlling terminal.
    unsafe {
        command.pre_exec(|| {
            if libc::setsid() < 0 {
                return Err(std::io::Error::last_os_error());
            }
            if libc::ioctl(0, libc::TIOCSCTTY as _, 0) < 0 {
                return Err(std::io::Error::last_os_error());
            }
            Ok(())
        });
    }
    let child = command.spawn().expect("the screen starts");
    let mut running = Running { child };
    // The command holds the parent's own copy of the child's streams, so a piped stdout only
    // reaches its end of the file once it is dropped and the screen is gone.
    drop(command);
    // SAFETY: `slave` is the parent's own copy and the child holds its own duplicates, so
    // closing it here only lets the master read end when the child exits.
    unsafe {
        libc::close(slave);
    }

    let output = Arc::new(Mutex::new(Vec::new()));
    let reader = start_reader(master, Arc::clone(&output));
    // SAFETY: `master` is the descriptor `open_pty` returned and the writer is its only owner.
    let mut keys = unsafe { File::from_raw_fd(master) };

    // A frame is what stdout carries either way, so waiting for the message box's own row proves
    // one landed before the steps are sent. The page draws no panel heading any more.
    let stdout = match &piped {
        Some((bytes, _)) => Arc::clone(bytes),
        None => Arc::clone(&output),
    };
    let limit = Duration::from_secs(10);
    let started = Instant::now();
    loop {
        let so_far = stdout
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone();
        if composer_row(&screen(&so_far)) {
            break;
        }
        assert!(
            started.elapsed() < limit,
            "stdout never held a frame within {limit:?}. Wrote:\n{}",
            String::from_utf8_lossy(&so_far)
        );
        std::thread::sleep(POLL);
    }

    for (bytes, text) in steps {
        press(&mut keys, bytes);
        let started = Instant::now();
        loop {
            let so_far = stdout
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner())
                .clone();
            if screen(&so_far).iter().any(|row| row.contains(text)) {
                break;
            }
            if started.elapsed() >= limit {
                // SAFETY: the pid is the child this test spawned and `SIGKILL` only ends it.
                unsafe {
                    libc::kill(running.child.id() as libc::pid_t, libc::SIGKILL);
                }
                let _ = running.child.wait();
                panic!(
                    "stdout never drew {text:?} within {limit:?} after {bytes:?}:\n{:#?}",
                    screen(&so_far)
                );
            }
            std::thread::sleep(POLL);
        }
    }

    // The first press draws the exit hint, and the second one leaves once the hint is on screen.
    press(&mut keys, &[0x04]);
    let started = Instant::now();
    loop {
        let so_far = stdout
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone();
        if screen(&so_far)
            .iter()
            .any(|row| row.contains("Second Ctrl+D quits"))
        {
            break;
        }
        if started.elapsed() >= limit {
            // SAFETY: the pid is the child this test spawned and `SIGKILL` only ends it.
            unsafe {
                libc::kill(running.child.id() as libc::pid_t, libc::SIGKILL);
            }
            let _ = running.child.wait();
            panic!(
                "stdout never drew the exit hint within {limit:?} after Ctrl+D:\n{:#?}",
                screen(&so_far)
            );
        }
        std::thread::sleep(POLL);
    }
    press(&mut keys, &[0x04]);
    let Some(status) = wait_exit(&mut running, limit) else {
        kill_and_fail(&mut running, "its second Ctrl+D")
    };
    assert_eq!(status.code(), Some(0), "the screen exits cleanly");

    let _ = reader.join();
    match piped {
        Some((bytes, collecting)) => {
            collecting.join().expect("the stdout reader ends");
            let bytes = bytes
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            bytes.clone()
        }
        None => output
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone(),
    }
}

/// Starts an interactive shell on a pseudo-terminal over the same fixture the screen reads.
///
/// The shell holds job control over the terminal, so a screen it starts as a job is a child the
/// shell can stop and continue, which is the only way a `Ctrl+Z` press reaches a shell. The temp
/// folder, the shim, the pseudo-terminal and the reader thread are set up here, so a test only
/// types a command line and reads the bytes.
fn start_shell(dir: &Path) -> Screen {
    let tree = dir.join("tree");
    let repo = dir.join("repo");
    std::fs::create_dir_all(&repo).expect("the repo folder is created");
    let log = dir.join("argv.log");
    write_shim(&tree.join(".skilled/bin/bots.cjs"), &log);

    let (master, slave) = open_pty();
    set_size(slave);

    let mut command = Command::new("bash");
    command.arg("--norc");
    command.arg("--noprofile");
    command.arg("-i");
    // The environment is cleared and then filled with the few values the shell needs, so a job it
    // starts finds the tools on disk, writes its history under the temp folder and draws on the
    // pseudo-terminal rather than on whatever the machine's own settings name.
    command.env_clear();
    command.env("PATH", std::env::var("PATH").unwrap_or_default());
    command.env("HOME", dir);
    command.env("TERM", "xterm-256color");
    command.env("PS1", "$ ");
    command.stdin(slave_stdio(slave));
    command.stdout(slave_stdio(slave));
    command.stderr(slave_stdio(slave));
    // SAFETY: the closure runs in the child between `fork` and `exec`, and it only makes the
    // two async-signal-safe calls that give the child the slave as its controlling terminal.
    unsafe {
        command.pre_exec(|| {
            if libc::setsid() < 0 {
                return Err(std::io::Error::last_os_error());
            }
            if libc::ioctl(0, libc::TIOCSCTTY as _, 0) < 0 {
                return Err(std::io::Error::last_os_error());
            }
            Ok(())
        });
    }
    let child = command.spawn().expect("the shell starts");
    let running = Running { child };
    // SAFETY: `slave` is the parent's own copy and the child holds its own duplicates, so
    // closing it here only lets the master read end when the child exits.
    unsafe {
        libc::close(slave);
    }

    let output = Arc::new(Mutex::new(Vec::new()));
    let reader = start_reader(master, Arc::clone(&output));
    // SAFETY: `master` is the descriptor `open_pty` returned and the writer is its only owner.
    let keys = unsafe { File::from_raw_fd(master) };
    Screen {
        running,
        keys,
        output,
        reader,
    }
}

/// Types `line` at a fresh shell's prompt and presses Ctrl+Z, then proves the job it starts stops,
/// leaves the alternate screen and is named stopped by the shell.
///
/// A `fg` after that must draw the frame whole again, and the presses that follow must leave the
/// screen with the shell's prompt written once more. `answer` says whether a thread answers the
/// screen's cursor position requests, so a test can leave them unanswered the way a terminal that
/// never reports its cursor would.
fn suspend_the_job_and_continue_it(dir: &Path, line: &str, answer: bool) {
    let mut session = start_shell(dir);
    let stop = Arc::new(AtomicBool::new(false));
    let answering = answer.then(|| {
        answer_cursor_requests(
            &session.output,
            &session.keys,
            &stop,
            Duration::from_secs(120),
        )
    });

    // The prompt is the shell's own first write, so waiting for it proves the shell reads a
    // command line before the typed line reaches it.
    wait_bytes(&session.output, 0, b"$ ", Duration::from_secs(15));
    press(&mut session.keys, line.as_bytes());

    // The footer's waiting cue comes from the inbox read, so waiting for it proves the first
    // frame landed.
    leave_chat_start(&session.output, &mut session.keys, COLS, ROWS);
    wait_inbox_count(&session.output, Duration::from_secs(15));

    let pressed = written(&session.output);
    press(&mut session.keys, &[0x1a]);
    let left = wait_bytes(
        &session.output,
        pressed,
        b"\x1b[?1049l",
        Duration::from_secs(5),
    );
    assert!(
        find(&left, b"\x1b[?1049l").is_some(),
        "the stopped screen never left the alternate screen"
    );
    // The shell names the job it stopped, so the word proves the press reached the job control a
    // shell holds and not only the screen's own process.
    wait_bytes(&session.output, pressed, b"Stopped", Duration::from_secs(5));

    let continued = written(&session.output);
    press(&mut session.keys, b"fg\n");
    // The continue repaints the whole frame, so the footer's waiting cue is written again.
    let redrawn = wait_frame_after(
        &session.output,
        continued,
        "needs you",
        Duration::from_secs(10),
    );
    assert!(
        find(&redrawn, b"\x1b[?1049h").is_some(),
        "the continued screen never took the alternate screen again. Wrote:\n{}",
        String::from_utf8_lossy(&redrawn)
    );

    // The title stack was popped on the way out, so the count is written again on the way back.
    let titled = wait_bytes(
        &session.output,
        continued,
        b"\x1b]2;",
        Duration::from_secs(5),
    );
    assert!(
        find(&titled, b"\x1b]2;").is_some(),
        "the continued screen never wrote its title again, so the count was lost. Wrote:\n{}",
        String::from_utf8_lossy(&titled)
    );

    // The first press draws the exit hint, and the second one leaves.
    let exiting = written(&session.output);
    press(&mut session.keys, b"\x04");
    std::thread::sleep(Duration::from_millis(200));
    press(&mut session.keys, b"\x04");
    // The shell draws its prompt once the job ends, so a prompt after the presses proves the
    // terminal came back to the shell rather than leaving it with a screen that is gone.
    wait_bytes(&session.output, exiting, b"$ ", Duration::from_secs(10));
    press(&mut session.keys, b"exit\n");

    let started = Instant::now();
    while !session.reader.is_finished() {
        assert!(
            started.elapsed() < Duration::from_secs(10),
            "the shell did not exit after the exit line"
        );
        std::thread::sleep(POLL);
    }
    let _ = session.reader.join();
    stop.store(true, Ordering::SeqCst);
    if let Some(answering) = answering {
        let _ = answering.join();
    }
}

/// Proves the built binary answers one inbox item when it runs on a real terminal.
#[test]
fn answers_one_item_in_a_pseudo_terminal() {
    let dir = case_dir("");
    let tree = dir.join("tree");
    let repo = dir.join("repo");
    std::fs::create_dir_all(&repo).expect("the repo folder is created");
    let log = dir.join("argv.log");
    write_fresh_questions_shim(&tree.join(".skilled/bin/bots.cjs"), &log);
    // Only a question that says it asks for an approval can be answered yes.
    std::fs::write(dir.join(SCENARIO_FILE), "questions").expect("the scenario is written");

    let (master, slave) = open_pty();
    set_size(slave);

    let mut command = Command::new(env!("CARGO_BIN_EXE_bots-ui"));
    command.arg("--repo").arg(&repo);
    command.arg("--skilled-tree").arg(&tree);
    // No case may read the settings of the person who runs the suite.
    command.env("XDG_CONFIG_HOME", tree.join("config"));
    command.stdin(slave_stdio(slave));
    command.stdout(slave_stdio(slave));
    command.stderr(slave_stdio(slave));
    // SAFETY: the closure runs in the child between `fork` and `exec`, and it only makes the
    // two async-signal-safe calls that give the child the slave as its controlling terminal.
    unsafe {
        command.pre_exec(|| {
            if libc::setsid() < 0 {
                return Err(std::io::Error::last_os_error());
            }
            if libc::ioctl(0, libc::TIOCSCTTY as _, 0) < 0 {
                return Err(std::io::Error::last_os_error());
            }
            Ok(())
        });
    }
    let child = command.spawn().expect("the screen starts");
    // The command still owns the three slave handles it gave the child. Left open here, they
    // keep a Linux master open after the screen exits, so the reader thread never ends.
    drop(command);
    let mut running = Running { child };
    // SAFETY: `slave` is the parent's own copy and the child holds its own duplicates, so
    // closing it here only lets the master read end when the child exits.
    unsafe {
        libc::close(slave);
    }

    let output = Arc::new(Mutex::new(Vec::new()));
    let reader = start_reader(master, Arc::clone(&output));
    // SAFETY: `master` is the descriptor `open_pty` returned and the writer is its only owner.
    let mut keys = unsafe { File::from_raw_fd(master) };

    leave_chat_start(&output, &mut keys, COLS, ROWS);
    wait_inbox_count(&output, Duration::from_secs(15));
    // Alt+N, sent as Esc then the letter, walks the waiting questions longest-waiting first, so
    // the first press puts up hello's older proposal and the second its approval. Yes waits until
    // every changed file was named, which the first Enter does. The number then chooses Yes and
    // the Enter that follows the drawn choice sends it.
    press(&mut keys, b"\x1bn");
    wait_screen(&output, "Propose skill tidy-logs?", Duration::from_secs(10));
    press(&mut keys, b"\x1bn");
    wait_screen(
        &output,
        "Delete the build folders?",
        Duration::from_secs(10),
    );
    // The card asks to read every file name while the change is still folded, so its own words
    // say the card is whole before the key is sent.
    wait_screen(&output, "1 more file", Duration::from_secs(10));
    wait_screen(&output, "Read every file name", Duration::from_secs(10));
    press(&mut keys, b"\r");
    // The frame this Enter draws goes out after the app stamped the Enter, so the moment the wait
    // sees its words is never before the app's own count of its wait starts.
    wait_screen(&output, "docs/notes.md", Duration::from_secs(10));
    let enter_seen = Instant::now();
    press(&mut keys, b"1");
    // The chosen answer must stand drawn before the Enter that sends, so the wait reads the words
    // the choice drew, never a fixed time.
    wait_screen(&output, "Enter to send", Duration::from_secs(10));
    let line_seen = Instant::now();
    // An Enter sends only once the send line has stood unchanged for 350 ms and no Enter came
    // inside the 700 ms before it, so a doubled or held key approves nothing. Both counts start
    // in the app at or before the frames above, which the waits already saw drawn, so waiting for
    // further drawn frames until both have run out sends like an unhurried hand, not a guess.
    let mut drawn = written(&output);
    loop {
        drawn = wait_frame(&output, drawn, Duration::from_secs(10));
        if enter_seen.elapsed() >= Duration::from_millis(700)
            && line_seen.elapsed() >= Duration::from_millis(350)
        {
            break;
        }
    }
    press(&mut keys, b"\r");
    wait_screen(&output, "You said yes", Duration::from_secs(15));

    let written = std::fs::read_to_string(&log).expect("the fixture log is readable");
    let answers: Vec<&str> = written
        .lines()
        .filter(|line| line.starts_with("answer"))
        .collect();
    assert_eq!(answers.len(), 1, "one answer is written, log:\n{written}");
    assert_eq!(
        answers[0],
        format!(
            "answer --scope once --hold 10 --repo {} -- {ITEM} approve",
            repo.display()
        )
    );

    // The first press draws the exit hint, and the second one leaves.
    press(&mut keys, b"\x04");
    press(&mut keys, b"\x04");
    let started = Instant::now();
    let status = loop {
        match running.child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) => {}
            Err(error) => panic!("waiting for the screen failed: {error}"),
        }
        assert!(
            started.elapsed() < Duration::from_secs(10),
            "the screen did not exit after Ctrl+D"
        );
        std::thread::sleep(POLL);
    };
    assert_eq!(status.code(), Some(0), "the screen exits cleanly");

    let _ = reader.join();
    drop(keys);
}

/// Proves Ctrl+T reaches the screen as the byte a terminal sends for it: the live view opens and
/// draws the steps of the run, and a lone Escape gives the page back.
#[test]
fn ctrl_t_opens_the_live_view_and_escape_closes_it() {
    let dir = case_dir("live");
    std::fs::write(dir.join(SCENARIO_FILE), "follow-hold").expect("the scenario is written");
    let mut session = start_screen(&dir);
    let output = Arc::clone(&session.output);
    let limit = Duration::from_secs(15);
    let page =
        |rows: &[String]| holds(rows, "? digest +1 needs you") && !row_holds(rows, 0, "LIVE");
    wait_screen_from(&output, 0, COLS, ROWS, "the page", limit, page);

    press(&mut session.keys, b"\x14");
    let steps = |rows: &[String]| {
        row_holds(rows, 0, "LIVE    archive")
            && row_holds(rows, ROWS - 2, " steps")
            && row_holds(rows, ROWS - 1, "Esc Back")
    };
    wait_screen_from(&output, 0, COLS, ROWS, "the live view", limit, steps);

    press(&mut session.keys, b"\x1b");
    wait_screen_from(&output, 0, COLS, ROWS, "the page again", limit, page);
    drop(quit_and_read(session));
}

/// Proves the encoded terminal keys and a mouse click reach the page on a real terminal:
/// Ctrl+Left and Ctrl+Right switch the shown bot between the open tabs and wrap, Ctrl+W deletes
/// the word before the caret while typing and closes the shown bot's tab outside typing, and a
/// click on a bot's row in the bots list shows that bot.
///
/// The page draws no tab strip any more, so the shown bot is read from the message box's own row
/// and the footer's first line, and the waiting count from the footer's cue. The close marks the
/// strip drew are gone with it, so the click moves to a row of the list that replaced the column.
#[test]
fn tabs_terminal_keys_and_click_reach_the_page() {
    let dir = case_dir("tabs");
    // Mono draws the list's pick mark and the page's words without colours, so the byte reader
    // sees both whatever look the screen chose.
    let mut session = start_screen_with(&dir, COLS, ROWS, &["--mono"]);
    let output = Arc::clone(&session.output);
    let limit = Duration::from_secs(15);

    // The screen opens on archive's page: the message box is empty, and the footer names the shown
    // bot and the bots that wait.
    wait_screen_from(
        &output,
        0,
        COLS,
        ROWS,
        "archive's page at start",
        limit,
        |rows| empty_box_of(rows, "archive") && holds(rows, "? digest +1 needs you"),
    );

    // Tab opens the bots list over the whole terminal, its pick on the shown bot. Down steps the
    // pick to the next bot in the list's order, wrapping from the last row to the first, so from
    // archive one Down reaches digest, and Enter shows digest with the message box focused.
    press(&mut session.keys, b"\t");
    wait_screen_from(
        &output,
        0,
        COLS,
        ROWS,
        "the list holding the keys",
        limit,
        |rows| holds(rows, "Esc close") && holds(rows, "2 need you"),
    );
    press(&mut session.keys, b"\x1b[B");
    wait_screen_from(
        &output,
        0,
        COLS,
        ROWS,
        "the pick on digest",
        limit,
        |rows| {
            rows.iter()
                .any(|row| row.starts_with('\u{203a}') && row.contains("digest"))
        },
    );
    press(&mut session.keys, b"\r");
    wait_screen_from(
        &output,
        0,
        COLS,
        ROWS,
        "digest shown by Enter",
        limit,
        |rows| holds(rows, "\u{276f} Answer digest"),
    );
    wait_cursor(
        &output,
        COLS,
        ROWS,
        true,
        "the box focused on digest's page",
        limit,
    );

    // Ctrl+Left steps back to archive, Ctrl+Right steps forward to digest and one more wraps to
    // archive. Each switch redraws the message box's row, so each wait reads the bot the box
    // names now, never a word an earlier frame already drew.
    press(&mut session.keys, b"\x1b[1;5D");
    wait_screen_from(
        &output,
        0,
        COLS,
        ROWS,
        "archive shown after Ctrl+Left",
        limit,
        |rows| empty_box_of(rows, "archive"),
    );
    press(&mut session.keys, b"\x1b[1;5C");
    wait_screen_from(
        &output,
        0,
        COLS,
        ROWS,
        "digest shown after Ctrl+Right",
        limit,
        |rows| holds(rows, "\u{276f} Answer digest"),
    );
    press(&mut session.keys, b"\x1b[1;5C");
    wait_screen_from(
        &output,
        0,
        COLS,
        ROWS,
        "archive shown again after the wrap",
        limit,
        |rows| empty_box_of(rows, "archive"),
    );

    // While the message box is typing, Ctrl+W deletes the word before the caret and closes no
    // tab: the draft loses its last word and the footer still names the same bot.
    press(&mut session.keys, b"foo bar");
    wait_screen_from(&output, 0, COLS, ROWS, "the typed draft", limit, |rows| {
        rows.iter()
            .any(|row| row.contains('\u{276f}') && row.contains("foo bar"))
    });
    press(&mut session.keys, b"\x17");
    let rows = wait_screen_from(
        &output,
        0,
        COLS,
        ROWS,
        "the last word deleted",
        limit,
        |rows| {
            rows.iter().any(|row| {
                row.contains('\u{276f}') && row.contains("foo") && !row.contains("foo bar")
            })
        },
    );
    assert!(
        row_holds(&rows, ROWS - 2, "archive"),
        "Ctrl+W while typing moved the page off archive:\n{}",
        rows.join("\n")
    );

    // Esc gives the keys back to the page, and Ctrl+W outside typing closes the shown bot's tab,
    // whose neighbour's page takes over.
    press(&mut session.keys, b"\x1b");
    wait_cursor(&output, COLS, ROWS, false, "the page after Esc", limit);
    press(&mut session.keys, b"\x17");
    wait_screen_from(
        &output,
        0,
        COLS,
        ROWS,
        "digest shown after archive's tab closed",
        limit,
        |rows| holds(rows, "\u{276f} Answer digest") && row_holds(rows, ROWS - 2, "digest"),
    );

    // The neighbour's page comes back as it was left, box focused or not, so Esc returns the keys
    // to the page before the last tab is closed, and closing it leaves the choose-a-bot page.
    if cursor_shown(&after(&output, 0)) {
        press(&mut session.keys, b"\x1b");
        wait_cursor(
            &output,
            COLS,
            ROWS,
            false,
            "the page at rest on digest",
            limit,
        );
    }
    press(&mut session.keys, b"\x17");
    wait_screen_from(
        &output,
        0,
        COLS,
        ROWS,
        "the choose-a-bot page after the last tab closed",
        limit,
        |rows| holds(rows, "No bot chosen"),
    );

    // A click on a bot's row in the list shows that bot and closes the list: the click target the
    // page offers now that it draws no strip with close marks.
    press(&mut session.keys, b"\t");
    wait_screen_from(
        &output,
        0,
        COLS,
        ROWS,
        "the list over the choose-a-bot page",
        limit,
        |rows| holds(rows, "Esc close"),
    );
    let bytes = after(&output, 0);
    let rows = screen_at(&bytes, COLS, ROWS);
    let y = rows
        .iter()
        .position(|row| row.contains("digest"))
        .unwrap_or_else(|| panic!("the list names no digest: {rows:#?}"));
    let at = rows[y].find("digest").expect("the row holds digest");
    let column = rows[y][..at].chars().count() + 1;
    let click = format!("\x1b[<0;{column};{}M\x1b[<0;{column};{}m", y + 1, y + 1);
    press(&mut session.keys, click.as_bytes());
    wait_screen_from(
        &output,
        0,
        COLS,
        ROWS,
        "digest shown by the click",
        limit,
        |rows| holds(rows, "\u{276f} Answer digest") && !holds(rows, "Esc close"),
    );

    drop(quit_and_read(session));
}

/// Proves the screen saves the terminal title, names itself before the first read, names the
/// waiting count in it and restores it.
#[test]
fn ui_16_the_title_names_the_waiting_count_and_exit_restores_it() {
    let dir = case_dir("title");

    let mut session = start_screen(&dir);

    let open = fixture_open_items();
    assert!(
        open >= 1,
        "the fixture lists an open item, so the title names a count"
    );
    // The footer's waiting cue names the bots that wait, which only the inbox read can say, and
    // the title counts the same read, so waiting for the cue proves the title was written before
    // the quit.
    wait_screen(
        &session.output,
        "? digest +1 needs you",
        Duration::from_secs(15),
    );
    // The first press draws the exit hint, and the second one leaves.
    press(&mut session.keys, b"\x04");
    press(&mut session.keys, b"\x04");
    let started = Instant::now();
    let status = loop {
        match session.running.child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) => {}
            Err(error) => panic!("waiting for the screen failed: {error}"),
        }
        assert!(
            started.elapsed() < Duration::from_secs(10),
            "the screen did not exit after Ctrl+D"
        );
        std::thread::sleep(POLL);
    };
    assert_eq!(status.code(), Some(0), "the screen exits cleanly");

    let _ = session.reader.join();
    let bytes = session
        .output
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone();

    let title = format!("\x1b]2;! {open} waiting - bots\x1b\\");
    let saved = find(&bytes, b"\x1b[22;0t").expect("the title is saved on entry");
    let start = find(&bytes, b"\x1b]2;bots\x1b\\").unwrap_or_else(|| {
        panic!(
            "the title never named the screen before the first read. Captured bytes:\n{}",
            String::from_utf8_lossy(&bytes)
        )
    });
    let named = find(&bytes, title.as_bytes()).unwrap_or_else(|| {
        panic!(
            "the title never read {title:?}. Captured bytes:\n{}",
            String::from_utf8_lossy(&bytes)
        )
    });
    let restored = find(&bytes, b"\x1b[23;0t").expect("the title is restored on exit");
    assert!(saved < start, "the title is saved before it is set");
    assert!(
        start < named,
        "the screen names itself before the first read names the count"
    );
    assert!(named < restored, "the title is restored after it is set");
}

/// Proves the binary wires the notifier from its environment: under `--bell` on a listed terminal
/// outside tmux, a refresh that raises the open count writes one OSC 9 notification naming it.
#[test]
fn tx_01_the_binary_posts_osc9_on_a_listed_terminal_when_a_refresh_raises_the_count() {
    let dir = case_dir("osc9");

    let open = fixture_open_items();
    assert!(
        open >= 2,
        "the fixture lists two open items, so holding one back still leaves a count to rise from"
    );
    let mut session = start_screen_env(
        &dir,
        COLS,
        ROWS,
        &["--bell"],
        &[("TERM_PROGRAM", "iTerm.app")],
        write_held_shim,
    );
    // The footer's cue names the bots that wait, so its exact shape proves the first read landed
    // with one item held back: with the first open item held back only digest waits, and the cue
    // names digest alone, without the `+1` a second waiting bot would add behind it.
    wait_screen(
        &session.output,
        "? digest needs you",
        Duration::from_secs(15),
    );
    let offset = written(&session.output);
    std::fs::write(dir.join(SHOWN_MARKER), b"").expect("the marker is written");
    press(&mut session.keys, b"r");
    // The notice names the item the held read kept back, by its bot and its question.
    let tail = wait_bytes(&session.output, offset, b" asks: ", Duration::from_secs(15));
    assert!(
        find(&tail, b"\x1b]9;bots: ").is_some(),
        "the notice names the item it rings for: {:?}",
        String::from_utf8_lossy(&tail)
    );
    // A `TMUX` inherited from the shell that runs the suite would wrap the sequence for tmux.
    assert!(
        find(&tail, b"\x1bPtmux;").is_none(),
        "outside tmux the sequence is not wrapped: {:?}",
        String::from_utf8_lossy(&tail)
    );

    drop(session);
}

/// Proves Ctrl+Z hands the terminal back: a screen running as a job of an interactive shell stops
/// through the shell's own job control, leaves the alternate screen and draws the page whole again
/// on a continue.
#[test]
fn ui_32_ctrl_z_stops_the_screen_and_a_continue_redraws_it() {
    let dir = case_dir("suspend");

    let repo = dir.join("repo");
    let tree = dir.join("tree");
    let line = format!(
        "'{}' --repo '{}' --skilled-tree '{}'\n",
        env!("CARGO_BIN_EXE_bots-ui"),
        repo.display(),
        tree.display(),
    );
    suspend_the_job_and_continue_it(&dir, &line, true);
}

/// The screen, with the interposer in front of crossterm, stops on Ctrl+Z
/// and hands the terminal to the shell, which reads the `fg` typed at its prompt, and after the
/// continue the keys reach the screen through the interposer again.
#[test]
fn interposer_ctrl_z_stops_and_continues_the_screen() {
    let dir = case_dir("interposer-suspend");
    let repo = dir.join("repo");
    let tree = dir.join("tree");
    let line = format!(
        "COLORTERM= NO_COLOR= '{}' --repo '{}' --skilled-tree '{}'\n",
        env!("CARGO_BIN_EXE_bots-ui"),
        repo.display(),
        tree.display(),
    );
    suspend_the_job_and_continue_it(&dir, &line, true);
}

/// Proves a terminal that never answers a cursor position request still gets the whole frame back
/// after a continue, because the repaint asks the terminal nothing.
#[test]
fn ui_32_a_terminal_that_never_answers_still_gets_its_frame_back() {
    let dir = case_dir("silent");

    let repo = dir.join("repo");
    let tree = dir.join("tree");
    let line = format!(
        "'{}' --repo '{}' --skilled-tree '{}'\n",
        env!("CARGO_BIN_EXE_bots-ui"),
        repo.display(),
        tree.display(),
    );
    suspend_the_job_and_continue_it(&dir, &line, false);
}

/// Proves Ctrl+Z stops the screen's whole process group, so a launcher parent that shares the
/// group stops with it and the shell gets the terminal back.
///
/// A parent in the screen's group stands in for the node launcher. The typed line runs the screen
/// under `sh -c` and its trailing `:` keeps `sh` from replacing itself with the screen, so `sh`
/// stays that parent in the same group.
#[test]
fn ui_32_ctrl_z_stops_a_launcher_parent_with_the_screen() {
    let dir = case_dir("launcher");

    let repo = dir.join("repo");
    let tree = dir.join("tree");
    let screen = format!(
        "'{}' --repo '{}' --skilled-tree '{}'",
        env!("CARGO_BIN_EXE_bots-ui"),
        repo.display(),
        tree.display(),
    );
    // The outer quotes are single, so every quote the screen's own line holds is closed, escaped
    // and opened again, and `sh` reads back the same command line.
    let quoted = screen.replace('\'', r"'\''");
    let line = format!("sh -c '{quoted}; :'\n");
    suspend_the_job_and_continue_it(&dir, &line, true);
}

/// Proves a screen that leads its own session keeps running after Ctrl+Z, because no shell holds
/// job control over it and a stop nothing could continue would freeze the screen.
#[test]
fn ui_32_an_orphaned_screen_keeps_running_after_ctrl_z() {
    let dir = case_dir("orphan");

    let mut session = start_screen(&dir);
    let pid = session.running.child.id() as libc::pid_t;
    let stop = Arc::new(AtomicBool::new(false));
    let answering = answer_cursor_requests(
        &session.output,
        &session.keys,
        &stop,
        Duration::from_secs(60),
    );

    // The footer's waiting cue comes from the inbox read, so waiting for it proves the first
    // frame landed.
    wait_inbox_count(&session.output, Duration::from_secs(15));
    press(&mut session.keys, &[0x1a]);
    // The status row carries the screen's own word that it found no shell to stop to, so waiting
    // for it proves the press was handled before the process is inspected.
    wait_screen(
        &session.output,
        "no shell to suspend to",
        Duration::from_secs(10),
    );

    let mut status = 0;
    // SAFETY: `status` is a live integer and `pid` is the child this test spawned, so the call
    // writes only into `status` and reaps nothing while the child runs.
    let waited = unsafe { libc::waitpid(pid, &mut status, libc::WNOHANG | libc::WUNTRACED) };
    assert_eq!(
        waited, 0,
        "the screen stopped or exited although no shell could continue it, status {status}"
    );

    // The first press draws the exit hint, and the second one leaves.
    press(&mut session.keys, b"\x04");
    std::thread::sleep(Duration::from_millis(200));
    press(&mut session.keys, b"\x04");
    let started = Instant::now();
    while !session.reader.is_finished() {
        assert!(
            started.elapsed() < Duration::from_secs(10),
            "the screen did not exit after Ctrl+D"
        );
        std::thread::sleep(POLL);
    }
    let _ = session.reader.join();
    stop.store(true, Ordering::SeqCst);
    let _ = answering.join();
}

/// Proves `Ctrl+J` reaches the screen as its own key: in raw mode the terminal sends byte 0x0A and
/// the key map reads that byte as `Ctrl+J`, so the key types a second draft row instead of sending
/// the first one.
#[test]
fn ui_19_ctrl_j_reaches_the_screen_as_its_own_key() {
    let dir = case_dir("ctrl-j");
    let log = dir.join("argv.log");

    let mut session = start_screen(&dir);

    // The footer's waiting cue comes from the inbox read, so waiting for it proves the first
    // frame landed and the inbox read named the bots the page picks from.
    wait_inbox_count(&session.output, Duration::from_secs(15));
    // The screen chose the first bot, archive, at start-up, so hello, the bot whose transcript the
    // fixture prints, is shown through its waiting question.
    show_hello(&session.output, &mut session.keys, COLS, ROWS);
    press(&mut session.keys, b"\r");
    wait_cursor(
        &session.output,
        COLS,
        ROWS,
        true,
        "the composer's caret on hello's page",
        Duration::from_secs(10),
    );

    // The three bytes are the one key, a line feed and the next character. A line feed read as
    // Enter would send "a" and clear the draft, so the two rows would never be drawn.
    press(&mut session.keys, b"a");
    press(&mut session.keys, b"\n");
    press(&mut session.keys, b"b");
    wait_draft_rows(&session.output, "a", "b", Duration::from_secs(10));

    let logged = std::fs::read_to_string(&log).unwrap_or_default();
    let sent: Vec<&str> = logged
        .lines()
        .filter(|line| line.contains("chat --message"))
        .collect();
    assert!(
        sent.is_empty(),
        "Ctrl+J sent a message instead of typing a line feed: {sent:?}"
    );

    // The first press draws the exit hint, and the second one leaves.
    press(&mut session.keys, b"\x04");
    std::thread::sleep(Duration::from_millis(200));
    press(&mut session.keys, b"\x04");
    let started = Instant::now();
    while !session.reader.is_finished() {
        assert!(
            started.elapsed() < Duration::from_secs(10),
            "the screen did not exit after Ctrl+D"
        );
        std::thread::sleep(POLL);
    }
    let _ = session.reader.join();
}

/// Proves `--version` still exits cleanly when nothing is left to read its output.
///
/// The reader is dropped before the child starts, so the child's one write finds no reader and
/// fails. A version request that panics on that failure exits 101 rather than 0.
#[test]
fn version_exits_cleanly_when_the_reader_is_gone() {
    let (reader, writer) = std::io::pipe().expect("the pipe opens");
    drop(reader);

    let status = Command::new(env!("CARGO_BIN_EXE_bots-ui"))
        .arg("--version")
        .stdout(Stdio::from(writer))
        .status()
        .expect("the version request runs");

    assert_eq!(status.code(), Some(0), "the version request exits cleanly");
}

/// How long the screen may take to quit after its terminal hangs up or a signal arrives.
const HANGUP_LIMIT: Duration = Duration::from_secs(3);

/// A screen running on a pseudo-terminal whose master one holder thread owns alone.
struct HeldScreen {
    /// The child the test drives.
    running: Running,
    /// Everything the terminal wrote.
    output: Arc<Mutex<Vec<u8>>>,
    /// Set when the test wants the holder to end, which closes the master.
    stop: Arc<AtomicBool>,
    /// The thread that owns the master and answers the screen's cursor requests.
    holder: std::thread::JoinHandle<()>,
}

/// Starts the screen on a pseudo-terminal over the fixture CLI and returns what drives it.
///
/// The master has one holder and no other copy, so ending the holder thread hangs the terminal
/// up the way a closed terminal does. The temp folder, the shim, the pseudo-terminal and the
/// holder thread are all set up here, so a test only waits for a frame and then hangs up.
///
/// `stderr_on_terminal` puts stderr on the pseudo-terminal too, so a case can prove nothing
/// written on the way out panics on the hung-up terminal. `own_session` gives the child a session
/// of its own with the slave as its controlling terminal, so the kernel sends the hang-up signal
/// itself. A child left in the test's own session takes no signal from the hang-up, so only the
/// screen's own watch on its input can end it.
fn start_held_screen(dir: &Path, stderr_on_terminal: bool, own_session: bool) -> HeldScreen {
    let tree = dir.join("tree");
    let repo = dir.join("repo");
    std::fs::create_dir_all(&repo).expect("the repo folder is created");
    let log = dir.join("argv.log");
    write_shim(&tree.join(".skilled/bin/bots.cjs"), &log);

    let (master, slave) = open_pty();
    // The master must have one holder only, so no child may inherit a copy that would keep the
    // terminal from hanging up when the holder closes it.
    // SAFETY: `master` is the descriptor `open_pty` just returned and `F_SETFD` only sets its
    // close-on-exec flag.
    let flagged = unsafe { libc::fcntl(master, libc::F_SETFD, libc::FD_CLOEXEC) };
    assert_eq!(
        flagged,
        0,
        "setting close-on-exec on the pseudo-terminal master failed: {}",
        std::io::Error::last_os_error()
    );
    set_size(slave);

    let mut command = Command::new(env!("CARGO_BIN_EXE_bots-ui"));
    command.arg("--repo").arg(&repo);
    command.arg("--skilled-tree").arg(&tree);
    // No case may read the settings of the person who runs the suite.
    command.env("XDG_CONFIG_HOME", tree.join("config"));
    command.env("TERM", "xterm-256color");
    command.stdin(slave_stdio(slave));
    command.stdout(slave_stdio(slave));
    // Stderr is not the terminal unless a case asks for it, so a write on the way out cannot
    // panic on the hung-up terminal and change the exit code a case reads.
    if stderr_on_terminal {
        command.stderr(slave_stdio(slave));
    } else {
        command.stderr(Stdio::null());
    }
    if own_session {
        // SAFETY: the closure runs in the child between `fork` and `exec`, and it only makes the
        // two async-signal-safe calls that give the child the slave as its controlling terminal.
        unsafe {
            command.pre_exec(|| {
                if libc::setsid() < 0 {
                    return Err(std::io::Error::last_os_error());
                }
                if libc::ioctl(0, libc::TIOCSCTTY as _, 0) < 0 {
                    return Err(std::io::Error::last_os_error());
                }
                Ok(())
            });
        }
    }
    let child = command.spawn().expect("the screen starts");
    let running = Running { child };
    // SAFETY: `slave` is the parent's own copy and the child holds its own duplicates, so
    // closing it here only lets the master read end when the child exits.
    unsafe {
        libc::close(slave);
    }

    let output = Arc::new(Mutex::new(Vec::new()));
    let stop = Arc::new(AtomicBool::new(false));
    // SAFETY: `master` is the descriptor `open_pty` returned and the holder thread is its only
    // owner.
    let mut file = unsafe { File::from_raw_fd(master) };
    let holder = {
        let output = Arc::clone(&output);
        let stop = Arc::clone(&stop);
        std::thread::spawn(move || {
            let mut chunk = [0u8; 4096];
            let mut answered = 0usize;
            'holder: loop {
                if stop.load(Ordering::SeqCst) {
                    break;
                }
                let mut polled = libc::pollfd {
                    fd: master,
                    events: libc::POLLIN,
                    revents: 0,
                };
                // SAFETY: `polled` is one live `pollfd` and the call reads and writes only it.
                let ready = unsafe { libc::poll(&mut polled, 1, 50) };
                if ready < 0 {
                    break;
                }
                if polled.revents != 0 {
                    match file.read(&mut chunk) {
                        Ok(0) => break,
                        Ok(read) => {
                            let mut bytes = output
                                .lock()
                                .unwrap_or_else(|poisoned| poisoned.into_inner());
                            bytes.extend_from_slice(&chunk[..read]);
                        }
                        Err(_) => break,
                    }
                }
                let requests = {
                    let bytes = output
                        .lock()
                        .unwrap_or_else(|poisoned| poisoned.into_inner());
                    count(&bytes, b"\x1b[6n")
                };
                while answered < requests {
                    if file.write_all(b"\x1b[1;1R").is_err() || file.flush().is_err() {
                        break 'holder;
                    }
                    answered += 1;
                }
            }
        })
    };

    HeldScreen {
        running,
        output,
        stop,
        holder,
    }
}

/// Waits until the screen exits, and returns its status, or `None` when `limit` passes first.
fn wait_exit(running: &mut Running, limit: Duration) -> Option<ExitStatus> {
    let started = Instant::now();
    loop {
        match running.child.try_wait() {
            Ok(Some(status)) => return Some(status),
            Ok(None) => {}
            Err(error) => panic!("waiting for the screen failed: {error}"),
        }
        if started.elapsed() >= limit {
            return None;
        }
        std::thread::sleep(POLL);
    }
}

/// Kills the screen and fails the test, so the test never leaves a spinning screen behind and
/// never hangs the suite.
fn kill_and_fail(running: &mut Running, what: &str) -> ! {
    // SAFETY: `running.child.id()` is the pid of the child this test spawned and `SIGKILL` only
    // ends that process.
    unsafe {
        libc::kill(running.child.id() as libc::pid_t, libc::SIGKILL);
    }
    let _ = running.child.wait();
    panic!("the screen was still running {HANGUP_LIMIT:?} after {what} and was killed");
}

/// Proves the screen quits by itself within three seconds once its terminal hangs up, with no
/// SIGTERM needed.
#[test]
fn hangup_the_screen_exits_when_its_terminal_hangs_up() {
    let dir = case_dir("hangup");

    let mut held = start_held_screen(&dir, false, true);

    // The strip's count of what waits comes from the inbox read, so the first frame has landed.
    wait_inbox_count(&held.output, Duration::from_secs(15));

    // The start-up reads must land before the hang-up, so no late reply fails a draw on the dead
    // terminal, and the next poll is five seconds away.
    std::thread::sleep(Duration::from_secs(1));

    // The holder owned the only copy of the master, so ending it closes the master and the
    // kernel hangs the terminal up.
    held.stop.store(true, Ordering::SeqCst);
    held.holder.join().expect("the holder thread ends");

    let Some(status) = wait_exit(&mut held.running, HANGUP_LIMIT) else {
        kill_and_fail(&mut held.running, "its terminal hung up")
    };
    assert_eq!(
        status.code(),
        Some(128 + libc::SIGHUP),
        "the screen quits through the hang-up signal"
    );
}

/// Proves a SIGTERM still ends the screen while its terminal stays open.
#[test]
fn hangup_a_sigterm_with_the_terminal_open_still_ends_the_screen() {
    let dir = case_dir("sigterm");

    let mut held = start_held_screen(&dir, false, true);

    // The strip's count of what waits comes from the inbox read, so the first frame has landed.
    wait_inbox_count(&held.output, Duration::from_secs(15));

    // SAFETY: `held.running.child.id()` is the pid of the child this test spawned and `SIGTERM`
    // only asks that process to end.
    let sent = unsafe { libc::kill(held.running.child.id() as libc::pid_t, libc::SIGTERM) };
    assert_eq!(
        sent,
        0,
        "the SIGTERM is sent: {}",
        std::io::Error::last_os_error()
    );

    let Some(status) = wait_exit(&mut held.running, HANGUP_LIMIT) else {
        kill_and_fail(&mut held.running, "a SIGTERM")
    };
    assert_eq!(
        status.code(),
        Some(128 + libc::SIGTERM),
        "the screen quits with the signal's code"
    );

    held.stop.store(true, Ordering::SeqCst);
    held.holder.join().expect("the holder thread ends");
}

/// Proves a hang-up still ends the screen with the hang-up signal's code when stderr is the
/// hung-up terminal too, so no write on the way out panics and turns the code into 101.
#[test]
fn hangup_with_stderr_on_the_terminal_still_quits_with_the_hangup_code() {
    let dir = case_dir("hangup-stderr");

    let mut held = start_held_screen(&dir, true, true);

    // The strip's count of what waits comes from the inbox read, so the first frame has landed.
    wait_inbox_count(&held.output, Duration::from_secs(15));

    // The start-up reads must land before the hang-up, so no late reply fails a draw on the dead
    // terminal, and the next poll is five seconds away.
    std::thread::sleep(Duration::from_secs(1));

    // The holder owned the only copy of the master, so ending it closes the master and the
    // kernel hangs the terminal up.
    held.stop.store(true, Ordering::SeqCst);
    held.holder.join().expect("the holder thread ends");

    let Some(status) = wait_exit(&mut held.running, HANGUP_LIMIT) else {
        kill_and_fail(&mut held.running, "its terminal hung up")
    };
    assert_eq!(
        status.code(),
        Some(128 + libc::SIGHUP),
        "the screen quits through the hang-up signal, not through a panic on the dead terminal"
    );
}

/// Proves a closed terminal ends the screen with the hang-up code even when the kernel sends no
/// signal, because the child keeps the test's own session and only the screen's own watch sees it.
#[test]
fn pf_01_a_closed_terminal_without_a_signal_ends_the_screen() {
    let dir = case_dir("closed");

    let mut held = start_held_screen(&dir, false, false);

    // The strip's count of what waits comes from the inbox read, so the first frame has landed.
    wait_inbox_count(&held.output, Duration::from_secs(15));

    // The start-up reads must land before the hang-up, so no late reply fails a draw on the dead
    // terminal.
    std::thread::sleep(Duration::from_secs(1));

    // The holder owned the only copy of the master, so ending it closes the master and the
    // terminal hangs up with no signal, because the child never left the test's own session.
    held.stop.store(true, Ordering::SeqCst);
    held.holder.join().expect("the holder thread ends");

    let Some(status) = wait_exit(&mut held.running, HANGUP_LIMIT) else {
        kill_and_fail(&mut held.running, "its terminal closed without a signal")
    };
    assert_eq!(
        status.code(),
        Some(128 + libc::SIGHUP),
        "the screen quits through its own hang-up watch"
    );
}

/// Proves every byte the Orca phone app's key rail sends reaches the action the operator needs with
/// the screen running in the phone's own 46 by 36 terminal.
///
/// The rail is drawn by the phone, so a key the screen stops binding is a button that still looks
/// live and does nothing at all. Each sequence is pressed through a real pseudo-terminal and the
/// screen has to show its effect before the next one is sent, so a press that lost its action fails
/// here instead of on a phone.
#[test]
fn vr_16_phone_rail_bytes_reach_every_action() {
    let dir = case_dir("phone");

    // The ruled dark page names the picked row by a band this byte reader cannot see, so the case
    // draws without colour, where the row stands in reverse video, and every key binds as it does
    // in colour.
    let mut session = start_screen_with(&dir, PHONE_COLS, PHONE_ROWS, &["--mono"]);
    // The waits read the bytes through a handle of their own, so a press can hold the session while
    // the frame it caused is read.
    let output = Arc::clone(&session.output);

    // The start opens on the page, so the page holds the keys. The footer's cue comes from the inbox
    // read, so waiting for it beside the message box proves the first frame landed whole at the
    // phone's size. It names the first bot where the key name of the system leaves room for that, and
    // only counts the bots where it does not. Tab opens the bots list over the whole terminal, and
    // the list's own hint row names the keys it holds.
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the first frame at the phone's size",
        PHONE_LIMIT,
        |rows| {
            composer_row(rows)
                && rows
                    .iter()
                    .any(|row| row.contains("need you") || row.contains("needs you"))
        },
    );
    press(&mut session.keys, b"\t");
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the bots list holding the keys after Tab",
        PHONE_LIMIT,
        |rows| holds(rows, "Esc close"),
    );

    // The two arrows walk the bots list, whose picked row draws its name in reverse video where no
    // band can draw, so the picked bot is what proves a press reached the list. Up and then Down
    // land back on the bot the walk left, and Down walks on until hello, the one bot whose
    // conversation the fixture prints, is picked.
    let first = wait_phone_bot(&output, "the list with a bot picked", PHONE_LIMIT, |bot| {
        bot.is_some()
    })
    .len();
    let _ = first;
    let first = active_bot(
        &output
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner()),
        PHONE_COLS,
        PHONE_ROWS,
    );
    press(&mut session.keys, b"\x1b[A");
    wait_phone_bot(&output, "another bot picked after Up", PHONE_LIMIT, |bot| {
        bot.is_some() && bot != first
    });
    press(&mut session.keys, b"\x1b[B");
    wait_phone_bot(
        &output,
        "the first bot picked again after Down",
        PHONE_LIMIT,
        |bot| bot == first,
    );
    let mut now = first;
    for _ in 0..4 {
        if now == Some("hello") {
            break;
        }
        let before = now;
        press(&mut session.keys, b"\x1b[B");
        let frame = wait_phone_bot(
            &output,
            "the next bot picked after Down",
            PHONE_LIMIT,
            |bot| bot.is_some() && bot != before,
        );
        let _ = frame;
        now = active_bot(
            &output
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner()),
            PHONE_COLS,
            PHONE_ROWS,
        );
    }
    assert_eq!(now, Some("hello"), "the list walk never picked hello");
    // At this width the footer's first line names the shown bot at its left, the folder and the
    // branch giving way to it, so that line proves which bot the page shows.
    let shown = |name: &'static str| move |rows: &[String]| rows[PHONE_ROWS - 2].starts_with(name);

    // The arrows move a pick that opens nothing until Enter, so the walk above left the shown bot
    // where it was. Enter opens the picked bot's page and gives its box the keys.
    press(&mut session.keys, b"\r");
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "hello's page opened by Enter",
        PHONE_LIMIT,
        |rows| holds(rows, "Answer hello") && shown("hello")(rows),
    );
    // Tab opens the list again over hello's page.
    press(&mut session.keys, b"\t");
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the list open over hello's page",
        PHONE_LIMIT,
        |rows| holds(rows, "Esc close"),
    );

    // Shift+Tab, which a terminal sends as CSI Z, reads as Tab and closes the list back onto the
    // page it opened over, giving the keys back to that bot's page.
    press(&mut session.keys, b"\x1b[Z");
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the page holding the keys after Shift+Tab",
        PHONE_LIMIT,
        |rows| holds(rows, "Answer hello") && shown("hello")(rows),
    );

    // The two paging keys page the transcript. Hello's conversation fits the phone's screen, so the
    // page stands as it was; a press that opened anything over it would show here. No read has
    // failed so far, and the footer's first line takes the status row's words while one stands, so
    // a failure any earlier press raised would draw its mark on that line and fail this wait.
    press(&mut session.keys, b"\x1b[5~");
    press(&mut session.keys, b"\x1b[6~");
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the paged page still whole with no list open",
        PHONE_LIMIT,
        |rows| {
            holds(rows, "Answer hello")
                && !holds(rows, "Needs you")
                && !row_holds(rows, PHONE_ROWS - 2, "\u{d7}")
        },
    );

    // Alt+N, sent as Esc then the letter, puts the shown bot's waiting question in front of the
    // reader as the question screen, and Esc leaves it again. The fixture's question expired by the
    // real clock, so the screen says so and offers no answer.
    press(&mut session.keys, b"\x1bn");
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the card after Alt+N",
        PHONE_LIMIT,
        |rows| {
            holds(rows, " asks ")
                && holds(rows, "EXPIRED")
                && holds(rows, "Nobody answered by")
                && input_row(rows).is_none()
        },
    );
    press(&mut session.keys, b"\x1b");
    // A lone Esc is one byte, so the pause keeps it out of the read that carries the next key, where
    // the parser would read the pair as Alt with that key.
    std::thread::sleep(Duration::from_millis(250));
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the page with the card left",
        PHONE_LIMIT,
        |rows| empty_box_of(rows, "hello"),
    );

    // A letter is text on the page: b starts a message to hello and opens no list of bots.
    press(&mut session.keys, b"b");
    let after_b = wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the letter starting a message to hello",
        PHONE_LIMIT,
        |rows| holds(rows, "\u{276f} b") && shown("hello")(rows),
    );
    assert!(
        !holds(&after_b, "Needs you"),
        "b opened the bots list: {after_b:#?}"
    );
    press(&mut session.keys, b"\x15");
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the clear key emptying the draft",
        PHONE_LIMIT,
        |rows| empty_box_of(rows, "hello"),
    );

    // Enter pressed while typing over a waiting question opens that question's card, so the box is
    // left with Esc first. Enter at rest then opens the message box, which stays empty while the
    // question is folded. The typed line, its last character removed and the draft the
    // clear key empties all land on the box's row, where the phone shows them.
    press(&mut session.keys, b"\x1b");
    std::thread::sleep(Duration::from_millis(250));
    wait_cursor(
        &output,
        PHONE_COLS,
        PHONE_ROWS,
        false,
        "the message box closed at rest",
        PHONE_LIMIT,
    );
    press(&mut session.keys, b"\r");
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the composer taking a line",
        PHONE_LIMIT,
        |rows| empty_box_of(rows, "hello"),
    );
    wait_cursor(
        &output,
        PHONE_COLS,
        PHONE_ROWS,
        true,
        "the composer's caret on hello's page",
        PHONE_LIMIT,
    );
    press(&mut session.keys, b"hi");
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the typed draft",
        PHONE_LIMIT,
        |rows| holds(rows, "❯ hi"),
    );
    press(&mut session.keys, b"\x7f");
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the draft with its last character removed",
        PHONE_LIMIT,
        |rows| holds(rows, "❯ h") && !holds(rows, "❯ hi"),
    );
    press(&mut session.keys, b"\x15");
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the draft cleared",
        PHONE_LIMIT,
        |rows| empty_box_of(rows, "hello"),
    );
    // A bracketed paste arrives as one event, so its five letters land in the draft together.
    press(&mut session.keys, b"\x1b[200~hello\x1b[201~");
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the pasted draft",
        PHONE_LIMIT,
        |rows| holds(rows, "❯ hello"),
    );
    press(&mut session.keys, b"\x1b");
    std::thread::sleep(Duration::from_millis(250));
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the composer at rest with the draft kept",
        PHONE_LIMIT,
        |rows| holds(rows, "❯ hello"),
    );
    wait_cursor(
        &output,
        PHONE_COLS,
        PHONE_ROWS,
        false,
        "the message box closed with the draft kept",
        PHONE_LIMIT,
    );

    // The redraw asks the terminal to clear and then draws the frame whole, so the bytes past that
    // clear have to hold the page on their own.
    let before = written(&output);
    press(&mut session.keys, &[0x0c]);
    let tail = wait_bytes(&output, before, CLEAR, PHONE_LIMIT);
    let cleared = before + find(&tail, CLEAR).expect("the tail holds the clear") + CLEAR.len();
    wait_screen_from(
        &output,
        cleared,
        PHONE_COLS,
        PHONE_ROWS,
        "the message row the redraw draws again",
        PHONE_LIMIT,
        |rows| holds(rows, "\u{276f} hello"),
    );
    // One bot besides the shown one waits, so the cue names it in the singular and reads
    // `needs you`; only a count of several waits reads `need you`.
    wait_screen_from(
        &output,
        cleared,
        PHONE_COLS,
        PHONE_ROWS,
        "the footer cue the redraw draws again",
        PHONE_LIMIT,
        |rows| row_holds(rows, PHONE_ROWS - 2, "needs you"),
    );

    // The first Ctrl+C draws the exit hint and the second one leaves. The chat draft is kept when the
    // composer closed, so the hint names the draft the second press would drop.
    press(&mut session.keys, &[0x03]);
    wait_screen_from(
        &output,
        0,
        PHONE_COLS,
        PHONE_ROWS,
        "the exit hint",
        PHONE_LIMIT,
        |rows| holds(rows, "Ctrl+C again drops draft"),
    );
    press(&mut session.keys, &[0x03]);
    let started = Instant::now();
    let status = loop {
        match session.running.child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) => {}
            Err(error) => panic!("waiting for the screen failed: {error}"),
        }
        assert!(
            started.elapsed() < Duration::from_secs(10),
            "the screen did not exit after the second Ctrl+C"
        );
        std::thread::sleep(POLL);
    };
    assert_eq!(status.code(), Some(0), "the screen exits cleanly");

    let _ = session.reader.join();
    drop(session.keys);
}

/// A screen whose stdout is a pipe draws in mono, so a frame written to a file or a pager holds
/// no colour, while the same screen on a terminal does colour its frame.
#[test]
fn tx_23_a_screen_whose_stdout_is_a_pipe_writes_no_colour() {
    let piped_dir = case_dir("tx23-piped");

    let piped = piped_screen_bytes(&piped_dir, true);
    assert!(
        !piped.is_empty(),
        "the piped screen wrote nothing, so an empty run proves nothing"
    );
    assert!(colour_sgr(&piped).is_empty(), "{:?}", colour_sgr(&piped));
    drop(piped_dir);

    let tty_dir = case_dir("tx23-tty");

    let tty = piped_screen_bytes(&tty_dir, false);
    // The same scan has to see colour on a terminal, or an empty result above would prove nothing.
    assert!(!colour_sgr(&tty).is_empty(), "{:?}", colour_sgr(&tty));
}

/// The screen asks for disambiguated keys on entry and gives them back on exit, and the sequences a
/// terminal sends for Shift+Enter, once granted the flags, and for Alt+Enter each add a line feed
/// to the draft and send nothing.
#[test]
fn tx_11_shift_enter_adds_a_line_feed_and_exit_pops_the_flags() {
    let dir = case_dir("shift-enter");
    let log = dir.join("argv.log");

    let mut session = start_screen(&dir);

    // The same path to the draft as the Ctrl+J case: hello's page through its waiting question,
    // and Enter starts typing.
    wait_inbox_count(&session.output, Duration::from_secs(15));
    show_hello(&session.output, &mut session.keys, COLS, ROWS);
    press(&mut session.keys, b"\r");
    wait_cursor(
        &session.output,
        COLS,
        ROWS,
        true,
        "the composer's caret on hello's page",
        Duration::from_secs(10),
    );

    // A terminal that grants the flags sends Shift+Enter as CSI 13;2u. Read as a plain Enter it
    // would send "a" and clear the draft, so the two rows would never be drawn.
    press(&mut session.keys, b"a");
    press(&mut session.keys, b"\x1b[13;2u");
    press(&mut session.keys, b"b");
    wait_draft_rows(&session.output, "a", "b", Duration::from_secs(10));

    // Every terminal sends Alt+Enter as ESC and a carriage return, the new-line key that needs no
    // flags. Ctrl+U clears the draft first, so the two rows can only come from this key.
    press(&mut session.keys, b"\x15");
    press(&mut session.keys, b"x");
    press(&mut session.keys, b"\x1b\r");
    press(&mut session.keys, b"y");
    wait_draft_rows(&session.output, "x", "y", Duration::from_secs(10));

    let logged = std::fs::read_to_string(&log).unwrap_or_default();
    let sent: Vec<&str> = logged
        .lines()
        .filter(|line| line.contains("chat --message"))
        .collect();
    assert!(
        sent.is_empty(),
        "Shift+Enter or Alt+Enter sent a message instead of typing a line feed: {sent:?}"
    );

    // The first press draws the exit hint, and the second one leaves.
    press(&mut session.keys, b"\x04");
    std::thread::sleep(Duration::from_millis(200));
    press(&mut session.keys, b"\x04");
    let started = Instant::now();
    while !session.reader.is_finished() {
        assert!(
            started.elapsed() < Duration::from_secs(10),
            "the screen did not exit after Ctrl+D"
        );
        std::thread::sleep(POLL);
    }
    let _ = session.reader.join();
    let bytes = session
        .output
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone();

    // The push asks for the disambiguate flag alone, and the pop after it gives the stack back.
    let pushed = find(&bytes, b"\x1b[>1u").unwrap_or_else(|| {
        panic!(
            "the screen never pushed the flags. Captured bytes:\n{}",
            String::from_utf8_lossy(&bytes)
        )
    });
    let popped = bytes
        .windows(5)
        .rposition(|window| window == b"\x1b[<1u")
        .unwrap_or_else(|| {
            panic!(
                "the screen never popped the flags. Captured bytes:\n{}",
                String::from_utf8_lossy(&bytes)
            )
        });
    assert!(
        pushed < popped,
        "the flags are popped after they are pushed"
    );
    assert_eq!(count(&bytes, b"\x1b[>1u"), count(&bytes, b"\x1b[<1u"));
}

/// The path of the terminal a running process has as its controlling terminal, read with `ps`.
fn controlling_tty(pid: u32) -> String {
    let out = Command::new("ps")
        .args(["-o", "tty=", "-p", &pid.to_string()])
        .output()
        .expect("ps runs");
    let name = String::from_utf8_lossy(&out.stdout).trim().to_string();
    assert!(!name.is_empty(), "ps named no terminal for {pid}");
    format!("/dev/{name}")
}

/// The path a running process's descriptor 0 names, read with `lsof`.
fn stdin_path(pid: u32) -> String {
    let out = Command::new("lsof")
        .args(["-a", "-p", &pid.to_string(), "-d", "0", "-Fn"])
        .output()
        .expect("lsof runs");
    String::from_utf8_lossy(&out.stdout)
        .lines()
        .find_map(|line| line.strip_prefix('n'))
        .unwrap_or_default()
        .to_string()
}

/// Moves the screen to the Chat composer on the `hello` bot and waits for it.
///
/// The page draws no key legend any more, so the wait for the box to hold the keys reads the
/// terminal's cursor: only a focused box draws the caret, and Enter on the page at rest focuses
/// it.
fn open_hello_composer(session: &mut Screen) {
    wait_inbox_count(&session.output, Duration::from_secs(15));
    show_hello(&session.output, &mut session.keys, COLS, ROWS);
    press(&mut session.keys, b"\r");
    wait_cursor(
        &session.output,
        COLS,
        ROWS,
        true,
        "the composer's caret on hello's page",
        Duration::from_secs(10),
    );
}

/// A fresh temp folder for one case, removed when the case ends whether it passes or panics. An
/// empty name gives the bare `bots-tui-pty-<pid>` folder the first smoke case has always used.
fn case_dir(name: &str) -> CaseDir {
    let pid = std::process::id();
    let dir = std::env::temp_dir().join(if name.is_empty() {
        format!("bots-tui-pty-{pid}")
    } else {
        format!("bots-tui-pty-{name}-{pid}")
    });
    if dir.exists() {
        std::fs::remove_dir_all(&dir).expect("the old temp folder is removed");
    }
    std::fs::create_dir_all(&dir).expect("the temp folder is created");
    CaseDir(dir)
}

/// One case's temp folder. It is declared before the screens the case starts, so they drop
/// first and the folder goes last, even when an assertion unwinds the case.
struct CaseDir(std::path::PathBuf);

impl std::ops::Deref for CaseDir {
    type Target = Path;

    fn deref(&self) -> &Path {
        &self.0
    }
}

impl Drop for CaseDir {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

/// The screen reads its keys through a pseudo-terminal in front of crossterm: its descriptor 0 is a
/// terminal other than the one it runs on, which stays its controlling terminal, whatever the
/// environment it starts under.
#[test]
fn interposer_puts_a_pseudo_terminal_on_stdin() {
    let dir = case_dir("interposer-stdin");
    let session = start_screen_env(&dir, COLS, ROWS, &[], &pinned_envs(), write_shim);
    wait_inbox_count(&session.output, Duration::from_secs(15));
    let pid = session.running.child.id();
    let real = controlling_tty(pid);
    let stdin = stdin_path(pid);
    assert!(
        stdin.starts_with("/dev/tty") || stdin.starts_with("/dev/pts/"),
        "descriptor 0 is no terminal: {stdin:?}"
    );
    assert_ne!(
        stdin, real,
        "descriptor 0 is still the real terminal, so no interposer stands in front of crossterm"
    );
    drop(quit_and_read(session));

    let plain = start_screen_env(&dir, COLS, ROWS, &[], &[], write_shim);
    wait_inbox_count(&plain.output, Duration::from_secs(15));
    let pid = plain.running.child.id();
    let stdin = stdin_path(pid);
    assert!(
        !stdin.is_empty() && stdin != controlling_tty(pid),
        "a screen started without the pinned environment reads the real terminal directly: {stdin:?}"
    );
    drop(quit_and_read(plain));
}

/// A report whose escape byte arrives alone, a few milliseconds before its rest, is still one
/// report: nothing of it is typed, and a lone Esc pressed on its own still leaves the composer.
#[test]
fn interposer_holds_a_report_cut_after_its_escape() {
    let dir = case_dir("interposer-split");
    // The screen lets a lone escape go after 15 ms, so a busy machine that sleeps longer than asked
    // cuts the report later than this case means to. Such a try proves nothing and starts again
    // with a new screen, while a report cut in time has to hold.
    let in_time = Duration::from_millis(10);
    let mut tries = 0;
    let mut session = loop {
        let mut session = start_screen_env(&dir, COLS, ROWS, &[], &pinned_envs(), write_shim);
        open_hello_composer(&mut session);
        let cut = Instant::now();
        press(&mut session.keys, b"\x1b");
        // A sleep of 3 ms lasts 17 ms on some machines, so the wait keeps the processor.
        while cut.elapsed() < Duration::from_millis(3) {
            std::hint::spin_loop();
        }
        press(&mut session.keys, b"[?997;2nxy");
        let gap = cut.elapsed();
        if gap <= in_time {
            break session;
        }
        tries += 1;
        assert!(
            tries < 10,
            "no report was cut in time, the last gap was {gap:?}"
        );
        drop(quit_and_read(session));
    };
    let rows = wait_screen(&session.output, "\u{276f} xy", Duration::from_secs(10));
    assert!(
        !rows
            .iter()
            .any(|row| row.contains("997") || row.contains("[?")),
        "a report was typed into the screen:\n{}",
        rows.join("\n")
    );
    press(&mut session.keys, b"\x1b");
    // The lone Esc leaves the focused box, which the hidden cursor proves: the page draws no key
    // legend any more, and only a focused box draws the caret.
    wait_cursor(
        &session.output,
        COLS,
        ROWS,
        false,
        "the page after the lone Esc",
        Duration::from_secs(10),
    );
    drop(quit_and_read(session));
}

/// A report cut after `ESC [ ? 9 9` whose rest comes a tenth of a second later, as a slow link or a
/// terminal multiplexer can deliver it, is still one report: nothing of it is typed and the keys
/// after it land as typed.
#[test]
fn interposer_holds_a_report_split_for_a_tenth_of_a_second() {
    let dir = case_dir("interposer-slow-split");
    let mut session = start_screen_env(&dir, COLS, ROWS, &[], &pinned_envs(), write_shim);
    open_hello_composer(&mut session);
    press(&mut session.keys, b"\x1b[?99");
    std::thread::sleep(Duration::from_millis(100));
    press(&mut session.keys, b"7;2njk");
    let rows = wait_screen(&session.output, "\u{276f} jk", Duration::from_secs(10));
    assert!(
        !rows
            .iter()
            .any(|row| row.contains("997") || row.contains("[?")),
        "a report was typed into the screen:\n{}",
        rows.join("\n")
    );
    drop(quit_and_read(session));
}

/// The screen never turns the colour-scheme reports on, but a report that reaches it anyway costs
/// no key: the keys after it land as typed and the screen still quits on `Ctrl+D`.
#[test]
fn an_unasked_report_loses_no_key() {
    let dir = case_dir("interposer-unasked");
    let mut session = start_screen_env(&dir, COLS, ROWS, &[], &[], write_shim);
    open_hello_composer(&mut session);
    press(&mut session.keys, b"\x1b[?997;2nab");
    let rows = wait_screen(&session.output, "\u{276f} ab", Duration::from_secs(10));
    assert!(
        !rows.iter().any(|row| row.contains("997")),
        "a report was typed into the screen:\n{}",
        rows.join("\n")
    );
    drop(quit_and_read(session));
}

/// A bracketed paste whose text holds escape sequences, a report among them, reaches the screen as
/// one paste: the frame keeps its colours, the paste's plain text lands in the draft and the key
/// typed after it lands too.
#[test]
fn interposer_passes_a_paste_with_escapes_whole() {
    let dir = case_dir("interposer-paste");
    let mut session = start_screen_env(&dir, COLS, ROWS, &[], &pinned_envs(), write_shim);
    open_hello_composer(&mut session);
    let from = wait_complete_frame(&session.output, 0, "Three merges", Duration::from_secs(10));
    let dark = {
        let bytes = session
            .output
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        bytes[..from].to_vec()
    };
    press(
        &mut session.keys,
        b"\x1b[200~one\x1b[?997;2ntwo\x1b[Bthree\x1b[201~z",
    );
    let end = wait_complete_frame(&session.output, from, "threez", Duration::from_secs(10));
    let drawn = {
        let bytes = session
            .output
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        bytes[..end].to_vec()
    };
    let rows = screen(&drawn);
    let draft = rows
        .iter()
        .find(|row| row.contains("three"))
        .cloned()
        .unwrap_or_default();
    assert!(
        draft.contains("one") && draft.contains("two") && draft.contains("z"),
        "the paste or the key after it did not land whole: {draft:?}"
    );
    let colours = colour_sgr(&drawn[from..]);
    let dark_colours = colour_sgr(&dark);
    assert!(
        colours.iter().all(|colour| dark_colours.contains(colour)),
        "a report inside a paste changed the frame's colours"
    );
    drop(quit_and_read(session));
}

/// `Ctrl+G` on the screen hands the real terminal to the editor as its stdin: the editor
/// reads every byte typed while it runs from descriptor 0, holds no descriptor of any other
/// terminal, and once it is gone the screen takes keys again with none lost.
#[test]
fn interposer_hands_the_real_terminal_to_the_editor() {
    let dir = case_dir("interposer-editor");
    let tmp = dir.join("tmp");
    std::fs::create_dir_all(&tmp).expect("the temp folder is created");
    let ttys = dir.join("ttys.txt");
    let stdin = dir.join("stdin.txt");
    let editor = dir.join("edit.sh");
    std::fs::write(
        &editor,
        format!(
            "#!/bin/sh\ntty > '{}'\nfor n in $(ls /dev/fd); do if [ -t \"$n\" ]; then eval \"tty <&$n\" >> '{}'; fi; done\nprintf 'editor-reads\\n'\nIFS= read -r line\nprintf '\\n%s\\n' \"$line\" >> \"$1\"\n",
            stdin.display(),
            ttys.display()
        ),
    )
    .expect("the editor script is written");
    let status = Command::new("chmod")
        .arg("755")
        .arg(&editor)
        .status()
        .expect("chmod runs");
    assert!(status.success());
    let editor_path = editor.to_string_lossy().into_owned();
    let tmp_path = tmp.to_string_lossy().into_owned();
    let mut envs = pinned_envs().to_vec();
    envs.extend([
        ("TMPDIR", tmp_path.as_str()),
        ("EDITOR", editor_path.as_str()),
        ("VISUAL", ""),
    ]);
    let mut session = start_screen_env(&dir, COLS, ROWS, &[], &envs, write_shim);
    open_hello_composer(&mut session);
    let real = controlling_tty(session.running.child.id());
    let interposed = stdin_path(session.running.child.id());
    assert_ne!(
        interposed, real,
        "the screen reads the real terminal directly"
    );
    press(&mut session.keys, b"draft");
    wait_screen(&session.output, "\u{276f} draft", Duration::from_secs(10));
    std::thread::sleep(Duration::from_millis(300));

    let before = written(&session.output);
    press(&mut session.keys, b"\x07");
    wait_bytes(
        &session.output,
        before,
        b"editor-reads",
        Duration::from_secs(15),
    );
    press(&mut session.keys, b"typed in the editor\r");
    wait_draft_rows(
        &session.output,
        "draft",
        "typed in the editor",
        Duration::from_secs(15),
    );
    // The editor reads the real terminal on its stdin. The suite opens its own pseudo-terminals
    // without close-on-exec, so a screen and its editor may inherit the ends of cases running
    // beside this one, but never the interposer's own slave.
    let read_from = std::fs::read_to_string(&stdin).expect("the editor named its stdin");
    assert_eq!(
        read_from.trim(),
        real,
        "the editor's stdin is not the real terminal"
    );
    let listed = std::fs::read_to_string(&ttys).expect("the editor listed its terminals");
    assert!(
        !listed.lines().any(|line| line.trim() == interposed),
        "the editor holds the interposer's pseudo-terminal {interposed}: {listed}"
    );
    press(&mut session.keys, b"xyz");
    wait_screen(&session.output, "xyz", Duration::from_secs(10));
    drop(quit_and_read(session));
}

/// A resize of the real terminal reaches the screen as a resize to the new size: the frame
/// is drawn again at 100 by 30, with its footer line on the new rows.
#[test]
fn interposer_passes_a_resize_at_the_new_size() {
    let dir = case_dir("interposer-resize");
    let session = start_screen_env(&dir, COLS, ROWS, &[], &pinned_envs(), write_shim);
    let rows = wait_screen(
        &session.output,
        "? digest +1 needs you",
        Duration::from_secs(15),
    );
    // The footer's first line carries the folder, the branch and the bot on the left, two rows
    // above the bottom at every size, so its first word names the place to look after a resize.
    let line = rows[ROWS - 2].trim().to_string();
    assert!(!line.is_empty(), "the 80 by 24 frame drew no footer line");
    let word = line
        .split_whitespace()
        .next()
        .expect("the footer line holds a word")
        .to_string();
    let from = written(&session.output);
    use std::os::fd::AsRawFd as _;
    set_size_to(session.keys.as_raw_fd(), 100, 30);
    wait_screen_from(
        &session.output,
        from,
        100,
        30,
        "the footer line on row 29 after the resize",
        Duration::from_secs(10),
        |drawn| drawn[28].contains(&word),
    );
    drop(quit_and_read(session));
}

/// A terminal without bracketed paste sends a paste as a run of keys in one write. The loop takes
/// the run as one paste, so its carriage return adds a line to the draft and sends nothing.
#[test]
fn tx_10_a_pasted_run_with_a_return_lands_in_the_draft_and_sends_nothing() {
    let dir = case_dir("burst");
    let log = dir.join("argv.log");

    let mut session = start_screen(&dir);

    // The same path to the Chat draft as the Shift+Enter case.
    wait_inbox_count(&session.output, Duration::from_secs(15));
    show_hello(&session.output, &mut session.keys, COLS, ROWS);
    press(&mut session.keys, b"\r");
    wait_cursor(
        &session.output,
        COLS,
        ROWS,
        true,
        "the composer's caret on hello's page",
        Duration::from_secs(10),
    );

    // Read key by key, the return would send "ab" and leave "cd" alone in the draft.
    press(&mut session.keys, b"ab\rcd");
    wait_draft_rows(&session.output, "ab", "cd", Duration::from_secs(10));

    let logged = std::fs::read_to_string(&log).unwrap_or_default();
    let sent: Vec<&str> = logged
        .lines()
        .filter(|line| line.contains("chat --message"))
        .collect();
    assert!(
        sent.is_empty(),
        "the pasted return sent a message: {sent:?}"
    );

    drop(quit_and_read(session));
}

/// A refused chat send draws the CLI's own line on the notice row, which is the refuse path that
/// runs through the real binary rather than through the reducer alone.
///
/// The fixture exits 4 with one line, so the row carries the words the CLI spoke rather than a
/// sentence the screen composed for it.
#[test]
fn a_refused_chat_send_draws_the_cli_line() {
    let dir = case_dir("chat-refusal");
    std::fs::write(dir.join(SCENARIO_FILE), "chat-refuse-quota-spent")
        .expect("the scenario is written");

    let mut session = start_screen(&dir);
    open_hello_composer(&mut session);

    // Each run of keys waits for its frame, so the paste detector reads them as typed keys.
    press(&mut session.keys, b"ship it");
    wait_screen(&session.output, "ship it", Duration::from_secs(10));
    std::thread::sleep(Duration::from_millis(300));
    press(&mut session.keys, b"\r");
    wait_screen(
        &session.output,
        "bots: quota-spent",
        Duration::from_secs(15),
    );

    drop(quit_and_read(session));
}

/// Leaves the screen with two Ctrl+D presses and returns every byte it wrote.
fn quit_and_read(mut session: Screen) -> Vec<u8> {
    press(&mut session.keys, b"\x04");
    std::thread::sleep(Duration::from_millis(200));
    press(&mut session.keys, b"\x04");
    let started = Instant::now();
    while !session.reader.is_finished() {
        assert!(
            started.elapsed() < Duration::from_secs(10),
            "the screen did not exit after Ctrl+D"
        );
        std::thread::sleep(POLL);
    }
    let _ = session.reader.join();
    let bytes = session
        .output
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone();
    bytes
}

/// With --mouse the screen turns capture on, a wheel step moves the command menu's picked row and
/// the exit turns capture off. Without the flag the screen never turns capture on. The menu rides
/// in the list under the input on the page the screen opens on, so the wheel's move is read from
/// the confirm question the next Enter raises rather than from the docked panel's counter.
#[test]
fn tx_26_mouse_capture_by_default_off_under_no_mouse_and_the_wheel_moves_a_row() {
    let dir = case_dir("mouse");

    let mut session = start_screen_with(&dir, COLS, ROWS, &[]);
    wait_inbox_count(&session.output, Duration::from_secs(15));
    // The command menu is a list the wheel walks, and its first entry is `run`, so one wheel step
    // picks `stop` and the next Enter raises that entry's confirm question.
    press(&mut session.keys, b"\x10");
    wait_screen(&session.output, "start a run now", Duration::from_secs(10));
    // SGR wheel-down at column 20, row 8, the report a capturing terminal sends.
    press(&mut session.keys, b"\x1b[<65;20;8M");
    press(&mut session.keys, b"\r");
    let rows = wait_screen(
        &session.output,
        "Its run at work ends",
        Duration::from_secs(10),
    );
    assert!(
        rows.iter().any(|row| row.contains("Its run at work ends")),
        "the wheel did not move the selection to the second entry: {rows:#?}"
    );
    // Leave the question and close the menu, so the quit reads as it does on the plain page. Each
    // Esc waits for the frame that draws its close: two keys written together can reach the screen
    // as Alt with the second key, and a quit an open question swallows would look like a hang.
    press(&mut session.keys, b"\x1b");
    wait_screen_from(
        &session.output,
        0,
        COLS,
        ROWS,
        "the question to close",
        Duration::from_secs(10),
        |rows| !holds(rows, "Its run at work ends"),
    );
    press(&mut session.keys, b"\x1b");
    wait_screen_from(
        &session.output,
        0,
        COLS,
        ROWS,
        "the menu to close",
        Duration::from_secs(10),
        |rows| !holds(rows, "start a run now"),
    );
    let bytes = quit_and_read(session);
    let on = find(&bytes, b"\x1b[?1000h").unwrap_or_else(|| {
        panic!(
            "the default start never turned capture on:\n{}",
            String::from_utf8_lossy(&bytes)
        )
    });
    let off = bytes
        .windows(8)
        .rposition(|window| window == b"\x1b[?1000l")
        .unwrap_or_else(|| panic!("the exit never turned capture off"));
    assert!(on < off, "capture went off before it went on");

    let plain_dir = dir.join("plain");
    std::fs::create_dir_all(&plain_dir).expect("the second temp folder is created");
    let plain = start_screen_with(&plain_dir, COLS, ROWS, &["--no-mouse"]);
    wait_inbox_count(&plain.output, Duration::from_secs(15));
    let bytes = quit_and_read(plain);
    assert_eq!(
        count(&bytes, b"\x1b[?1000h"),
        0,
        "the screen captured the mouse under --no-mouse"
    );
}

/// The conversation `print` writes for hello's page from the transcript fixture: each operator turn
/// after `> `, each reply as it was written, one blank line between two turns. The fixture's turns
/// with digest are digest's story, so hello's page and its print leave them out.
const PRINTED: &str = "> what changed on main since yesterday?\n\n\
Three merges: the lint fix, the changelog and the CI cache bump.\n";

/// The keys that choose `print` from the menu on hello's page: wait for the first reads, walk the
/// waiting questions longest-waiting first, digest's card then hello's, and leave the card on
/// hello's page, then open the menu, type the command and run it.
///
/// Alt+N takes the keys whatever the message box's mode is, so no Esc leaves the box first, and
/// the page draws no key legend, so each wait reads words only the frame after its press draws:
/// the footer's cue without the `+1` once hello is the shown bot and the card is left, and the
/// footer's name of hello, which the card covered until it was folded away.
const PRINT_STEPS: &[(&[u8], &str)] = &[
    (b"", "? digest +1 needs you"),
    (b"\x1bn", "digest asks"),
    (b"\x1bn", "Ship the release?"),
    (b"\x1b", "? digest needs you"),
    (b"", "repo \u{b7} hello"),
    // The print takes the conversation at exit, so this wait proves hello's read landed
    // before the command is armed: every word above can draw before that read does.
    (b"", "Three merges"),
    (b"\x10", "start a run now"),
    // One key per step, because a run of keys inside the paste window reads as a paste. The menu
    // rides in the list under the input on this page, so each wait reads the input row's typed
    // letters rather than the docked panel's filter line.
    (b"p", "/p"),
    (b"r", "/pr"),
    (b"i", "/pri"),
    (b"n", "/prin"),
    (b"t", "/print"),
    (b"\r", "prints on exit"),
];

/// What the screen wrote after it left the alternate screen for the last time, with the line feed
/// the terminal turns into a carriage return and a line feed read back as a line feed.
fn after_the_screen(bytes: &[u8]) -> String {
    let left = bytes
        .windows(8)
        .rposition(|window| window == b"\x1b[?1049l")
        .unwrap_or_else(|| panic!("the screen never left the alternate screen"));
    String::from_utf8_lossy(&bytes[left + 8..]).replace("\r\n", "\n")
}

/// `print` from the menu, then two Ctrl+D presses, leave the conversation in the shell's
/// scrollback as plain text, on a terminal and on a piped stdout alike, after every mode the
/// screen set is off.
#[test]
fn tx_25_print_writes_the_conversation_to_the_scrollback_on_exit() {
    for stdout_on_pipe in [false, true] {
        let dir = case_dir(&format!("tx25-{stdout_on_pipe}"));

        let bytes = piped_screen_steps(&dir, stdout_on_pipe, PRINT_STEPS);
        let tail = after_the_screen(&bytes);
        let at = tail.find(PRINTED).unwrap_or_else(|| {
            panic!("pipe {stdout_on_pipe}: the shell output holds no conversation:\n{tail:?}")
        });
        assert!(
            !tail[at..].contains('\x1b'),
            "pipe {stdout_on_pipe}: the printed conversation is not plain text: {tail:?}"
        );
    }
}

/// The file whose presence lets the holding shim finish the chat send it holds open.
const RELEASE_MARKER: &str = "release-the-send";

/// Writes a shim that hands every call to the fake bots CLI, as `write_shim` does, and holds every
/// chat send open until a marker file stands beside the log. Each chat send writes a start line to
/// `starts.log` before it waits, so a test counts the sends the screen started.
fn write_holding_shim(path: &Path, log: &Path) {
    let fixture = serde_json::to_string(FIXTURE).expect("the fixture path quotes");
    let scenario = scenario_argument(log);
    let marker = log.with_file_name(RELEASE_MARKER);
    let marker =
        serde_json::to_string(marker.to_string_lossy().as_ref()).expect("the marker path quotes");
    let starts = log.with_file_name("starts.log");
    let starts =
        serde_json::to_string(starts.to_string_lossy().as_ref()).expect("the starts path quotes");
    let log = serde_json::to_string(log.to_string_lossy().as_ref()).expect("the log path quotes");
    let text = format!(
        "const {{ spawnSync }} = require('node:child_process');\n\
         const fs = require('node:fs');\n\
         const args = process.argv.slice(2);\n\
         if (args.includes('--message')) {{\n\
           fs.appendFileSync({starts}, 'start\\n');\n\
           const nap = new Int32Array(new SharedArrayBuffer(4));\n\
           const until = Date.now() + 30000;\n\
           while (!fs.existsSync({marker}) && Date.now() < until) Atomics.wait(nap, 0, 0, 50);\n\
         }}\n\
         const result = spawnSync('bash', [{fixture}, '--fixture-log', {log}, \
         '--fixture-scenario', {scenario}, ...args], {{ stdio: 'inherit' }});\n\
         process.exit(result.status === null ? 1 : result.status);\n"
    );
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).expect("the shim folder is created");
    }
    std::fs::write(path, text).expect("the shim is written");
}

/// Writes a shim that hands every call to the fake bots CLI and moves the expiry of every listed
/// question far into the future, so a screen that reads the real clock still finds them open.
fn write_fresh_questions_shim(path: &Path, log: &Path) {
    let fixture = serde_json::to_string(FIXTURE).expect("the fixture path quotes");
    let scenario = scenario_argument(log);
    let log = serde_json::to_string(log.to_string_lossy().as_ref()).expect("the log path quotes");
    // The list arrives by itself or quoted inside a joined read, so a quote may carry a backslash.
    let text = format!(
        "const {{ spawnSync }} = require('node:child_process');\n\
         const fs = require('node:fs');\n\
         const result = spawnSync('bash', [{fixture}, '--fixture-log', {log}, \
         '--fixture-scenario', {scenario}, ...process.argv.slice(2)], \
         {{ encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] }});\n\
         process.stdout.write((result.stdout || '').replace(\
         /(expiresAt\\\\?\": \\\\?\")2026-/g, '$12099-'));\n\
         process.exitCode = result.status === null ? 1 : result.status;\n"
    );
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).expect("the shim folder is created");
    }
    std::fs::write(path, text).expect("the shim is written");
}

/// With the fake CLI holding a send open, `Enter` on a second draft draws it as the queued line
/// and starts no second send, and the fake CLI reads the queued line on stdin only after the
/// first send exits.
#[test]
fn tx_06_a_line_queued_during_a_held_send_goes_out_after_it() {
    let dir = case_dir("queue");
    let log = dir.join("argv.log");
    let starts = dir.join("starts.log");

    let mut session = start_screen_env(&dir, COLS, ROWS, &[], &[], write_holding_shim);
    wait_inbox_count(&session.output, Duration::from_secs(15));
    show_hello(&session.output, &mut session.keys, COLS, ROWS);
    press(&mut session.keys, b"\r");
    wait_cursor(
        &session.output,
        COLS,
        ROWS,
        true,
        "the composer's caret on hello's page",
        Duration::from_secs(10),
    );

    // Each run of keys waits for its frame, so the paste detector reads them as typed keys.
    press(&mut session.keys, b"first");
    wait_screen(&session.output, "first", Duration::from_secs(10));
    std::thread::sleep(Duration::from_millis(300));
    press(&mut session.keys, b"\r");
    // The page draws no key legend any more, so the send's start is read from the working line the
    // transcript draws while the send runs.
    wait_screen(&session.output, " Working…", Duration::from_secs(10));
    // The working line is drawn once the send starts, before the fake CLI has logged its own
    // start, so the case waits for that line. Read at one instant, a CLI still starting would
    // count no send at all.
    let begun = Instant::now();
    while std::fs::read_to_string(&starts)
        .unwrap_or_default()
        .lines()
        .count()
        == 0
    {
        assert!(
            begun.elapsed() < Duration::from_secs(20),
            "the first send never started"
        );
        std::thread::sleep(POLL);
    }
    press(&mut session.keys, b"second");
    wait_screen(&session.output, "second", Duration::from_secs(10));
    std::thread::sleep(Duration::from_millis(300));
    press(&mut session.keys, b"\r");
    // The queued block is two rows: the line itself, then when it goes and the key that takes it
    // back. The key's name follows the system.
    wait_screen_from(
        &session.output,
        0,
        COLS,
        ROWS,
        "the queued block",
        Duration::from_secs(10),
        |rows| {
            rows.windows(2).any(|two| {
                two[0].trim_end() == " Queued: second"
                    && two[1].starts_with(" \u{21b3} Sends when this reply is in \u{b7} ")
                    && two[1].trim_end().ends_with("+Up takes it back")
            })
        },
    );

    let started = std::fs::read_to_string(&starts).unwrap_or_default();
    assert_eq!(
        started.lines().count(),
        1,
        "the queued line started no send"
    );
    let logged = std::fs::read_to_string(&log).unwrap_or_default();
    assert!(
        !logged.contains("fixture-chat-stdin second"),
        "the queued line went out early:\n{logged}"
    );

    std::fs::write(dir.join(RELEASE_MARKER), "").expect("the marker is written");
    let begun = Instant::now();
    let logged = loop {
        let logged = std::fs::read_to_string(&log).unwrap_or_default();
        if logged.contains("fixture-chat-stdin second") {
            break logged;
        }
        assert!(
            begun.elapsed() < Duration::from_secs(20),
            "the queued line never went out:\n{logged}"
        );
        std::thread::sleep(POLL);
    };
    let first = logged
        .find("fixture-chat-stdin first")
        .expect("the first line went out");
    let second = logged
        .find("fixture-chat-stdin second")
        .expect("the queued line went out");
    assert!(
        first < second,
        "the queued line goes out after the first:\n{logged}"
    );

    drop(quit_and_read(session));
}

/// The draft files a screen's temporary folder holds.
fn drafts_in(dir: &Path) -> Vec<String> {
    std::fs::read_dir(dir)
        .map(|entries| {
            entries
                .flatten()
                .filter_map(|entry| entry.file_name().to_str().map(str::to_string))
                .filter(|name| name.starts_with("bots-ui-draft-"))
                .collect()
        })
        .unwrap_or_default()
}

/// `Ctrl+G` hands the terminal to `EDITOR` on an owner-only draft file and brings the edited file
/// back as the draft, with the file gone. The screen leaves its modes before the editor starts and
/// stops reading keys, so a line typed on the terminal reaches the editor. An editor that exits 1
/// leaves the draft as it was, the status row says so and no file is left. Each return puts
/// bracketed paste and mouse capture back on, and a start removes the draft a dead screen left.
#[test]
fn tx_15_ctrl_g_edits_the_draft_in_editor_and_leaves_no_file() {
    let dir = case_dir("editor");
    let tmp = dir.join("tmp");
    std::fs::create_dir_all(&tmp).expect("the temp folder is created");
    let mut child = Command::new("true").spawn().expect("true starts");
    let dead = child.id();
    child.wait().expect("true exits");
    let stale = tmp.join(format!("bots-ui-draft-{dead}-0.md"));
    std::fs::write(&stale, "left by a crash").expect("the stale draft is planted");

    let mode = dir.join("mode.txt");
    let fail = dir.join("fail");
    let editor = dir.join("edit.sh");
    std::fs::write(
        &editor,
        format!(
            "#!/bin/sh\nls -l \"$1\" > '{}'\nif [ -f '{}' ]; then exit 1; fi\nprintf 'editor-reads\\n'\nsleep 1\nread line < /dev/tty\nprintf '\\n%s\\n' \"$line\" >> \"$1\"\n",
            mode.display(),
            fail.display()
        ),
    )
    .expect("the editor script is written");
    let status = Command::new("chmod")
        .arg("755")
        .arg(&editor)
        .status()
        .expect("chmod runs");
    assert!(status.success());

    let editor_path = editor.to_string_lossy().into_owned();
    let tmp_path = tmp.to_string_lossy().into_owned();
    let envs = [
        ("TMPDIR", tmp_path.as_str()),
        ("EDITOR", editor_path.as_str()),
        ("VISUAL", ""),
    ];
    let mut session = start_screen_env(&dir, COLS, ROWS, &[], &envs, write_shim);
    // The sweep runs beside the first frame, so the case waits for the file to go rather than
    // reading it at one instant.
    let begun = Instant::now();
    while stale.exists() && begun.elapsed() < Duration::from_secs(10) {
        std::thread::sleep(POLL);
    }
    assert!(!stale.exists(), "the start left the dead screen's draft");

    wait_inbox_count(&session.output, Duration::from_secs(15));
    show_hello(&session.output, &mut session.keys, COLS, ROWS);
    press(&mut session.keys, b"\r");
    wait_cursor(
        &session.output,
        COLS,
        ROWS,
        true,
        "the composer's caret on hello's page",
        Duration::from_secs(10),
    );
    press(&mut session.keys, b"hello draft");
    wait_screen(&session.output, "hello draft", Duration::from_secs(10));
    std::thread::sleep(Duration::from_millis(300));

    let before = written(&session.output);
    press(&mut session.keys, b"\x07");
    // The editor waits a second before it reads its line from the terminal, so a screen still
    // reading keys would take the line first, and the modes must be off before the editor writes.
    let handed = wait_bytes(
        &session.output,
        before,
        b"editor-reads",
        Duration::from_secs(15),
    );
    let started = find(&handed, b"editor-reads").expect("the editor wrote its marker");
    for (mode, what) in [
        (&b"\x1b[?1049l"[..], "the alternate screen"),
        (&b"\x1b[?1006l"[..], "mouse capture"),
        (&b"\x1b[?2004l"[..], "bracketed paste"),
    ] {
        assert!(
            find(&handed[..started], mode).is_some(),
            "{what} was still on when the editor started"
        );
    }
    press(&mut session.keys, b"from editor\r");
    wait_draft_rows(
        &session.output,
        "hello draft",
        "from editor",
        Duration::from_secs(15),
    );
    let listing = std::fs::read_to_string(&mode).expect("the editor listed its file");
    assert!(
        listing.starts_with("-rw-------"),
        "the draft file is not owner-only: {listing}"
    );
    assert_eq!(
        drafts_in(&tmp),
        Vec::<String>::new(),
        "a draft file is left"
    );
    let back = after(&session.output, before);
    assert!(
        find(&back, b"\x1b[?2004h").is_some(),
        "bracketed paste is not back on after the editor"
    );
    assert!(
        find(&back, b"\x1b[?1006h").is_some(),
        "mouse capture is not back on after the editor"
    );

    std::fs::write(&fail, "").expect("the fail marker is written");
    std::thread::sleep(Duration::from_millis(300));
    press(&mut session.keys, b"\x07");
    wait_screen(
        &session.output,
        "exited with status 1",
        Duration::from_secs(15),
    );
    assert_eq!(
        drafts_in(&tmp),
        Vec::<String>::new(),
        "a failed edit left its file"
    );

    drop(quit_and_read(session));
}

/// A `Ctrl+C` typed while the editor runs reaches the editor, which the terminal's own line rules
/// interrupt, and never the screen: once the editor is gone the screen stays up with the draft and
/// says why it is unchanged.
#[test]
fn tx_15_a_ctrl_c_in_the_editor_leaves_the_screen_up() {
    let dir = case_dir("editor-int");
    let tmp = dir.join("tmp");
    std::fs::create_dir_all(&tmp).expect("the temp folder is created");
    let editor = dir.join("edit.sh");
    std::fs::write(&editor, "#!/bin/sh\nprintf 'editor-sleeps\\n'\nsleep 5\n")
        .expect("the editor script is written");
    let status = Command::new("chmod")
        .arg("755")
        .arg(&editor)
        .status()
        .expect("chmod runs");
    assert!(status.success());

    let editor_path = editor.to_string_lossy().into_owned();
    let tmp_path = tmp.to_string_lossy().into_owned();
    let envs = [
        ("TMPDIR", tmp_path.as_str()),
        ("EDITOR", editor_path.as_str()),
        ("VISUAL", ""),
    ];
    let mut session = start_screen_env(&dir, COLS, ROWS, &[], &envs, write_shim);
    wait_inbox_count(&session.output, Duration::from_secs(15));
    show_hello(&session.output, &mut session.keys, COLS, ROWS);
    press(&mut session.keys, b"\r");
    wait_cursor(
        &session.output,
        COLS,
        ROWS,
        true,
        "the composer's caret on hello's page",
        Duration::from_secs(10),
    );
    press(&mut session.keys, b"kept draft");
    wait_screen(&session.output, "kept draft", Duration::from_secs(10));
    std::thread::sleep(Duration::from_millis(300));

    let before = written(&session.output);
    press(&mut session.keys, b"\x07");
    wait_bytes(
        &session.output,
        before,
        b"editor-sleeps",
        Duration::from_secs(15),
    );
    press(&mut session.keys, b"\x03");
    wait_screen(
        &session.output,
        "exited with a signal",
        Duration::from_secs(15),
    );
    std::thread::sleep(Duration::from_millis(500));
    assert!(
        matches!(session.running.child.try_wait(), Ok(None)),
        "the Ctrl+C typed into the editor quit the screen"
    );
    wait_screen(&session.output, "kept draft", Duration::from_secs(5));

    drop(quit_and_read(session));
}

/// Every frame the screen draws on a terminal sits inside the terminal's synchronized-output
/// bracket, so the terminal shows the frame whole rather than half painted, and no frame opens
/// inside another.
#[test]
fn dl_03_each_frame_sits_in_a_sync_bracket() {
    let dir = case_dir("dl03-tty");

    let mut session = start_screen_with(&dir, COLS, ROWS, &[]);
    // The footer's cue comes from the inbox read, so waiting for it beside the message box's row
    // proves the first frames landed whole at this size.
    wait_screen_from(
        &session.output,
        0,
        COLS,
        ROWS,
        "the first frames with the page drawn",
        Duration::from_secs(15),
        |rows| holds(rows, "? digest +1 needs you") && composer_row(rows),
    );
    // Tab opens the bots list over the page and draws a frame of its own, so the run holds a
    // second pair after the pairs the start wrote.
    press(&mut session.keys, b"\t");
    wait_screen_from(
        &session.output,
        0,
        COLS,
        ROWS,
        "the list holding the keys",
        Duration::from_secs(10),
        |rows| holds(rows, "Esc close"),
    );
    let bytes = quit_and_read(session);

    let open: &[u8] = b"\x1b[?2026h";
    let close: &[u8] = b"\x1b[?2026l";
    let opens = count(&bytes, open);
    let closes = count(&bytes, close);
    assert!(
        opens >= 2,
        "the screen bracketed {opens} frames, so a run of one frame proves no pairing"
    );
    assert_eq!(
        opens, closes,
        "the screen opened {opens} brackets and closed {closes}"
    );

    // Walking the two kinds in byte order is what proves no frame opened inside another. A nesting
    // would put two opens in a row, and the terminal would wait for a close that came too late.
    let offsets = |needle: &[u8]| {
        let mut found = Vec::new();
        let mut from = 0usize;
        while let Some(at) = find(&bytes[from..], needle) {
            found.push(from + at);
            from += at + needle.len();
        }
        found
    };
    let mut marks: Vec<(usize, bool)> = offsets(open)
        .into_iter()
        .map(|at| (at, true))
        .chain(offsets(close).into_iter().map(|at| (at, false)))
        .collect();
    marks.sort_unstable();
    assert_eq!(
        marks.len(),
        opens + closes,
        "the walk found {} brackets where the counts found {}",
        marks.len(),
        opens + closes
    );
    assert!(
        marks.first().is_some_and(|(_, is_open)| *is_open),
        "the first bracket closed before it opened: {marks:?}"
    );
    for (index, pair) in marks.windows(2).enumerate() {
        assert!(
            pair[0].1 != pair[1].1,
            "bracket {index} at {} and bracket {} at {} are both {}",
            pair[0].0,
            index + 1,
            pair[1].0,
            if pair[1].1 { "opens" } else { "closes" }
        );
    }

    // The open is written before the frame it holds, so the message box's own prompt, drawn in the
    // first frames the page paints, come after the first open.
    let first_open = find(&bytes, open).expect("the terminal wrote a frame");
    let first_label = find(&bytes, "\u{276f}".as_bytes()).expect("the first frames drew the page");
    assert!(
        first_open < first_label,
        "the first open came at {first_open}, after the frame's own text at {first_label}"
    );
}

/// A screen whose stdout is a pipe writes no synchronized-output bracket at all, because the pipe
/// feeds a file or a pager that would keep the escape as text where no terminal reads it.
#[test]
fn dl_03_a_piped_stdout_gets_no_bracket() {
    let dir = case_dir("dl03-piped");

    let bytes = piped_screen_bytes(&dir, true);
    assert!(
        !bytes.is_empty(),
        "the piped screen wrote nothing, so an empty run proves nothing"
    );
    for bracket in [b"\x1b[?2026h", b"\x1b[?2026l"] {
        assert!(
            find(&bytes, bracket).is_none(),
            "the piped screen wrote a bracket the pipe cannot honour: {bracket:?}"
        );
    }
}

/// A screen left alone for a minute starts no more bots calls than its refresh budget allows: a
/// quiet poll every ten seconds, after the first at five, each one call that reads everything the
/// screen shows, and the chat's own list read. The fixture answers every read the same and no key
/// lands in the minute, so the screen stays at the quiet pace, and a pace back at five seconds
/// fails here as a storm on every tick does. The count comes from the starts the fake CLI logs.
#[test]
fn a_quiet_minute_starts_few_cli_calls() {
    let dir = case_dir("quiet");

    let mut session = start_screen(&dir);
    let stop = Arc::new(AtomicBool::new(false));
    let answering = answer_cursor_requests(
        &session.output,
        &session.keys,
        &stop,
        Duration::from_secs(120),
    );
    wait_inbox_count(&session.output, Duration::from_secs(15));
    let log = dir.join("argv.log");
    let calls = || {
        std::fs::read_to_string(&log)
            .map(|text| text.lines().count())
            .unwrap_or(0)
    };
    let before = calls();
    std::thread::sleep(Duration::from_secs(60));
    let started = calls() - before;
    // Each poll starts one call: one poll per ten seconds at the quiet pace, one more on the
    // minute's first edge and one for the five-second poll the minute may open with. Beside them
    // come at most one read of the grants for each half minute, the chat's one title list read and
    // two start-up reads that land after the count began. One read that leaves the call and goes
    // out on its own at each poll starts six more, which is over.
    let budget = (60 / 10 + 1 + 1) + 60 / 30 + 1 + 2;
    let logged = std::fs::read_to_string(&log).unwrap_or_default();

    // The screen is quit and the folder removed before the count is judged, so a failure leaves
    // neither behind. The quit is bounded: a screen that ignores Ctrl+D is killed, so the reader
    // sees its end and the count below is still reported instead of the case hanging.
    press(&mut session.keys, b"\x04");
    std::thread::sleep(Duration::from_millis(200));
    press(&mut session.keys, b"\x04");
    let quit = wait_exit(&mut session.running, Duration::from_secs(10));
    if quit.is_none() {
        let _ = session.running.child.kill();
        let _ = session.running.child.wait();
    }
    let _ = session.reader.join();
    stop.store(true, Ordering::SeqCst);
    let _ = answering.join();
    drop(dir);

    assert!(
        started <= budget,
        "a quiet minute started {started} bots calls, over the budget of {budget}:\n{}",
        logged.lines().skip(before).collect::<Vec<_>>().join("\n")
    );
    assert!(quit.is_some(), "the screen did not exit after Ctrl+D");
}
