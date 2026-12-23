use super::*;
const DELETE: &str = "rm -r dist/2025-*";
struct Question {
    name: &'static str,
    prompt: &'static str,
    options: &'static [(&'static str, &'static str)],
    multi: bool,
    focus: usize,
    chosen: Vec<usize>,
    custom: String,
    note: String,
}
impl Question {
    fn new(
        name: &'static str,
        prompt: &'static str,
        options: &'static [(&'static str, &'static str)],
    ) -> Self {
        Self {
            name,
            prompt,
            options,
            multi: name == "Where",
            focus: 0,
            chosen: vec![],
            custom: String::new(),
            note: String::new(),
        }
    }
    fn answer(&self) -> String {
        self.chosen
            .iter()
            .map(|&i| self.options.get(i).map_or(self.custom.as_str(), |v| v.0))
            .collect::<Vec<_>>()
            .join(", ")
    }
    fn select(&mut self) {
        if self.multi && self.chosen.contains(&self.focus) {
            self.chosen.retain(|i| *i != self.focus)
        } else {
            if !self.multi {
                self.chosen.clear()
            }
            self.chosen.push(self.focus);
            self.chosen.sort_unstable()
        }
    }
}
pub(super) struct Form {
    questions: Vec<Question>,
    tab: usize,
    review_choice: usize,
    overall: String,
    edit: Option<(bool, Editor)>,
    pub(super) approval: bool,
    pub(super) collapsed: bool,
    pub(super) sent: bool,
    compact: bool,
    guard: Option<Instant>,
}
impl Form {
    pub(super) fn new(scene: &str, b: bool) -> Option<Self> {
        let questions = match scene {
            "approve" => vec![Question::new(
                "Permission",
                "Delete the old build folders?",
                &[("Allow once", ""), ("Deny and give instructions", "")],
            )],
            "release" => vec![Question::new(
                "Audience",
                "Who should see the release notes?",
                &[
                    ("Customers", "Explain how discount codes work."),
                    ("Support team", "Include the test results."),
                ],
            )],
            "ask" | "ask-one" => {
                let mut qs = vec![Question::new(
                    "Discount rule",
                    "How should two codes on one cart combine?",
                    &[
                        (
                            "Best code wins",
                            "Only the code that saves the customer most is applied.",
                        ),
                        ("Add them up", "Every code counts once, on the full price."),
                        (
                            "Refuse the second",
                            "The cart keeps the first code and says why.",
                        ),
                    ],
                )];
                if scene == "ask" {
                    qs.push(Question::new(
                        "Where",
                        "Which places should show the discount?",
                        &[
                            ("Cart page", "Under the item list."),
                            ("Checkout", "Above the total."),
                            ("Receipt mail", "As its own line."),
                        ],
                    ));
                    qs.push(Question::new(
                        "Wording",
                        "Which line should the customer read?",
                        &[
                            ("Short", "One line, no code."),
                            ("With the code", "Names the code that was used."),
                        ],
                    ))
                }
                qs
            }
            _ => return None,
        };
        Some(Self {
            compact: questions.len() == 1 && (!b || scene == "approve"),
            questions,
            tab: 0,
            review_choice: 0,
            overall: String::new(),
            edit: None,
            approval: scene == "approve",
            collapsed: false,
            sent: false,
            guard: None,
        })
    }
    pub(super) fn title(&self) -> String {
        if self.approval {
            return DELETE.into();
        }
        self.questions
            .iter()
            .map(|q| q.name)
            .collect::<Vec<_>>()
            .join(" · ")
    }
    pub(super) fn summary(&self) -> Vec<(String, String)> {
        let mut result: Vec<_> = self
            .questions
            .iter()
            .map(|q| {
                let mut value = q.answer();
                if !q.note.is_empty() {
                    value.push_str(" · ");
                    value.push_str(&q.note)
                }
                (q.name.to_string(), value)
            })
            .collect();
        if !self.overall.is_empty() {
            result.push(("Note".into(), self.overall.clone()))
        }
        result
    }
    pub(super) fn response(&self) -> String {
        if self.approval {
            return "Decision recorded in the preview. No command was run.".into();
        }
        if self.questions.iter().map(Question::answer).eq([
            "Best code wins",
            "Cart page, Checkout",
            "With the code",
        ]) {
            return "Thanks. I will apply the best code only and show it on the cart page and at the checkout.".into();
        }
        "Thanks. I have your answer.".into()
    }
    pub(super) fn disarm(&mut self) {
        if self.approval && !self.sent {
            self.tab = 0;
            self.review_choice = 0;
            self.edit = None
        }
    }
    fn advance(&mut self, k: KeyEvent) {
        self.tab += 1;
        self.review_choice = 0;
        // Legacy terminals can encode a held Return as separate presses.
        self.guard = (k.code == K::Enter).then(Instant::now)
    }
    pub(super) fn key(&mut self, k: KeyEvent) {
        if let Some((custom, ed)) = &mut self.edit {
            match k.code {
                K::Esc => self.edit = None,
                K::Enter if k.modifiers.is_empty() => {
                    let text = ed.text.trim().to_owned();
                    let own = *custom;
                    if own && text.is_empty() {
                        return;
                    }
                    self.edit = None;
                    if let Some(q) = self.questions.get_mut(self.tab) {
                        if own {
                            q.custom = text;
                            if !q.chosen.contains(&q.focus) {
                                q.select()
                            }
                            if !q.multi {
                                self.advance(k)
                            }
                        } else {
                            q.note = text
                        }
                    } else {
                        self.overall = text
                    }
                }
                _ => {
                    ed.key(k);
                }
            }
            return;
        }
        let n = self.questions.len();
        let digit = if let K::Char(c) = k.code {
            c.to_digit(10)
                .and_then(|v| usize::try_from(v).ok())
                .and_then(|v| v.checked_sub(1))
        } else {
            None
        };
        match k.code {
            K::Tab | K::BackTab | K::Left | K::Right if n > 1 => {
                self.tab = cycle(
                    self.tab,
                    n + 1,
                    matches!(k.code, K::Left | K::BackTab) || k.modifiers.contains(M::SHIFT),
                );
                self.review_choice = 0;
                return;
            }
            K::Esc => {
                if self.tab == n {
                    self.tab = n - 1
                } else {
                    self.collapsed = true
                }
                return;
            }
            K::Char('n') => {
                let note = self
                    .questions
                    .get(self.tab)
                    .map_or(&self.overall, |q| &q.note);
                self.edit = Some((false, Editor::new(note)));
                return;
            }
            _ => (),
        }
        let Some(q) = self.questions.get_mut(self.tab) else {
            match k.code {
                K::Up | K::Down if !self.compact => self.review_choice = 1 - self.review_choice,
                K::Char('2') => self.tab = 0,
                K::Enter => {
                    if self.review_choice == 1 {
                        self.tab = 0
                    } else if let Some(missing) =
                        self.questions.iter().position(|q| q.chosen.is_empty())
                    {
                        self.tab = missing
                    } else if self
                        .guard
                        .is_none_or(|t| t.elapsed() >= Duration::from_millis(350))
                    {
                        self.sent = true
                    } else {
                        self.guard = Some(Instant::now())
                    }
                }
                _ => (),
            }
            return;
        };
        let count = q.options.len() + usize::from(!self.approval) + usize::from(q.multi);
        if matches!(k.code, K::Down | K::Up) {
            q.focus = cycle(q.focus, count, k.code == K::Up);
            return;
        }
        if let Some(i) = digit.filter(|i| *i < count) {
            q.focus = i
        } else if !matches!(k.code, K::Enter | K::Char(' ')) {
            return;
        }
        if q.focus > q.options.len() {
            if !q.chosen.is_empty() {
                self.advance(k)
            }
        } else if q.focus == q.options.len() && !q.chosen.contains(&q.focus) {
            self.edit = Some((true, Editor::new(&q.custom)))
        } else {
            q.select();
            if !q.multi {
                self.advance(k)
            }
        }
    }
}
impl Form {
    fn tabs(&self) -> Row {
        let mut line = row(" ← ", BODY);
        for (i, q) in self.questions.iter().enumerate() {
            let answered = !q.chosen.is_empty();
            let label = format!(" {} {} ", if answered { "■" } else { "□" }, q.name);
            line.push_span(if self.tab == i {
                s(label, BOLD).bg(BAND)
            } else {
                s(label, if answered { OK } else { SUB })
            });
            line.push_span(" ")
        }
        line.push_span(if self.tab == self.questions.len() {
            s(" ✓ Submit ", BOLD).bg(BAND)
        } else {
            s(" ✓ Submit ", QUIET)
        });
        line.push_span(" →");
        line
    }
    fn preview(q: &Question) -> Rows {
        let mut lines = vec![row(format!("┌{}┐", "─".repeat(42)), ACC)];
        let content: &[&str] = match q.focus {
            0 => &["Total          90.00 EUR", "You save 10% today"],
            1 => &[
                "Total          90.00 EUR",
                "SPRING10      -10.00 EUR",
                "You save 10% today",
            ],
            _ => &["Your wording"],
        };
        for t in content {
            lines.push(Line::from(vec![
                s("│ ", ACC),
                s(format!("{t:41}"), BODY),
                s("│", ACC),
            ]))
        }
        lines.push(row(format!("└{}┘", "─".repeat(42)), ACC));
        lines
    }
    fn options(&self, q: &Question, w: usize, small: bool) -> Rows {
        let mut rows = vec![];
        for (i, (name, desc)) in q
            .options
            .iter()
            .copied()
            .chain([("Type something.", "")])
            .take(q.options.len() + usize::from(!self.approval))
            .enumerate()
        {
            let focus = q.focus == i && self.edit.is_none();
            let color = if focus { ACC } else { BODY };
            let mut line = row(if focus { "❯ " } else { "  " }, color);
            line.push_span(s(
                format!("{}. ", i + 1),
                if q.multi { BODY } else { color },
            ));
            if q.multi {
                line.push_span(if q.chosen.contains(&i) {
                    s("[✔] ", ACC)
                } else {
                    s("[ ] ", SUB)
                })
            }
            let label = if i == q.options.len() && !q.custom.is_empty() {
                q.custom.as_str()
            } else {
                name
            };
            let title = s(label, color);
            line.push_span(if focus { title.bold() } else { title });
            rows.push(line);
            if !(desc.is_empty() || small && self.edit.is_some())
                && (!small || q.name != "Wording" || q.focus == i)
            {
                rows.push(row(format!("     {desc}"), SUB))
            }
        }
        if q.multi {
            rows.push(if q.focus > q.options.len() {
                row("❯ Next", ACC).bold()
            } else {
                row("  Next", BODY)
            })
        }
        if q.name == "Wording" && self.edit.is_none() {
            let preview = Self::preview(q);
            if w >= 100 {
                rows.resize(6, Row::default());
                for (left, right) in rows.iter_mut().zip(preview) {
                    *left = join(left.clone(), right, w)
                }
                if q.note.is_empty() {
                    rows.push(join(
                        Row::default(),
                        row(format!("{:44}", "Notes: press n to add notes"), SUB),
                        w,
                    ))
                }
            } else {
                if !small {
                    rows.push(Row::default())
                }
                rows.extend(preview)
            }
        }
        rows
    }
    fn review(&self, w: usize, small: bool) -> Rows {
        let mut rows = vec![];
        if !self.compact {
            rows.push(row(" Review your answers", ACC).bold());
            if !small {
                rows.push(Row::default())
            }
        }
        for q in &self.questions {
            if !self.compact {
                rows.push(row(format!("  ● {}", q.name), SUB))
            }
            let value = q.answer();
            for t in wrap(
                if value.is_empty() {
                    "Answer required"
                } else {
                    &value
                },
                w - 6,
            ) {
                rows.push(Line::from(vec![s("    → ", SUB), s(t, BOLD)]))
            }
            if !q.note.is_empty() {
                rows.push(row(
                    format!("      Note for this answer: {}", q.note),
                    QUIET,
                ))
            }
        }
        if !self.overall.is_empty() {
            rows.push(row(format!(" Overall note: {}", self.overall), SUB))
        }
        rows
    }
    pub(super) fn render(&self, w: usize, h: usize) -> Rows {
        let small = h < 34;
        let many = self.questions.len() > 1;
        let current = self.questions.get(self.tab);
        let mut rows = vec![rule(w, if self.approval { BAD } else { ACC })];
        if many {
            rows.push(self.tabs());
            if !small {
                rows.extend([Row::default(), Row::default()])
            }
        } else if self.approval {
            rows.push(join(
                row(" Permission · shop-helper", BAD).bold(),
                row("One command only ", SUB),
                w,
            ));
            rows.push(Row::default());
            rows.push(row(" Delete the old build folders?", BODY).bold());
            rows.push(row(format!("   {DELETE}"), BAD).bold());
            rows.push(row("   Working copy: storefront · Branch: main", SUB));
            rows.push(row(
                "   Matching folders and their contents will be removed.",
                SUB,
            ));
            rows.push(Row::default())
        } else {
            rows.push(Row::default())
        }
        let mut bottom = vec![rule(w, if self.approval { BAD } else { ACC })];
        if !small {
            bottom.push(Row::default())
        }
        if let Some(q) = current {
            if !self.approval {
                rows.push(row(format!(" {}", q.prompt), BODY).bold());
                if !small || !many {
                    rows.push(Row::default())
                }
            }
            rows.extend(self.options(q, w, small));
            if self.edit.is_none() && !q.note.is_empty() {
                if !small {
                    rows.push(Row::default())
                }
                rows.push(row(format!(" Note for this answer: {}", q.note), SUB))
            }
            let hint = if self.edit.is_some() {
                " Enter save · Shift+Enter newline · Esc back · Ctrl+] fold"
            } else if self.approval {
                " ↑↓ choose · Enter review · n instructions · Esc later"
            } else if q.multi {
                " ↑↓ move · Space toggle · Enter select · n note · Tab switch · Ctrl+] fold"
            } else if many && w >= 114 {
                " Enter to select · ↑/↓ to navigate · n to add notes · Tab to switch questions · Esc for later · Ctrl+] to collapse"
            } else if many {
                " Enter select · ↑↓ move · n note · Tab switch · Esc later · Ctrl+] fold"
            } else {
                " Enter select · ↑↓ move · n note · Esc later · Ctrl+] fold"
            };
            bottom.push(row(hint, QUIET));
        } else {
            if self.compact && !self.approval {
                if let Some(q) = self.questions.first() {
                    rows.push(row(format!(" {}", q.prompt), BODY).bold());
                }
                rows.push(Row::default())
            }
            rows.extend(self.review(w, small));
            if self.edit.is_none() {
                if self.compact {
                    bottom.push(Line::from(vec![
                        s(" ❯ ", ACC),
                        s(
                            if self.approval {
                                "Enter to confirm decision"
                            } else {
                                "Enter to send answer"
                            },
                            ACC,
                        )
                        .bold(),
                        s("     Esc to change", SUB),
                    ]))
                } else {
                    let ready = self.questions.iter().all(|q| !q.chosen.is_empty());
                    bottom.push(row(
                        if ready {
                            " Ready to submit your answers?"
                        } else {
                            " Some questions still need an answer."
                        },
                        SUB,
                    ));
                    for (i, label) in [
                        if ready {
                            "Submit answers"
                        } else {
                            "Go to unanswered question"
                        },
                        "Return to questions",
                    ]
                    .into_iter()
                    .enumerate()
                    {
                        let focus = self.review_choice == i;
                        bottom.push(row(
                            format!("{} {}. {label}", if focus { "❯" } else { " " }, i + 1),
                            if focus { ACC } else { BOLD },
                        ))
                    }
                    bottom.push(row(
                        " Enter to select · ↑/↓ to navigate · n to add a note · Esc to change",
                        QUIET,
                    ))
                }
            } else {
                bottom.push(row(" Enter save · Esc back", QUIET))
            }
        }
        if let Some((custom, ed)) = &self.edit {
            if !small {
                rows.push(Row::default())
            }
            rows.push(row(if *custom { " Your answer:" } else { " Notes:" }, SUB));
            rows.push(rule(w, QUIET));
            rows.extend(ed.rows(w, if small { 1 } else { 3 }));
            rows.push(rule(w, QUIET))
        }
        if !small {
            rows.push(Row::default())
        }
        let max = (h * 7 / 10).min(h.saturating_sub(6));
        let room = max.saturating_sub(bottom.len());
        if rows.len() > room {
            let keep = if many { 2 } else { 1 };
            let excess = rows.len() - room;
            rows.drain(keep..keep + excess);
        }
        rows.extend(bottom);
        if many && !small {
            let target = 21 + usize::from(self.edit.is_some()) * 5;
            rows.resize(rows.len().max(target.min(max)), Row::default())
        } else if !small {
            rows.push(Row::default())
        }
        rows
    }
}
