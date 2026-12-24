mod chat;
mod form;
#[cfg(test)]
mod tests;
mod theme;
mod ui;
use crossterm::event::{self, Event, KeyCode as K, KeyEvent, KeyEventKind, KeyModifiers as M};
use form::Form;
use ratatui::{backend::TestBackend, prelude::*};
use std::{
    io::{self, Write},
    process::ExitCode,
    time::{Duration, Instant},
};
use theme::*;
use ui::*;

const SCENES: [&str; 14] = [
    "empty",
    "rest",
    "work",
    "edit",
    "command",
    "steer",
    "ask",
    "ask-one",
    "approve",
    "slash",
    "bots",
    "other-asks",
    "failed",
    "multiline",
];
const BOTS: [&str; 3] = ["release-notes", "price-watch", "shop-helper"];
const COMMANDS: [(&str, &str); 16] = [
    ("run", "Start a run now"),
    ("resume", "Resume the schedule"),
    ("refresh", "Refresh bot information"),
    ("rename", "Rename this conversation"),
    ("runs", "Show recent runs"),
    ("bots", "Switch bots"),
    ("model", "Select model"),
    ("scoped-models", "Choose available models"),
    ("thinking", "Toggle thought details"),
    ("stop", "Stop this run"),
    ("pause", "Hold the schedule"),
    ("enable", "Enable this bot"),
    ("disable", "Disable this bot"),
    ("health", "Check bot status"),
    ("clear", "Clear the conversation"),
    ("help", "Show shortcuts"),
];

struct App {
    chats: Vec<Chat>,
    active: usize,
    picker: Option<usize>,
    // The side panel variant keeps the bot list on screen; only its focus comes and goes.
    sidebar: bool,
    ms: u64,
}
struct Chat {
    scene: &'static str,
    bot: &'static str,
    draft: Editor,
    queued: String,
    messages: Vec<String>,
    expanded: bool,
    folded: bool,
    scroll: usize,
    menu: Option<usize>,
    form: Option<Form>,
    notice: String,
    live_tail: bool,
}
const DRAFT: &str = "Also check the receipt mail.\nThe discount line should come before the tax line.\nKeep the old wording for gift cards.";
impl Chat {
    fn new(scene: &'static str, bot: &'static str, b: bool) -> Self {
        let slash = scene == "slash";
        Self {
            scene,
            bot,
            draft: Editor::new(match scene {
                "slash" => "/",
                "multiline" => DRAFT,
                _ => "",
            }),
            queued: if scene == "steer" {
                "Then look at the receipt mail.".into()
            } else {
                String::new()
            },
            messages: vec![],
            expanded: false,
            folded: b && scene == "rest",
            scroll: 0,
            menu: slash.then_some(0),
            form: Form::new(scene, b),
            notice: String::new(),
            live_tail: b,
        }
    }
    fn pending(&self) -> bool {
        self.form.as_ref().is_some_and(|f| !f.sent)
    }
    fn busy(&self) -> bool {
        matches!(self.scene, "watch" | "work" | "edit" | "command" | "steer") || self.pending()
    }
    fn matches(&self) -> Vec<(&'static str, &'static str)> {
        let q = self
            .draft
            .text
            .trim_start_matches('/')
            .trim()
            .to_lowercase();
        COMMANDS
            .iter()
            .copied()
            .filter(|(name, _)| name.contains(&q))
            .collect()
    }
    fn key(&mut self, k: KeyEvent) -> bool {
        let ctrl = k.modifiers.contains(M::CONTROL);
        match k.code {
            K::PageUp => {
                self.scroll = self.scroll.saturating_add(10);
                return false;
            }
            K::PageDown => {
                self.scroll = self.scroll.saturating_sub(10);
                return false;
            }
            K::Char('o') if ctrl => {
                self.expanded = !self.expanded;
                self.notice = format!(
                    "Tool output: {}",
                    if self.expanded {
                        "expanded"
                    } else {
                        "collapsed"
                    }
                );
                self.scroll = 0;
                return false;
            }
            K::Char('t') if ctrl => {
                self.folded = !self.folded;
                self.scroll = 0;
                return false;
            }
            _ => (),
        }
        if let Some(f) = self.form.as_mut().filter(|f| !f.sent) {
            // A plain terminal sends Ctrl+] as byte 0x1D, which crossterm reports as Ctrl+5.
            if (ctrl && matches!(k.code, K::Char(']' | '5'))) || k.code == K::Char('\u{1d}') {
                f.collapsed = !f.collapsed;
                f.sync();
                self.scroll = 0;
                return false;
            }
            if !f.collapsed {
                f.key(k);
                self.scroll = 0;
                return false;
            }
        }
        self.scroll = 0;
        self.notice.clear();
        if let Some(i) = self.menu {
            let list = self.matches();
            match k.code {
                K::Esc => {
                    self.menu = None;
                    return false;
                }
                K::Up | K::Down => {
                    self.menu = Some(cycle(i, list.len(), k.code == K::Up));
                    return false;
                }
                K::Tab | K::Enter => {
                    if let Some(&(name, desc)) = list.get(i) {
                        self.menu = None;
                        if k.code == K::Tab {
                            self.draft = Editor::new(&format!("/{name} "));
                            return false;
                        }
                        self.draft = Editor::default();
                        match name {
                            "bots" => return true,
                            "thinking" => self.folded = !self.folded,
                            "help" => {
                                self.notice = format!(
                                    "{} bots · {} question · Ctrl+O tools · Ctrl+T thoughts · Shift+Enter or Ctrl+J newline · Ctrl+Q quit",
                                    alt("S"),
                                    alt("N")
                                )
                            }
                            "runs" => self.notice = "Latest run · 66 tests passed".into(),
                            "model" => self.notice = "Current model · demo • high".into(),
                            _ => self.notice = format!("/{name} · {desc} (preview)"),
                        }
                    }
                    return false;
                }
                _ => (),
            }
        }
        match k.code {
            K::Up if k.modifiers.contains(M::ALT) && !self.queued.is_empty() => {
                self.draft = Editor::new(&format!(
                    "{}{}",
                    std::mem::take(&mut self.queued),
                    self.draft.text
                ));
                self.menu = None
            }
            K::Char('c') if ctrl => {
                self.draft = Editor::default();
                self.menu = None
            }
            // Pi queues a follow-up on Alt+Enter while the bot works; idle, the key only adds a line.
            K::Enter if k.modifiers == M::ALT && self.busy() => self.send(),
            K::Enter if k.modifiers.is_empty() => {
                if self.draft.text.trim().starts_with('/') {
                    self.menu = Some(0);
                    return self.key(k);
                }
                self.send()
            }
            _ => {
                if self.draft.key(k) {
                    self.menu = self.draft.text.starts_with('/').then_some(0)
                }
            }
        }
        false
    }
}
impl Chat {
    fn send(&mut self) {
        let msg = self.draft.text.trim().to_owned();
        if msg.is_empty() {
            return;
        }
        if self.busy() {
            if !self.queued.is_empty() {
                self.queued.push(' ')
            }
            self.queued.push_str(&msg.replace('\n', " "))
        } else {
            self.messages.push(msg)
        }
        self.draft = Editor::default()
    }
}
impl App {
    fn new(scene: &'static str, b: bool) -> Self {
        let other = matches!(scene, "bots" | "other-asks");
        Self {
            chats: vec![
                Chat::new(if other { "release" } else { "empty" }, BOTS[0], b),
                Chat::new("watch", BOTS[1], b),
                Chat::new(scene, BOTS[2], b),
            ],
            active: 2,
            picker: (scene == "bots").then_some(0),
            sidebar: b && scene == "bots",
            ms: 0,
        }
    }
    fn switch(&mut self, i: usize) {
        for j in [self.active, i] {
            if let Some(f) = self.chats.get_mut(j).and_then(|c| c.form.as_mut()) {
                f.hide()
            }
        }
        if let Some(f) = self
            .chats
            .get_mut(self.active)
            .and_then(|c| c.form.as_mut())
        {
            f.disarm()
        }
        if i != self.active {
            let from = self.chats.get(self.active).map_or("", |c| c.bot);
            if let Some(c) = self.chats.get_mut(i) {
                c.notice = format!("Switched from {from} · {} for all bots", alt("S"))
            }
        }
        self.active = i;
        self.picker = None;
    }
    fn key(&mut self, k: KeyEvent) {
        self.route(k);
        // Focus can move on any key; the open question learns it now, not at the next frame,
        // so a burst of keys cannot reach a deciding line that the list just covered.
        let blur = self.picker.is_some();
        if let Some(f) = self
            .chats
            .get_mut(self.active)
            .and_then(|c| c.form.as_mut())
        {
            f.blur = blur;
            f.sync()
        }
    }
    fn route(&mut self, k: KeyEvent) {
        if k.kind != KeyEventKind::Press {
            return;
        }
        // Ctrl+G is Pi's external editor and most Ctrl letters are taken by Pi or by the app.
        // Alt+S is free in both, pairs with Alt+N, and /bots reaches the same list without a chord.
        // The list opens on demand as a panel above the footer, not as a full-height page: the
        // operator chose that shape, and it keeps the transcript and the draft in view.
        if k.modifiers == M::ALT && matches!(k.code, K::Char('s' | 'S')) {
            self.picker = if self.picker.is_some() {
                None
            } else {
                Some(self.active)
            };
            return;
        }
        if k.modifiers.contains(M::ALT) && k.code == K::Char('n') {
            if let Some(i) = (1..=self.chats.len())
                .map(|n| (self.active + n) % self.chats.len())
                .find(|&i| self.chats.get(i).is_some_and(Chat::pending))
            {
                self.switch(i);
                if let Some(f) = self.chats.get_mut(i).and_then(|c| c.form.as_mut()) {
                    f.collapsed = false
                }
            }
            return;
        }
        if let Some(i) = self.picker {
            match k.code {
                K::Esc => self.picker = None,
                K::Up | K::Down => {
                    let order = self.order();
                    let at = order.iter().position(|&j| j == i).unwrap_or(0);
                    let next = cycle(at, order.len(), k.code == K::Up);
                    self.picker = order.get(next).copied().or(Some(i))
                }
                K::Enter => self.switch(i),
                _ => (),
            }
        } else if self.chats.get_mut(self.active).is_some_and(|c| c.key(k)) {
            self.picker = Some(self.active)
        }
    }
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("error: {e:#}");
            ExitCode::from(2)
        }
    }
}
fn invalid() -> io::Error {
    io::Error::new(
        io::ErrorKind::InvalidInput,
        "pi_chat <scene> [--variant a|b] [--still] [--dump WxH]",
    )
}
fn run() -> io::Result<()> {
    let mut args = std::env::args().skip(1);
    let name = args.next().ok_or_else(invalid)?;
    let scene = SCENES
        .into_iter()
        .find(|&s| s == name)
        .ok_or_else(invalid)?;
    let (mut b, mut still, mut dump) = (false, false, None);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--still" => still = true,
            "--variant" => {
                b = match args.next().as_deref() {
                    Some("a") => false,
                    Some("b") => true,
                    _ => return Err(invalid()),
                }
            }
            "--dump" => {
                let size = args.next().ok_or_else(invalid)?;
                let (w, h) = size.split_once(['x', 'X']).ok_or_else(invalid)?;
                let dim = |v: &str| {
                    v.parse::<u16>()
                        .ok()
                        .filter(|n| (1..=1000).contains(n))
                        .ok_or_else(invalid)
                };
                dump = Some((dim(w)?, dim(h)?));
            }
            _ => return Err(invalid()),
        }
    }
    let mut app = App::new(scene, b);
    if let Some((w, h)) = dump {
        let mut t = Terminal::new(TestBackend::new(w, h)).unwrap_or_else(|never| match never {});
        t.draw(|f| app.draw(f))
            .unwrap_or_else(|never| match never {});
        let mut out = io::stdout().lock();
        for row in t.backend().buffer().content.chunks(usize::from(w)) {
            let line: String = row.iter().map(|c| c.symbol()).collect();
            if let Err(e) = writeln!(out, "{}", line.trim_end()) {
                if e.kind() != io::ErrorKind::BrokenPipe {
                    return Err(e);
                }
                break;
            }
        }
        return Ok(());
    }
    let mut terminal = ratatui::try_init()?;
    let result = (|| {
        let start = Instant::now();
        loop {
            if !still {
                app.ms = u64::try_from(start.elapsed().as_millis()).unwrap_or_default()
            }
            terminal.draw(|f| app.draw(f))?;
            if event::poll(Duration::from_millis(50))? {
                if let Event::Key(k) = event::read()? {
                    if k.modifiers.contains(M::CONTROL) && k.code == K::Char('q') {
                        break Ok(());
                    }
                    app.key(k)
                }
            }
        }
    })();
    ratatui::restore();
    result
}
