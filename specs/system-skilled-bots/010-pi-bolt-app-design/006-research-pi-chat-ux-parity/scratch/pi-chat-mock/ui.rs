use super::*;
pub(super) type Row = Line<'static>;
pub(super) type Part = Span<'static>;
pub(super) type Rows = Vec<Row>;
pub(super) const ACC: Color = Color::from_u32(0xa798d7);
pub(super) const SPIN: Color = Color::from_u32(0xa08ed5);
pub(super) const RULE: Color = Color::from_u32(0x9776e5);
pub(super) const BAND: Color = Color::from_u32(0x213b49);
pub(super) const DIM: Color = Color::from_u32(0x7d7d7e);
pub(super) const QUIET: Color = Color::from_u32(0x7e888e);
pub(super) const SUB: Color = Color::from_u32(0x9da5a9);
pub(super) const BOLD: Color = Color::from_u32(0xdee0e1);
pub(super) const TREE: Color = Color::from_u32(0x3f3f40);
pub(super) const OK: Color = Color::from_u32(0x68b78d);
pub(super) const BAD: Color = Color::from_u32(0xea7f81);
// Another bot that needs the operator is the one thing on the page that is not lavender.
pub(super) const ATTN: Color = Color::from_u32(0xd77757);
pub(super) const BODY: Color = Color::Reset;
pub(super) fn s(text: impl Into<String>, c: Color) -> Part {
    Span::styled(text.into(), Style::new().fg(c))
}
pub(super) fn row(text: impl Into<String>, c: Color) -> Row {
    Line::from(s(text, c))
}
pub(super) fn rule(w: usize, c: Color) -> Row {
    row("─".repeat(w), c)
}
pub(super) fn join(mut left: Row, right: Row, w: usize) -> Row {
    left.push_span(" ".repeat(w.saturating_sub(left.width() + right.width())));
    left.spans.extend(right.spans);
    left
}
pub(super) fn cycle(i: usize, count: usize, back: bool) -> usize {
    let n = count.max(1);
    (i + if back { n - 1 } else { 1 }) % n
}
/// Names a modifier key the way the platform does, so hints match the keyboard in front of the operator.
pub(super) fn alt(key: &str) -> String {
    let name = if cfg!(target_os = "macos") { "Option" } else { "Alt" };
    format!("{name}+{key}")
}
pub(super) fn clip(text: &str, w: usize) -> String {
    if Line::from(text).width() <= w {
        return text.into();
    }
    // Wrapping trims leading spaces, so the indent is put back by hand.
    let body = text.trim_start();
    let indent = &text[..text.len() - body.len()];
    let mut out = indent.to_string();
    out.push_str(
        &wrap(body, w.saturating_sub(1 + indent.len()))
            .into_iter()
            .next()
            .unwrap_or_default(),
    );
    out.push('…');
    out
}
pub(super) fn wrap(text: &str, w: usize) -> Vec<String> {
    let mut lines = vec![];
    for para in text.split('\n') {
        let mut line = String::new();
        for word in para.split_whitespace() {
            if !line.is_empty() {
                if Line::from(line.as_str()).width() + 1 + Line::from(word).width() > w {
                    lines.push(std::mem::take(&mut line))
                } else {
                    line.push(' ')
                }
            }
            for ch in word.chars() {
                if Line::from(line.as_str()).width() + Span::raw(ch.to_string()).width() > w {
                    lines.push(std::mem::take(&mut line))
                }
                line.push(ch)
            }
        }
        lines.push(line)
    }
    lines
}
#[derive(Default)]
pub(super) struct Editor {
    pub(super) text: String,
    pos: usize,
}
impl Editor {
    pub(super) fn new(t: &str) -> Self {
        Self {
            text: t.into(),
            pos: t.chars().count(),
        }
    }
    pub(super) fn key(&mut self, k: KeyEvent) -> bool {
        let ctrl = k.modifiers.contains(M::CONTROL);
        let idx = self
            .text
            .char_indices()
            .nth(self.pos)
            .map_or(self.text.len(), |(i, _)| i);
        match k.code {
            K::Left => self.pos = self.pos.saturating_sub(1),
            K::Char('b') if ctrl => self.pos = self.pos.saturating_sub(1),
            K::Right => self.pos = (self.pos + 1).min(self.text.chars().count()),
            K::Home => self.pos = 0,
            K::End => self.pos = self.text.chars().count(),
            K::Backspace if self.pos > 0 => {
                self.pos -= 1;
                if let Some((i, _)) = self.text.char_indices().nth(self.pos) {
                    self.text.remove(i);
                }
                return true;
            }
            K::Delete if idx < self.text.len() => {
                self.text.remove(idx);
                return true;
            }
            K::Char(c) if !ctrl && !c.is_control() => {
                self.text.insert(idx, c);
                self.pos += 1;
                return true;
            }
            // Pi inserts a newline on Shift+Enter and Ctrl+J. Most terminals send Shift+Enter
            // as a plain Return, so Ctrl+J and Alt+Enter are the keys that always arrive.
            K::Enter if !k.modifiers.is_empty() => {
                self.text.insert(idx, '\n');
                self.pos += 1;
                return true;
            }
            K::Char('j') if ctrl => {
                self.text.insert(idx, '\n');
                self.pos += 1;
                return true;
            }
            _ => (),
        }
        false
    }
    pub(super) fn rows(&self, w: usize, cap: usize) -> Rows {
        self.rows_in(w, cap, true)
    }
    /// Without focus the cursor block is left out, so only one place on screen looks ready for keys.
    pub(super) fn rows_in(&self, w: usize, cap: usize, focus: bool) -> Rows {
        let mut rows = vec![];
        let mut r = Row::default();
        let mut cursor = 0;
        for (i, c) in self.text.chars().chain([' ']).enumerate() {
            let part = s(if c == '\n' { ' ' } else { c }.to_string(), BODY);
            if r.width() + part.width() > w {
                rows.push(std::mem::take(&mut r))
            }
            if i == self.pos {
                cursor = rows.len();
                r.push_span(if focus { part.reversed() } else { part })
            } else {
                r.push_span(part)
            }
            if c == '\n' {
                rows.push(std::mem::take(&mut r))
            }
        }
        rows.push(r);
        rows.into_iter()
            .skip((cursor + 1).saturating_sub(cap))
            .take(cap)
            .collect()
    }
}
impl Chat {
    fn editor(&self, w: usize, h: usize, focus: bool) -> Rows {
        let mut rows = vec![rule(w, RULE)];
        for (i, mut line) in self
            .draft
            .rows_in(w - 3, (h * 3 / 10).max(5), focus)
            .into_iter()
            .enumerate()
        {
            line.spans
                .insert(0, s(if i == 0 { " ❯ " } else { "   " }, DIM));
            rows.push(line)
        }
        rows.push(rule(w, RULE));
        if let Some(i) = self.menu {
            let list = self.matches();
            for (j, (name, desc)) in list.iter().enumerate().skip(i.saturating_sub(4)).take(5) {
                let active = i == j;
                rows.push(Line::from(vec![
                    s(if active { "   → " } else { "     " }, ACC),
                    s(format!("{name:15}"), if active { ACC } else { BODY }),
                    s(
                        if *name == "bots" {
                            format!("{desc}  {}", alt("S"))
                        } else {
                            desc.to_string()
                        },
                        if active { ACC } else { SUB },
                    ),
                ]))
            }
            if list.len() > 5 {
                rows.push(row(format!("     ({}/{})", i + 1, list.len()), SUB))
            }
            if list.is_empty() {
                rows.push(row("     No matching commands", QUIET))
            }
        }
        rows
    }
    fn footer(&self, w: usize, attention: Option<&str>) -> Rows {
        let mut place = row(format!("~/storefront (main) · {}", self.bot), QUIET);
        if let Some(name) = attention {
            let mut hint = format!("? {name} needs you · {}", alt("N"));
            if place.width() + hint.chars().count() >= w {
                place = row(self.bot, QUIET)
            }
            if place.width() + hint.chars().count() >= w {
                hint = format!("? 1 needs you · {}", alt("N"))
            }
            place = join(place, row(hint, ATTN), w)
        }
        let stats = match self.scene {
            "empty" => "0.0%/200k (auto)",
            "work" => "1.3%/200k (auto)",
            "command" | "steer" => "↑92k ↓238 9.2%/200k (auto)",
            "slash" => "↑18k ↓124 9.3%/200k (auto)",
            "failed" => "↑37k ↓12 9.2%/200k (auto)",
            "ask" | "ask-one" if self.pending() => "↑37k ↓160 9.2%/200k (auto)",
            "release" => "↑12k ↓88 3.1%/200k (auto)",
            "watch" => "↑4k ↓16 1.0%/200k (auto)",
            "ask" | "ask-one" => "↑55k ↓198 9.2%/200k (auto)",
            _ => "↑74k ↓214 9.2%/200k (auto)",
        };
        vec![place, join(row(stats, QUIET), row("demo • high", QUIET), w)]
    }
    pub(super) fn page(
        &mut self,
        w: usize,
        h: usize,
        ms: u64,
        attention: Option<&str>,
        focus: bool,
    ) -> Rows {
        if let Some(f) = self.form.as_mut() {
            f.blur = !focus;
            f.sync()
        }
        let mut top = self.history(w, ms);
        let mut bottom = vec![];
        if !self.queued.is_empty() {
            let lines = wrap(&self.queued, w - 20);
            for (i, t) in lines.iter().take(2).enumerate() {
                let prefix = if i == 0 {
                    " Queued follow-up: "
                } else {
                    "                   "
                };
                bottom.push(row(format!("{prefix}{t}"), QUIET))
            }
            bottom.push(row(format!(" ↳ {} to edit queued follow-up", alt("Up")), QUIET));
            bottom.push(Row::default())
        }
        if let Some(status) = self.status(ms) {
            bottom.push(status);
            bottom.push(Row::default())
        }
        if let Some(f) = self.form.as_ref().filter(|f| !f.sent && !f.collapsed) {
            bottom.extend(f.render(w, h))
        } else {
            if self.pending() {
                // The editor stays usable while a question is folded; the hint says where typing goes.
                bottom.push(row(
                    " Ctrl+] to expand · typing queues a follow-up · answers are kept",
                    QUIET,
                ))
            }
            bottom.extend(self.editor(w, h, focus))
        }
        bottom.extend(self.footer(w, attention));
        let available = h.saturating_sub(bottom.len());
        self.scroll = self.scroll.min(top.len().saturating_sub(available));
        top.truncate(top.len() - self.scroll);
        let skip = top.len().saturating_sub(available);
        let mut rows: Rows = top.into_iter().skip(skip).collect();
        rows.resize(available, Row::default());
        rows.extend(bottom);
        rows
    }
}
impl App {
    pub(super) fn draw(&mut self, f: &mut Frame) {
        let area = f.area();
        let (w, h) = (usize::from(area.width), usize::from(area.height));
        if w < 60 || h < 20 {
            f.render_widget("Resize to 60 × 20 or larger", area);
            return;
        }
        // The side panel needs 108 columns; narrower, the same keys open the full-width list.
        let side = self.sidebar && w >= 108;
        let width = if side { w - 28 } else { w };
        let attention = self
            .chats
            .iter()
            .enumerate()
            .find(|(i, c)| *i != self.active && c.pending())
            .map(|(_, c)| c.bot);
        let Some(chat) = self.chats.get_mut(self.active) else {
            return;
        };
        let mut rows = chat.page(width, h, self.ms, attention, self.picker.is_none());
        if side {
            let mut list = self.side_list(self.picker);
            list.resize(h, Row::default());
            rows = list
                .into_iter()
                .zip(rows)
                .map(|(mut a, b)| {
                    // The selection band runs to the divider, not just under the text.
                    a.push_span(" ".repeat(27usize.saturating_sub(a.width())));
                    let bg = a.style.bg.unwrap_or(BODY);
                    for p in &mut a.spans {
                        p.style.bg = Some(bg)
                    }
                    a.style = Style::default();
                    let mut line = join(a, row("│", TREE), 28);
                    for mut p in b.spans {
                        p.style = b.style.patch(p.style);
                        line.push_span(p)
                    }
                    line
                })
                .collect()
        } else if let Some(i) = self.picker {
            let mut panel = vec![rule(w, ACC)];
            panel.extend(self.wide_list(i, w));
            panel.push(rule(w, ACC));
            let at = h.saturating_sub(panel.len() + 2);
            rows.splice(at..h - 2, panel);
        }
        for (y, r) in (0..area.height).zip(rows) {
            f.render_widget(r, Rect::new(0, y, area.width, 1))
        }
    }
}
impl App {
    /// Bots grouped the way the operator triages them: who waits for an answer, who works, who is done.
    pub(super) fn order(&self) -> Vec<usize> {
        let rank = |c: &Chat| {
            if c.pending() {
                0
            } else if c.busy() {
                1
            } else {
                2
            }
        };
        let mut order: Vec<usize> = (0..self.chats.len()).collect();
        order.sort_by_key(|&j| self.chats.get(j).map_or(3, rank));
        order
    }
    fn state(c: &Chat) -> (&'static str, Color, &'static str) {
        if c.pending() {
            ("Needs you", ATTN, "?")
        } else if c.busy() {
            ("Working", OK, "✻")
        } else {
            ("Done", QUIET, "✓")
        }
    }
    fn wide_list(&self, i: usize, w: usize) -> Rows {
        let waiting = self.chats.iter().filter(|c| c.pending()).count();
        let mut head = Line::from(vec![
            s(" Bots", BOLD).bold(),
            s(format!(" · {}", self.chats.len()), SUB),
        ]);
        if waiting > 0 {
            head = join(head, row(format!("? {waiting} needs you "), ATTN), w)
        }
        let mut list = vec![head];
        let mut last = "";
        let name_w = self.chats.iter().map(|c| c.bot.len()).max().unwrap_or(0) + 3;
        for j in self.order() {
            let Some(c) = self.chats.get(j) else { continue };
            let (title, color, glyph) = Self::state(c);
            if title != last {
                list.push(Row::default());
                list.push(row(format!(" {title}"), color));
                last = title;
            }
            let on = i == j;
            let (about, age) = c.about();
            let age = if j == self.active { "here" } else { age };
            let room = w.saturating_sub(name_w + 5 + age.len() + 3);
            let about = clip(&about, room);
            let left = Line::from(vec![
                s(if on { " ❯ " } else { "   " }, ACC),
                s(glyph, color),
                s(format!(" {:name_w$}", c.bot), if on { BOLD } else { BODY }),
                s(about, if on { BODY } else { SUB }),
            ]);
            let line = join(left, row(format!("{age} "), QUIET), w);
            list.push(if on { line.bg(BAND) } else { line });
        }
        list.push(Row::default());
        list.push(row(format!(" ↑↓ choose · Enter open · Esc back · {} or /bots", alt("S")), QUIET));
        list
    }
    /// With focus the list shows the arrow and band; without it only the open bot is marked, in bold.
    fn side_list(&self, picker: Option<usize>) -> Rows {
        let focus = picker.is_some();
        let i = picker.unwrap_or(self.active);
        let mut list = vec![row(" Bots", BOLD).bold()];
        let mut last = "";
        for j in self.order() {
            let Some(c) = self.chats.get(j) else { continue };
            let (title, color, glyph) = Self::state(c);
            if title != last {
                list.push(Row::default());
                list.push(row(format!(" {title}"), color));
                last = title;
            }
            let on = focus && i == j;
            let here = j == self.active;
            let name = Line::from(vec![
                s(if on { " ❯ " } else { "   " }, ACC),
                s(glyph, color),
                s(
                    format!(" {}{}", c.bot, if j == self.active { " · here" } else { "" }),
                    if on || here { BOLD } else { BODY },
                ),
            ]);
            let name = if here && !on { name.bold() } else { name };
            // Two lines of 22 cells say what a bot needs; only a longer line ends in an ellipsis.
            let text = c.about().0;
            let lines = wrap(&text, 22);
            let mut about = vec![lines.first().cloned().unwrap_or_default()];
            if lines.len() > 1 {
                let rest = text.get(about[0].len()..).unwrap_or_default().trim_start();
                about.push(clip(rest, 22))
            }
            list.push(if on { name.bg(BAND) } else { name });
            for t in about {
                let line = row(format!("     {t}"), SUB);
                list.push(if on { line.bg(BAND) } else { line })
            }
        }
        list.push(Row::default());
        if focus {
            list.push(row(" ↑↓ choose · Enter open", SUB));
            list.push(row(format!(" Esc or {} to chat", alt("S")), QUIET));
        } else {
            list.push(row(format!(" {} to choose a bot", alt("S")), QUIET));
        }
        list
    }
}
