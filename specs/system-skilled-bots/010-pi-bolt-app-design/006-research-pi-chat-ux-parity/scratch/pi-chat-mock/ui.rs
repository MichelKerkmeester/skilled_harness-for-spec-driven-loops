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
            K::Enter if !k.modifiers.is_empty() => {
                self.text.insert(idx, '\n');
                self.pos += 1;
                return true;
            }
            _ => (),
        }
        false
    }
    pub(super) fn rows(&self, w: usize, cap: usize) -> Rows {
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
                r.push_span(part.reversed())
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
    fn editor(&self, w: usize, h: usize) -> Rows {
        let mut rows = vec![rule(w, RULE)];
        for (i, mut line) in self
            .draft
            .rows(w - 3, (h * 3 / 10).max(5))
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
                    s(*desc, if active { ACC } else { SUB }),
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
            let hint = format!("? {name} needs you · Alt+N");
            if place.width() + hint.len() >= w {
                place = row(self.bot, QUIET)
            }
            place = join(place, row(hint, ACC), w)
        }
        let stats = match self.scene {
            "empty" => "0.0%/200k (auto)",
            "work" => "1.3%/200k (auto)",
            "command" | "steer" => "↑92k ↓238 9.2%/200k (auto)",
            "slash" => "↑18k ↓124 9.3%/200k (auto)",
            "failed" => "↑37k ↓12 9.2%/200k (auto)",
            "ask" | "ask-one" if self.pending() => "↑37k ↓160 9.2%/200k (auto)",
            "ask" | "ask-one" => "↑55k ↓198 9.2%/200k (auto)",
            _ => "↑74k ↓214 9.2%/200k (auto)",
        };
        vec![place, join(row(stats, QUIET), row("demo • high", QUIET), w)]
    }
    pub(super) fn page(&mut self, w: usize, h: usize, ms: u64, attention: Option<&str>) -> Rows {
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
            bottom.push(row(" ↳ Alt+Up to edit queued follow-up", QUIET));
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
                bottom.push(row(" Ctrl+] to expand · answers saved locally", QUIET))
            }
            bottom.extend(self.editor(w, h))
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
        let side = self.b && self.picker.is_some() && w >= 108;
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
        let mut rows = chat.page(width, h, self.ms, attention);
        if let Some(i) = self.picker {
            let mut list = vec![row(" Bots", BOLD).bold(), Row::default()];
            for (j, c) in self.chats.iter().enumerate() {
                let (title, color, glyph) = if c.pending() {
                    ("Needs you", ACC, "?")
                } else if c.busy() {
                    ("Working", OK, "✻")
                } else {
                    ("Done", QUIET, "✓")
                };
                list.push(row(format!(" {title}"), color));
                let name = format!(
                    " {} {glyph} {}{}",
                    if i == j { "❯" } else { " " },
                    c.bot,
                    if j == self.active { " · here" } else { "" }
                );
                list.push(if i == j {
                    row(name, BOLD).bg(BAND)
                } else {
                    row(name, BODY)
                });
                list.push(Row::default())
            }
            list.push(row(" ↑↓ choose · Enter open", SUB));
            list.push(row(" Esc back · Ctrl+G bots", QUIET));
            if side {
                list.resize(h, Row::default());
                rows = list
                    .into_iter()
                    .zip(rows)
                    .map(|(mut a, b)| {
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
            } else {
                let mut panel = vec![rule(w, ACC)];
                panel.extend(list);
                panel.push(rule(w, ACC));
                let at = h.saturating_sub(panel.len() + 2);
                rows.splice(at..h - 2, panel);
            }
        }
        for (y, r) in (0..area.height).zip(rows) {
            f.render_widget(r, Rect::new(0, y, area.width, 1))
        }
    }
}
