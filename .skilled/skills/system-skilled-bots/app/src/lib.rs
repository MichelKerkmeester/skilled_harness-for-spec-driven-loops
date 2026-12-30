// ───────────────────────────────────────────────────────────────────
// MODULE: Terminal Screen Crate
// ───────────────────────────────────────────────────────────────────

//! The terminal screen for skilled bots.
//! It reads the bots CLI's JSON verbs and draws them, one frame at a time.

/// The draw loop.
pub mod app;
/// The bots CLI client.
pub mod cli;
/// Where a copy goes: the clipboard tool, the tmux buffer or OSC 52.
pub mod clipboard;
/// The component library, one visual part per file.
pub mod components;
/// The data workers.
pub mod data;
/// The terminal events and the clock.
pub mod event;
/// The draft opened in the operator's editor, an adapted port of a Codex file under Apache-2.0.
pub mod external_editor;
/// The names every module shares.
pub mod ids;
/// The pseudo-terminal interposer that takes the colour-scheme reports out before crossterm reads.
pub mod input;
/// The key table.
pub mod keys;
/// Where things go on the screen.
pub mod layout;
/// The payload model.
pub mod model;
/// Desktop notifications, an adapted port of a Codex file under Apache-2.0.
pub mod notify_osc;
/// Paste-burst detection, an adapted port of a Codex file under Apache-2.0.
pub mod paste_burst;
/// What stands where on the screen.
pub mod screens;
/// The in-app text selection and the text it holds.
pub mod selection;
/// The screen state.
pub mod state;
/// How the app looks and the sizes it draws at.
pub mod style;
/// The terminal guard.
pub mod terminal;
/// Pure functions over strings.
pub mod text;
/// How the state changes: the reducer.
pub mod update;

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::ffi::OsStr;
use std::io::IsTerminal;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;

use crate::ids::EpochMs;
use crate::keys::SelectKey;
use crate::state::Locks;
use crate::style::look::{ThemeName, Tier};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The payload contract major this binary reads.
pub const CONTRACT: u32 = 2;

/// The `--theme` value of the theme the screen no longer draws. An old launch line or shell alias
/// may still pass it, so it draws dark behind one notice rather than failing.
pub const REMOVED_THEME: &str = "light";

/// The one line an old `--theme` value prints on stderr.
pub const REMOVED_THEME_NOTICE: &str = "the light theme was removed; drawing dark";

/// Where the display choices are kept, under the config folder.
const SETTINGS_FILE: &str = "skilled-bots/ui.json";

/// The most of a settings file that is read. The five choices take far less, so a longer file is
/// not one.
const SETTINGS_FILE_LIMIT: u64 = 64 * 1024;

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// The environment values the binary reads, handed in rather than read where they are used, so a
/// test can name them.
#[derive(Clone, Copy, Debug, Default)]
pub struct Env<'a> {
    /// `NO_COLOR`, which asks for mono when it holds a value.
    pub no_color: Option<&'a OsStr>,
    /// `TERM`, which names a dumb terminal and the 256-colour table.
    pub term: Option<&'a OsStr>,
    /// `COLORTERM`, which names a truecolor terminal.
    pub colorterm: Option<&'a OsStr>,
    /// `TERM_PROGRAM`, which names the key the terminal selects text with.
    pub term_program: Option<&'a OsStr>,
    /// `BOTS_NO_MOTION`, which asks the screen to draw the working mark still.
    pub no_motion: Option<&'a OsStr>,
    /// `XDG_CONFIG_HOME`, the folder that holds the settings file.
    pub xdg_config_home: Option<&'a OsStr>,
    /// `HOME`, whose `.config` holds the settings file when no config folder is named.
    pub home: Option<&'a OsStr>,
}

/// The parsed command line.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Args {
    /// The checkout the bots CLI reads.
    pub repo: PathBuf,
    /// The skilled tree the bots CLI lives in.
    pub skilled_tree: PathBuf,
    /// Draw without colour.
    pub mono: bool,
    /// Draw with ASCII glyphs only.
    pub ascii: bool,
    /// The colour tier the terminal takes.
    pub tier: Tier,
    /// Post a notice, or ring the terminal bell, when a read finds a waiting item no notice named.
    pub bell: bool,
    /// Also post a notice for each failed run, which turns the bell on as well.
    pub bell_failed: bool,
    /// Capture the mouse, so the wheel scrolls and a click acts. On unless `--no-mouse`, a dumb
    /// terminal or a terminal that is not one turns it off.
    pub mouse: bool,
    /// The key the terminal takes to select text while the mouse is captured.
    pub select: SelectKey,
    /// The terminal is known to read an OSC 8 hyperlink pair, so a web link may carry one.
    pub links: bool,
    /// Draw the working mark still and keep the loop on its one-second clock, for a slow link or a
    /// screen reader, where each spinner step is a redraw.
    pub no_motion: bool,
    /// Draw the Nerd Font icons. The font is never detected, so only the flag turns them on.
    pub nerd_font: bool,
    /// The theme the screen opens in.
    pub theme: ThemeName,
    /// The command line named the removed theme, so the start prints its notice once.
    pub removed_theme: bool,
    /// Print the version line and leave.
    pub version: bool,
    /// The settings something on the command line, in the environment or about the terminal
    /// decided, which the settings file does not override.
    pub locks: Locks,
    /// The settings file, absent when the environment names no folder for it.
    pub settings_file: Option<PathBuf>,
}

/// The display choices the settings file keeps.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Stored {
    /// Draw without colour.
    pub mono: bool,
    /// Capture the mouse.
    pub mouse: bool,
    /// What posts a notice.
    pub notices: app::Bell,
    /// The working mark moves.
    pub motion: bool,
    /// Draw with ASCII glyphs only.
    pub ascii: bool,
}

/// What a start with no flag and no file runs with.
impl Default for Stored {
    fn default() -> Self {
        Self {
            mono: false,
            mouse: true,
            notices: app::Bell::default(),
            motion: true,
            ascii: false,
        }
    }
}

impl Stored {
    /// Reads the file at `path`, absent when it is missing or is not a JSON object. A choice the
    /// file leaves out, or writes as a value nobody knows, reads as its default.
    pub fn read(path: &Path) -> Option<Stored> {
        // A pipe at this name would hold the start until somebody wrote to it.
        let meta = std::fs::metadata(path).ok()?;
        if !meta.is_file() || meta.len() > SETTINGS_FILE_LIMIT {
            return None;
        }
        let text = std::fs::read_to_string(path).ok()?;
        let value: serde_json::Value = serde_json::from_str(&text).ok()?;
        let object = value.as_object()?;
        let word = |key: &str| object.get(key).and_then(serde_json::Value::as_str);
        let notices = match word("notices") {
            Some("questions") => app::Bell::from(true),
            Some("questions and failed runs") => app::Bell {
                items: true,
                failed: true,
            },
            _ => app::Bell::default(),
        };
        Some(Stored {
            mono: word("theme") == Some("mono"),
            mouse: word("mouse") != Some("off"),
            notices,
            motion: word("motion") != Some("off"),
            ascii: word("glyphs") == Some("ascii"),
        })
    }

    /// Writes the whole file at `path` with mode 600, through a new file in the same folder and a
    /// rename, so a reader never sees part of it. A link at `path` is replaced, never written
    /// through.
    ///
    /// # Errors
    ///
    /// Returns an error when the folder cannot be made or is a link to elsewhere, or when the
    /// file cannot be written or renamed.
    pub fn write(&self, path: &Path) -> std::io::Result<()> {
        static WRITES: AtomicU64 = AtomicU64::new(0);
        let folder = path
            .parent()
            .ok_or_else(|| std::io::Error::other("the path names no folder"))?;
        std::fs::create_dir_all(folder)?;
        if std::fs::symlink_metadata(folder)?.file_type().is_symlink() {
            return Err(std::io::Error::other("its folder is a link"));
        }
        let word = |on: bool| if on { "on" } else { "off" };
        let notices = match (self.notices.items, self.notices.failed) {
            (_, true) => "questions and failed runs",
            (true, false) => "questions",
            (false, false) => "off",
        };
        let text = format!(
            "{:#}\n",
            serde_json::json!({
                "theme": if self.mono { "mono" } else { "dark" },
                "mouse": word(self.mouse),
                "notices": notices,
                "motion": word(self.motion),
                "glyphs": if self.ascii { "ascii" } else { "unicode" },
            })
        );
        // The process and the count keep two screens, and two writes of one, off each other's file.
        let mut temp = path.as_os_str().to_owned();
        temp.push(format!(
            ".{}-{}.tmp",
            std::process::id(),
            WRITES.fetch_add(1, Ordering::Relaxed)
        ));
        let temp = PathBuf::from(temp);
        // A file a crashed screen left under this name would refuse the new one.
        let _ = std::fs::remove_file(&temp);
        let written = write_new(&temp, text.as_bytes()).and_then(|()| std::fs::rename(&temp, path));
        if written.is_err() {
            let _ = std::fs::remove_file(&temp);
        }
        written
    }
}

/// Creates a file that did not stand before, readable by its owner alone, and writes it through to
/// the disk.
fn write_new(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    use std::os::unix::fs::{OpenOptionsExt as _, PermissionsExt as _};
    let mut file = std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(0o600)
        .open(path)?;
    // The creation mode passes through the umask, which may take the owner's own bits.
    file.set_permissions(std::fs::Permissions::from_mode(0o600))?;
    file.write_all(bytes)?;
    file.sync_all()
}

/// The settings file under the config folder: `XDG_CONFIG_HOME`, else `.config` in `HOME`. A value
/// that is empty or relative names no folder.
pub fn settings_path(xdg_config_home: Option<&OsStr>, home: Option<&OsStr>) -> Option<PathBuf> {
    let absolute =
        |value: Option<&OsStr>| value.map(PathBuf::from).filter(|path| path.is_absolute());
    let folder =
        absolute(xdg_config_home).or_else(|| absolute(home).map(|home| home.join(".config")))?;
    Some(folder.join(SETTINGS_FILE))
}

/// The two drawing flags the view needs.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Options {
    /// Draw without colour.
    pub mono: bool,
    /// Draw with ASCII glyphs only.
    pub ascii: bool,
    /// The colour tier the terminal takes.
    pub tier: Tier,
    /// The mouse is captured, so help names the wheel and the click.
    pub mouse: bool,
    /// The key the terminal takes to select text while the mouse is captured.
    pub select: SelectKey,
    /// The terminal is known to read an OSC 8 hyperlink pair, so a web link may carry one.
    pub links: bool,
    /// The theme the screen opens in. A forced mono still wins over it.
    pub theme: ThemeName,
    /// The working mark stands still and the loop never ticks faster for it.
    pub no_motion: bool,
    /// The terminal has a Nerd Font, so the marks that carry an icon draw it.
    pub nerd_font: bool,
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

impl Args {
    /// Copies the drawing flags and the tier out of the parsed arguments.
    pub fn options(&self) -> Options {
        Options {
            mono: self.mono,
            ascii: self.ascii,
            tier: self.tier,
            mouse: self.mouse,
            select: self.select,
            links: self.links,
            theme: self.theme,
            no_motion: self.no_motion,
            nerd_font: self.nerd_font,
        }
    }

    /// Takes what the settings file at this start's path says for every setting nothing else
    /// decided.
    pub fn with_settings_file(mut self) -> Args {
        let stored = self
            .settings_file
            .as_deref()
            .and_then(Stored::read)
            .unwrap_or_default();
        if self.locks.theme.is_none() {
            self.mono = stored.mono;
        }
        if self.locks.mouse.is_none() {
            self.mouse = stored.mouse;
        }
        if self.locks.notices.is_none() {
            self.bell = stored.notices.items;
            self.bell_failed = stored.notices.failed;
        }
        if self.locks.motion.is_none() {
            self.no_motion = !stored.motion;
        }
        if self.locks.glyphs.is_none() {
            self.ascii = stored.ascii;
        }
        self
    }

    /// Names the settings file from the config folder the environment points at.
    pub fn with_env_config(mut self, xdg: Option<&OsStr>, home: Option<&OsStr>) -> Args {
        self.settings_file = settings_path(xdg, home);
        self
    }

    /// Turns mouse capture off for a dumb terminal, which cannot report the mouse.
    pub fn with_env_mouse(mut self, term: Option<&OsStr>) -> Args {
        if term == Some(OsStr::new("dumb")) {
            self.locks.mouse = Some("TERM=dumb");
        }
        self.mouse = self.mouse && term != Some(OsStr::new("dumb"));
        self
    }

    /// Turns mouse capture off unless both stdout and stdin are terminals, so a piped screen or
    /// one fed by a program never writes the capture sequence.
    pub fn with_tty_mouse(mut self, stdout_is_terminal: bool, stdin_is_terminal: bool) -> Args {
        if !(stdout_is_terminal && stdin_is_terminal) {
            self.locks.mouse = Some("A redirected stream");
        }
        self.mouse = self.mouse && stdout_is_terminal && stdin_is_terminal;
        self
    }

    /// Takes the key the terminal named by `TERM_PROGRAM` selects text with.
    pub fn with_env_select(mut self, term_program: Option<&OsStr>) -> Args {
        self.select = select_key(term_program);
        self
    }

    /// Records whether the terminal named by `TERM_PROGRAM` reads an OSC 8 hyperlink pair.
    pub fn with_env_links(mut self, term_program: Option<&OsStr>) -> Args {
        self.links = link_terminal(term_program);
        self
    }

    /// Turns motion off when the environment asks for it, keeping a `--no-motion` already parsed.
    ///
    /// The value has to be exactly `1`, so an empty variable and a `0` both leave the motion on.
    pub fn with_env_no_motion(mut self, value: Option<&OsStr>) -> Args {
        if value == Some(OsStr::new("1")) {
            self.locks.motion = self.locks.motion.or(Some("BOTS_NO_MOTION"));
        }
        self.no_motion = self.no_motion || value == Some(OsStr::new("1"));
        self
    }

    /// Adds mono when the environment asks for it, keeping a `--mono` already parsed.
    ///
    /// The environment can only add mono, so a flag on argv survives an empty `NO_COLOR`.
    pub fn with_env_mono(mut self, no_color: Option<&OsStr>, term: Option<&OsStr>) -> Args {
        if env_mono(no_color, term) && self.locks.theme != Some("--mono") {
            self.locks.theme = Some(match no_color.is_some_and(|value| !value.is_empty()) {
                true => "NO_COLOR",
                false => "TERM=dumb",
            });
        }
        self.mono = self.mono || env_mono(no_color, term);
        self
    }

    /// Adds mono when stdout is not a terminal, keeping a mono already set.
    ///
    /// A piped or redirected screen is read by a program or a file rather than a person, so it
    /// draws the same frames NO_COLOR draws and writes no colour.
    pub fn with_tty_mono(mut self, stdout_is_terminal: bool) -> Args {
        if !stdout_is_terminal && !self.mono {
            self.locks.theme = Some("A redirected stream");
        }
        self.mono = self.mono || !stdout_is_terminal;
        self
    }

    /// Takes the colour tier the environment's terminal can show.
    ///
    /// The environment only reports what the terminal takes, so the tier it names replaces the
    /// default rather than adding to it.
    pub fn with_env_tier(mut self, colorterm: Option<&OsStr>, term: Option<&OsStr>) -> Args {
        self.tier = env_tier(colorterm, term);
        self
    }
}

/// The key the terminal named by `TERM_PROGRAM` takes to select text past a captured mouse:
/// Fn in macOS Terminal, Option in iTerm2 and Shift, xterm's own bypass, everywhere else.
pub fn select_key(term_program: Option<&OsStr>) -> SelectKey {
    match term_program.and_then(OsStr::to_str) {
        Some("Apple_Terminal") => SelectKey::Fn,
        Some("iTerm.app") => SelectKey::Option,
        _ => SelectKey::Shift,
    }
}

/// Whether the terminal named by `TERM_PROGRAM` reads an OSC 8 hyperlink pair.
///
/// Only the terminals known to read the pair are listed, by their exact `TERM_PROGRAM` value, so
/// a name no list holds keeps its link text plain rather than risk bytes it would draw as noise.
pub fn link_terminal(term_program: Option<&OsStr>) -> bool {
    matches!(
        term_program.and_then(OsStr::to_str),
        Some("Orca" | "iTerm.app" | "WezTerm" | "ghostty")
    )
}

/// Whether the environment asks for mono.
///
/// `NO_COLOR` asks for it when it is set to a value that is not empty, and `TERM` asks for it
/// when it is `dumb`.
pub fn env_mono(no_color: Option<&OsStr>, term: Option<&OsStr>) -> bool {
    let no_color = no_color.is_some_and(|value| !value.is_empty());
    no_color || term == Some(OsStr::new("dumb"))
}

/// The colour tier the environment's terminal can take.
///
/// `COLORTERM` names a truecolor terminal, and otherwise a `TERM` that names the 256-colour table
/// takes it. Every other terminal takes the 16 words, so the screen never draws a value the
/// terminal cannot show.
pub fn env_tier(colorterm: Option<&OsStr>, term: Option<&OsStr>) -> Tier {
    let truecolor = colorterm
        .is_some_and(|value| value == OsStr::new("truecolor") || value == OsStr::new("24bit"));
    if truecolor {
        return Tier::Rgb;
    }
    let table = term.is_some_and(|value| value.to_string_lossy().contains("256color"));
    if table {
        return Tier::C256;
    }
    Tier::C16
}

/// The one line `--version` prints.
pub fn version_line() -> String {
    format!(
        "bots-ui {} contract {}",
        env!("CARGO_PKG_VERSION"),
        CONTRACT
    )
}

/// Parses argv into the arguments the loop needs.
///
/// Parsing reads no environment variable, so every flag here comes from argv alone. The binary
/// adds mono from `NO_COLOR` and `TERM` after parsing, in `main_with_env`.
///
/// # Errors
///
/// Returns an error when the option list names an unknown flag or a flag misses its value or
/// when `--repo` or `--skilled-tree` is absent and no version was asked for.
pub fn parse_args(argv: &[String]) -> Result<Args, String> {
    let mut args = Args {
        mouse: true,
        ..Args::default()
    };
    let mut rest = argv.iter();
    while let Some(option) = rest.next() {
        match option.as_str() {
            "--repo" => args.repo = PathBuf::from(next_value(&mut rest, "--repo")?),
            "--skilled-tree" => {
                args.skilled_tree = PathBuf::from(next_value(&mut rest, "--skilled-tree")?)
            }
            "--mono" => {
                args.mono = true;
                args.locks.theme = Some("--mono");
            }
            "--ascii" => {
                args.ascii = true;
                args.locks.glyphs = Some("--ascii");
            }
            "--no-motion" => {
                args.no_motion = true;
                args.locks.motion = Some("--no-motion");
            }
            "--nerd-font" => args.nerd_font = true,
            "--bell" => {
                args.bell = true;
                args.locks.notices = args.locks.notices.or(Some("--bell"));
            }
            "--bell-failed" => {
                args.locks.notices = Some("--bell-failed");
                args.bell = true;
                args.bell_failed = true;
            }
            // The mouse is on by default, so `--mouse` changes nothing and stays accepted for the
            // scripts that pass it.
            "--mouse" => args.locks.mouse = args.locks.mouse.or(Some("--mouse")),
            "--no-mouse" => {
                args.mouse = false;
                args.locks.mouse = Some("--no-mouse");
            }
            "--theme" => {
                let value = next_value(&mut rest, "--theme")?;
                args.locks.theme = args.locks.theme.or(Some("--theme"));
                args.removed_theme = value == REMOVED_THEME;
                args.theme = if args.removed_theme {
                    ThemeName::Dark
                } else {
                    ThemeName::parse(value)
                        .ok_or_else(|| format!("unknown theme: {value} (system, dark or mono)"))?
                };
            }
            "--version" => args.version = true,
            other => return Err(format!("unknown option: {other}")),
        }
    }

    // A version request answers before the loop needs a checkout, so the two paths are only
    // required when the screen is about to run.
    if !args.version {
        if args.repo.as_os_str().is_empty() {
            return Err("--repo is required".to_string());
        }
        if args.skilled_tree.as_os_str().is_empty() {
            return Err("--skilled-tree is required".to_string());
        }
    }

    Ok(args)
}

/// Takes the argument that follows an option, refusing a missing one and a flag.
fn next_value<'a>(
    rest: &mut std::slice::Iter<'a, String>,
    option: &str,
) -> Result<&'a str, String> {
    match rest.next() {
        Some(value) if !value.starts_with("--") => Ok(value.as_str()),
        _ => Err(format!("{option} needs a value")),
    }
}

/// The offset from UTC in seconds of an instant in the machine's own time zone.
///
/// The binary installs this function on its state, so every clock the screen draws is the one the
/// operator reads. A test hands the state a fixed offset instead, because a zone read from the
/// machine would make the same test draw differently on two hosts.
pub fn local_offset(at: EpochMs) -> i64 {
    // SAFETY: `localtime_r` writes into the `tm` handed to it and returns a pointer to that same
    // struct, so the pointer is never read and the struct outlives the call. A null return means
    // the instant could not be broken down, which reads as UTC.
    unsafe {
        // The call names the type of the seconds, since the alias for it changes on musl.
        let seconds = at.div_euclid(1_000) as _;
        let mut tm: libc::tm = std::mem::zeroed();
        if libc::localtime_r(&seconds, &mut tm).is_null() {
            return 0;
        }
        tm.tm_gmtoff
    }
}

/// Runs the screen and returns its exit code.
///
/// The guard restores the terminal however the loop leaves, so it outlives the terminal and
/// is dropped last.
pub fn run(args: Args) -> i32 {
    // The file is read before the guard, so the modes the screen opens with are already its own.
    let args = args.with_settings_file();
    // A screen that crashed with its editor open left its draft file behind, so a start removes
    // every draft whose screen is gone. The sweep reads every name in the shared temp folder,
    // which on a busy machine holds hundreds of thousands and takes seconds to list, so it runs on
    // a thread of its own rather than hold back the first frame. Nothing waits on it: it removes
    // only the drafts of screens that are gone, never this one's, and a sweep cut short by an
    // exit is finished by the next start.
    let temp = std::env::temp_dir();
    let _ = std::thread::Builder::new()
        .name("bots-ui-sweep".to_string())
        .spawn(move || external_editor::sweep_stale_drafts(&temp));
    // A colour-scheme report must never reach crossterm's reader, which would hold it and lose
    // every key after it, so a pseudo-terminal goes in front of that reader before its first read
    // and before the guard sets raw mode, which then lands on the pseudo-terminal. The screen never
    // asks for the reports, but a terminal or a multiplexer can still send one, so it goes in
    // whenever stdin is a terminal and such a report costs no key. It is declared before the
    // guard, so it is uninstalled after the guard has turned every mode off.
    let interposer = if std::io::stdin().is_terminal() {
        input::install().ok()
    } else {
        None
    };
    // Focus reports are always asked for: they decide when a run counts as seen and when a notice
    // is worth posting, and a terminal that never sends one keeps the screen's behaviour unchanged.
    let guard = match terminal::Guard::install_reporting(
        Arc::new(terminal::CrosstermModes),
        args.mouse,
        true,
    ) {
        Ok(guard) => guard,
        Err(error) => {
            eprintln!("bots-ui: the terminal did not open: {error}");
            return 1;
        }
    };

    // A copy thread that cannot start leaves the key loop with no input at all, so the screen stops
    // here rather than draw a frame that takes no key.
    if interposer.is_some() {
        if let Err(error) = input::start() {
            drop(guard);
            drop(interposer);
            eprintln!("bots-ui: the terminal did not open: {error}");
            return 1;
        }
    }

    let mut terminal = match ratatui::Terminal::new(components::pane_frame::LinkRuns::new(
        ratatui::backend::CrosstermBackend::new(std::io::stdout()),
    )) {
        Ok(terminal) => terminal,
        Err(error) => {
            drop(guard);
            eprintln!("bots-ui: the terminal did not open: {error}");
            return 1;
        }
    };

    let exit = app::run_to_exit(
        &mut terminal,
        Box::new(event::TerminalEvents::new(Box::new(event::SystemClock))),
        cli::Program::production(&args.skilled_tree, &args.repo),
        args.options(),
        app::Bell {
            items: args.bell,
            failed: args.bell_failed,
        },
        Some(guard.bracket()),
        Some(app::SettingsStart {
            path: args.settings_file.clone(),
            locks: args.locks,
        }),
    );

    // A hung-up terminal fails ratatui's own cursor restore, and its drop would then report the
    // failure on the same dead terminal and panic. The guard shows the cursor either way.
    if terminal.show_cursor().is_ok() {
        drop(terminal);
    } else {
        std::mem::forget(terminal);
    }
    drop(guard);
    drop(interposer);
    // The modes are off once the guard is gone, so the conversation lands in the shell's own
    // scrollback, or on the pipe stdout names, as plain lines.
    if let Some(text) = &exit.print {
        print_conversation(text, &mut std::io::stdout(), &mut std::io::stderr());
    }
    exit.code
}

/// Writes the conversation the menu's `print` asked for, or one line on `err` when it holds no
/// message, so an empty print still says why nothing came out. A reader that has gone is not an
/// error worth a panic, so the write results are dropped.
pub fn print_conversation(text: &str, out: &mut dyn Write, err: &mut dyn Write) {
    if text.is_empty() {
        let _ = writeln!(err, "bots-ui: print: the conversation holds no message");
        return;
    }
    let _ = out.write_all(text.as_bytes());
    let _ = out.flush();
}

/// Writes the one notice an old `--theme` value earns, and nothing for any other theme, so a
/// launch line that still names the removed theme keeps working and says why the screen is dark.
pub fn write_removed_theme_notice(args: &Args, err: &mut dyn Write) {
    if args.removed_theme {
        let _ = writeln!(err, "bots-ui: {REMOVED_THEME_NOTICE}");
    }
}

/// The whole binary, from argv to exit code.
pub fn main_with(argv: &[String]) -> i32 {
    main_with_env(argv, &Env::default())
}

/// The whole binary, from argv and the environment to exit code.
///
/// The environment is passed in rather than read here, so a test can name it. It can only add
/// mono, it also picks the colour tier, and both apply on the path that runs the screen alone.
/// A stdout that is not a terminal adds mono as well.
pub fn main_with_env(argv: &[String], env: &Env) -> i32 {
    match parse_args(argv) {
        Ok(args) => {
            if args.version {
                // A reader that has already gone must not turn a version request into a panic,
                // so the write result is dropped and the exit code stays clean.
                let _ = writeln!(std::io::stdout(), "{}", version_line());
                0
            } else {
                write_removed_theme_notice(&args, &mut std::io::stderr());
                run(args
                    .with_env_mono(env.no_color, env.term)
                    .with_tty_mono(std::io::stdout().is_terminal())
                    .with_env_tier(env.colorterm, env.term)
                    .with_env_mouse(env.term)
                    .with_tty_mouse(
                        std::io::stdout().is_terminal(),
                        std::io::stdin().is_terminal(),
                    )
                    .with_env_select(env.term_program)
                    .with_env_links(env.term_program)
                    .with_env_no_motion(env.no_motion)
                    .with_env_config(env.xdg_config_home, env.home))
            }
        }
        Err(message) => {
            eprintln!("bots-ui: {message}");
            eprintln!(
                "usage: bots-ui --repo <path> --skilled-tree <path> [--mono] [--ascii] [--bell] [--bell-failed] [--no-mouse] [--no-motion] [--nerd-font] [--theme system|dark|mono] | --version"
            );
            2
        }
    }
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod args {
    use super::*;

    /// The argv a case passes, so the case reads as the command line it names.
    fn strings(items: &[&str]) -> Vec<String> {
        items.iter().map(|item| item.to_string()).collect()
    }

    #[test]
    fn version_flag_prints_the_contract() {
        let parsed = parse_args(&strings(&["--version"])).expect("--version parses");
        assert!(parsed.version);
        assert!(version_line().ends_with(" contract 2"));
        assert_eq!(main_with(&strings(&["--version"])), 0);
    }

    /// `--no-motion` and `BOTS_NO_MOTION=1` each hold the working mark still, and any other value
    /// of the switch leaves the motion on.
    #[test]
    fn no_motion_comes_from_the_flag_or_the_switch() {
        let base = strings(&["--repo", "/r", "--skilled-tree", "/s"]);
        let mut flagged = base.clone();
        flagged.push("--no-motion".to_string());
        let parsed = parse_args(&flagged).expect("--no-motion parses");
        assert!(parsed.no_motion);
        assert!(parsed.options().no_motion);
        let plain = parse_args(&base).expect("the flags parse");
        assert!(!plain.options().no_motion);
        let switched = plain.clone().with_env_no_motion(Some(OsStr::new("1")));
        assert!(switched.options().no_motion);
        for value in ["", "0", "yes"] {
            let kept = plain.clone().with_env_no_motion(Some(OsStr::new(value)));
            assert!(!kept.no_motion, "{value:?} turned motion off");
        }
        // The switch only adds the flag, so an unset switch keeps a parsed `--no-motion`.
        assert!(parsed.with_env_no_motion(None).no_motion);
    }

    #[test]
    fn mono_flag_selects_mono() {
        let parsed = parse_args(&strings(&[
            "--repo",
            "/r",
            "--skilled-tree",
            "/s",
            "--mono",
        ]))
        .expect("the flags parse");
        assert_eq!(parsed.repo, PathBuf::from("/r"));
        assert_eq!(parsed.skilled_tree, PathBuf::from("/s"));
        let options = parsed.options();
        assert!(options.mono);
        assert!(!options.ascii);
    }

    #[test]
    fn ascii_flag_selects_the_ascii_glyphs() {
        let parsed = parse_args(&strings(&[
            "--repo",
            "/r",
            "--skilled-tree",
            "/s",
            "--ascii",
        ]))
        .expect("the flags parse");
        let options = parsed.options();
        assert!(options.ascii);
        assert!(style::Theme::new(&options).ascii);
    }

    /// `--nerd-font` turns the icon tier on and reaches the theme, and a screen without the flag
    /// keeps the icons off.
    #[test]
    fn nerd_font_flag_turns_the_icons_on() {
        let parsed = parse_args(&strings(&[
            "--repo",
            "/r",
            "--skilled-tree",
            "/s",
            "--nerd-font",
        ]))
        .expect("the flags parse");
        let options = parsed.options();
        assert!(options.nerd_font);
        assert!(style::Theme::new(&options).nerd_font);
        let plain = parse_args(&strings(&["--repo", "/r", "--skilled-tree", "/s"]))
            .expect("the flags parse");
        assert!(!plain.options().nerd_font);
    }

    #[test]
    fn bell_flag_is_off_until_argv_asks_for_it() {
        let quiet = parse_args(&strings(&["--repo", "/r", "--skilled-tree", "/s"]))
            .expect("the flags parse");
        assert!(!quiet.bell);

        let ringing = parse_args(&strings(&[
            "--repo",
            "/r",
            "--skilled-tree",
            "/s",
            "--bell",
        ]))
        .expect("the flags parse");
        assert!(ringing.bell);
        assert!(
            !ringing.bell_failed,
            "the failed kind stays off under --bell"
        );

        let failed = parse_args(&strings(&[
            "--repo",
            "/r",
            "--skilled-tree",
            "/s",
            "--bell-failed",
        ]))
        .expect("the flags parse");
        assert!(
            failed.bell && failed.bell_failed,
            "--bell-failed turns both on"
        );
    }

    /// The mouse is captured by default, `--no-mouse` turns it off, `--mouse` is still accepted
    /// and changes nothing, and the choice reaches the view's options.
    #[test]
    fn tx_26_the_mouse_is_on_by_default_and_no_mouse_turns_it_off() {
        let parse = |extra: &[&str]| {
            let mut argv = vec!["--repo", "/r", "--skilled-tree", "/s"];
            argv.extend_from_slice(extra);
            parse_args(&strings(&argv)).expect("the flags parse")
        };
        let plain = parse(&[]);
        assert!(plain.mouse);
        assert!(plain.options().mouse);
        assert!(!parse(&["--no-mouse"]).mouse);
        assert!(!parse(&["--no-mouse"]).options().mouse);
        assert!(parse(&["--mouse"]).mouse);
        assert!(!parse(&["--mouse", "--no-mouse"]).mouse);
    }

    /// A dumb terminal, a piped stdout and an input that is not a terminal never capture the
    /// mouse, whatever argv says.
    #[test]
    fn tx_26_a_dumb_piped_or_closed_terminal_never_captures_the_mouse() {
        let on = parse_args(&strings(&["--repo", "/r", "--skilled-tree", "/s"]))
            .expect("the flags parse");
        assert!(!on.clone().with_env_mouse(Some(OsStr::new("dumb"))).mouse);
        assert!(on.clone().with_env_mouse(Some(OsStr::new("xterm"))).mouse);
        assert!(on.clone().with_env_mouse(None).mouse);
        assert!(!on.clone().with_tty_mouse(false, true).mouse);
        assert!(!on.clone().with_tty_mouse(true, false).mouse);
        assert!(on.clone().with_tty_mouse(true, true).mouse);
    }

    /// The key that selects text past the captured mouse follows the terminal: Fn in macOS
    /// Terminal, Option in iTerm2 and Shift elsewhere, and it reaches the view's options.
    #[test]
    fn tx_26_the_selection_key_follows_the_terminal() {
        assert_eq!(
            select_key(Some(OsStr::new("Apple_Terminal"))),
            SelectKey::Fn
        );
        assert_eq!(select_key(Some(OsStr::new("iTerm.app"))), SelectKey::Option);
        assert_eq!(select_key(Some(OsStr::new("WezTerm"))), SelectKey::Shift);
        assert_eq!(select_key(None), SelectKey::Shift);
        let args = parse_args(&strings(&["--repo", "/r", "--skilled-tree", "/s"]))
            .expect("the flags parse")
            .with_env_select(Some(OsStr::new("iTerm.app")));
        assert_eq!(args.options().select, SelectKey::Option);
    }

    /// Only the terminals that answer an OSC 8 pair are named, so a value the list does not hold
    /// and a name written in another case both wrap no link.
    #[test]
    fn link_terminal_reads_the_allow_list() {
        for name in ["Orca", "iTerm.app", "WezTerm", "ghostty"] {
            assert!(link_terminal(Some(OsStr::new(name))), "{name} reads a link");
        }
        for name in ["Apple_Terminal", "tmux", "vscode", "iterm.app"] {
            assert!(
                !link_terminal(Some(OsStr::new(name))),
                "{name} reads no link"
            );
        }
        assert!(!link_terminal(None), "no TERM_PROGRAM reads no link");
    }

    #[test]
    fn unknown_option_is_a_usage_error() {
        assert_eq!(
            parse_args(&strings(&["--bogus"])),
            Err("unknown option: --bogus".to_string())
        );
        assert_eq!(main_with(&strings(&["--bogus"])), 2);
    }

    #[test]
    fn repo_and_tree_are_required() {
        assert_eq!(parse_args(&[]), Err("--repo is required".to_string()));
        assert_eq!(
            parse_args(&strings(&["--repo", "/r"])),
            Err("--skilled-tree is required".to_string())
        );
        assert_eq!(
            parse_args(&strings(&["--repo", "--mono"])),
            Err("--repo needs a value".to_string())
        );
    }

    /// The environment picks the richest tier the terminal names, so a plain terminal never gets a
    /// value it cannot draw and a truecolor one keeps the palette's own channels.
    #[test]
    fn vr_01_tier_follows_colorterm_then_term() {
        for (colorterm, term, want) in [
            (Some("truecolor"), Some("xterm"), Tier::Rgb),
            (Some("24bit"), None, Tier::Rgb),
            (None, Some("xterm-256color"), Tier::C256),
            (Some("yes"), Some("screen-256color"), Tier::C256),
            (None, Some("xterm"), Tier::C16),
            (None, None, Tier::C16),
        ] {
            let colorterm = colorterm.map(OsStr::new);
            let term = term.map(OsStr::new);
            assert_eq!(env_tier(colorterm, term), want, "COLORTERM {colorterm:?}");
        }
        assert_eq!(Options::default().tier, Tier::C16);
    }

    /// A piped or redirected screen writes the frames NO_COLOR writes, so the flag alone decides
    /// mono when the stdout is a person's terminal.
    #[test]
    fn tx_23_a_stdout_that_is_not_a_terminal_adds_mono() {
        assert!(Args::default().with_tty_mono(false).mono);
        assert!(!Args::default().with_tty_mono(true).mono);
        assert!(
            Args {
                mono: true,
                ..Args::default()
            }
            .with_tty_mono(true)
            .mono
        );
    }

    /// An old launch line that names the removed theme draws dark behind one notice line, the
    /// system theme draws dark with no notice, and dark and mono parse as they always did.
    #[test]
    fn removed_theme_draws_dark_with_one_notice() {
        let parse = |theme: &str| {
            parse_args(&strings(&[
                "--repo",
                "/r",
                "--skilled-tree",
                "/s",
                "--theme",
                theme,
            ]))
            .expect("the theme parses")
        };
        let notice = |args: &Args| {
            let mut err = Vec::new();
            write_removed_theme_notice(args, &mut err);
            String::from_utf8(err).expect("the notice is UTF-8")
        };
        let removed = parse(REMOVED_THEME);
        assert_eq!(removed.theme, ThemeName::Dark);
        assert_eq!(
            notice(&removed),
            format!("bots-ui: {REMOVED_THEME_NOTICE}\n")
        );
        for (value, want) in [
            ("system", ThemeName::System),
            ("dark", ThemeName::Dark),
            ("mono", ThemeName::Mono),
        ] {
            let parsed = parse(value);
            assert_eq!(parsed.theme, want, "--theme {value}");
            assert_eq!(notice(&parsed), "", "--theme {value} prints no notice");
        }
        assert_eq!(
            parse_args(&strings(&["--theme", "pink"])),
            Err("unknown theme: pink (system, dark or mono)".to_string())
        );
    }
}

#[cfg(test)]
mod settings_file {
    use super::*;

    use std::os::unix::fs::PermissionsExt as _;

    use crate::cli::test_dir;

    /// The argv of a plain start, plus what one case adds.
    fn start(extra: &[&str], file: &Path) -> Args {
        let mut argv = vec!["--repo", "/r", "--skilled-tree", "/s"];
        argv.extend_from_slice(extra);
        let argv: Vec<String> = argv.into_iter().map(str::to_string).collect();
        let mut args = parse_args(&argv).expect("the flags parse");
        args.settings_file = Some(file.to_path_buf());
        args
    }

    /// The file under the config folder is the named one, else the one in `HOME`, and a value
    /// that is empty or relative names none.
    #[test]
    fn the_file_stands_under_the_config_folder() {
        let os = OsStr::new;
        let path = |xdg: &str, home: &str| settings_path(Some(os(xdg)), Some(os(home)));
        assert_eq!(
            path("/x", "/h"),
            Some(PathBuf::from("/x").join(SETTINGS_FILE))
        );
        assert_eq!(
            path("", "/h"),
            Some(PathBuf::from("/h/.config").join(SETTINGS_FILE))
        );
        assert_eq!(path("relative", ""), None);
        assert_eq!(settings_path(None, None), None);
    }

    /// What is written reads back whole, the file is the owner's alone, no other file is left
    /// beside it and a link at its name is replaced rather than written through.
    #[test]
    fn a_write_is_whole_private_and_never_through_a_link() {
        let dir = test_dir("settings-file-write");
        let path = dir.join("config").join(SETTINGS_FILE);
        let stored = Stored {
            mono: true,
            mouse: false,
            notices: app::Bell {
                items: true,
                failed: true,
            },
            motion: false,
            ascii: true,
        };
        stored.write(&path).expect("the file is written");
        assert_eq!(Stored::read(&path), Some(stored));
        let mode = std::fs::metadata(&path)
            .expect("it stands")
            .permissions()
            .mode();
        assert_eq!(mode & 0o777, 0o600);

        let target = dir.join("elsewhere");
        std::fs::write(&target, "kept").expect("the target is written");
        std::fs::remove_file(&path).expect("the file goes");
        std::os::unix::fs::symlink(&target, &path).expect("the link is made");
        Stored::default().write(&path).expect("the file is written");
        assert_eq!(std::fs::read_to_string(&target).expect("it reads"), "kept");
        assert!(!std::fs::symlink_metadata(&path)
            .expect("it stands")
            .file_type()
            .is_symlink());
        let folder = path.parent().expect("a folder");
        assert_eq!(std::fs::read_dir(folder).expect("it lists").count(), 1);
    }

    /// A missing, broken, half written or foreign file reads as nothing, and a wrong type or an
    /// unknown value leaves that one choice at its default.
    #[test]
    fn a_bad_file_reads_as_the_defaults() {
        let dir = test_dir("settings-file-bad");
        let path = dir.join("ui.json");
        assert_eq!(Stored::read(&path), None);
        for text in ["", "{\"mouse\":\"of", "[]", "7"] {
            std::fs::write(&path, text).expect("written");
            assert_eq!(Stored::read(&path), None, "{text:?}");
        }
        std::fs::write(
            &path,
            r#"{"theme":"system","mouse":false,"notices":"all","glyphs":"ascii","x":1}"#,
        )
        .expect("written");
        assert_eq!(
            Stored::read(&path),
            Some(Stored {
                ascii: true,
                ..Stored::default()
            })
        );
        assert_eq!(Stored::read(&dir), None, "a folder is no file");
    }

    /// The file decides what nothing else did: a flag and a variable win for this start and the
    /// file keeps its own value.
    #[test]
    fn a_flag_or_a_variable_wins_over_the_file() {
        let dir = test_dir("settings-file-wins");
        let path = dir.join("ui.json");
        let stored = Stored {
            mouse: false,
            motion: true,
            ascii: true,
            ..Stored::default()
        };
        stored.write(&path).expect("written");
        let plain = start(&[], &path).with_settings_file();
        assert!(!plain.mouse && plain.ascii && !plain.mono && !plain.no_motion);
        let held = start(&["--mouse", "--theme", "mono"], &path)
            .with_env_mono(Some(OsStr::new("1")), None)
            .with_env_no_motion(Some(OsStr::new("1")))
            .with_settings_file();
        assert!(held.mouse && held.mono && held.no_motion);
        assert_eq!(held.locks.mouse, Some("--mouse"));
        assert_eq!(held.locks.theme, Some("NO_COLOR"));
        assert_eq!(held.locks.motion, Some("BOTS_NO_MOTION"));
        assert_eq!(held.locks.glyphs, None);
        assert_eq!(Stored::read(&path), Some(stored));
    }
}
