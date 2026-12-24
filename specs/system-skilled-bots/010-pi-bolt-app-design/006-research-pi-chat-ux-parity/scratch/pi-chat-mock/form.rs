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
    // A permission starts with nothing focused, so a stray Enter can never pick an answer.
    touched: bool,
    deny: bool,
}
const GUARD: Duration = Duration::from_millis(350);
const DENY: &str = "No, and tell shop-helper what to do instead";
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
            touched: name != "Permission",
            deny: name == "Permission",
        }
    }
    fn own_label(&self) -> &'static str {
        if self.deny {
            DENY
        } else {
            "Type something."
        }
    }
    fn answer(&self) -> String {
        self.chosen
            .iter()
            .map(|&i| match self.options.get(i) {
                Some(v) => v.0.to_string(),
                None if self.deny && self.custom.is_empty() => "No".into(),
                None if self.deny => format!("No: {}", self.custom),
                None => self.custom.clone(),
            })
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
    // When the send or decide line last came on screen. Enter only counts once that line has
    // been readable for GUARD, whatever path led to it, and an early Enter starts the wait again.
    armed: Option<Instant>,
    // Set while the bot list holds the keys, so the question shows no focus of its own.
    pub(super) blur: bool,
}
impl Form {
    pub(super) fn new(scene: &str, b: bool) -> Option<Self> {
        let questions = match scene {
            "approve" => vec![Question::new(
                "Permission",
                "Delete the old build folders?",
                &[
                    ("Yes", ""),
                    (
                        "Yes, and don't ask again for this exact command until tomorrow 22:26",
                        "",
                    ),
                ],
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
            armed: None,
            blur: false,
        })
    }
    fn noun(&self) -> &'static str {
        if self.questions.len() == 1 {
            "answer"
        } else {
            "answers"
        }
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
        if self.approval {
            // The outcome reads as a result under the Permission heading, not as a second label.
            let outcome = match self
                .questions
                .first()
                .and_then(|q| q.chosen.first().map(|&c| (q, c)))
            {
                Some((_, 0)) => "Allowed once".to_string(),
                Some((_, 1)) => "Allowed until tomorrow 22:26".to_string(),
                Some((q, _)) if !q.custom.is_empty() => format!("Denied · {}", q.custom),
                _ => "Denied".to_string(),
            };
            return vec![(String::new(), outcome)];
        }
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
            self.edit = None;
            if let Some(q) = self.questions.first_mut() {
                q.touched = false;
                q.chosen.clear()
            }
        }
    }
    fn advance(&mut self, _k: KeyEvent) {
        self.tab += 1;
        self.review_choice = 0;
    }
    /// True while the line that sends the answers or decides the permission is on screen.
    fn deciding(&self) -> bool {
        self.tab == self.questions.len()
            && self.edit.is_none()
            && !self.collapsed
            && !self.blur
            && !self.sent
    }
    /// Arms the guard when the deciding line appears and drops it when the line goes away.
    /// Called after every key and every frame, so no way onto the line can skip it.
    pub(super) fn sync(&mut self) {
        if !self.deciding() {
            self.armed = None
        } else if self.armed.is_none() {
            self.armed = Some(Instant::now())
        }
    }
    /// Forgets the deciding line, for a form that leaves the screen with its bot.
    pub(super) fn hide(&mut self) {
        self.armed = None
    }
    pub(super) fn key(&mut self, k: KeyEvent) {
        self.sync();
        self.key_inner(k);
        self.sync()
    }
    fn key_inner(&mut self, k: KeyEvent) {
        if let Some((custom, ed)) = &mut self.edit {
            match k.code {
                K::Esc => self.edit = None,
                K::Enter if k.modifiers.is_empty() => {
                    let text = ed.text.trim().to_owned();
                    let own = *custom;
                    let deny = self.approval;
                    if own && text.is_empty() && !deny {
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
            K::Char('n') if !self.approval => {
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
                    } else if self.armed.is_some_and(|t| t.elapsed() >= GUARD) {
                        self.sent = true
                    } else {
                        // Too soon after the line appeared, or a held Return: wait again.
                        self.armed = Some(Instant::now())
                    }
                }
                _ => (),
            }
            return;
        };
        let count = q.options.len() + 1 + usize::from(q.multi);
        if matches!(k.code, K::Down | K::Up) {
            q.focus = if q.touched {
                cycle(q.focus, count, k.code == K::Up)
            } else if k.code == K::Up {
                count - 1
            } else {
                0
            };
            q.touched = true;
            return;
        }
        if let Some(i) = digit.filter(|i| *i < count) {
            q.focus = i;
            q.touched = true
        } else if !matches!(k.code, K::Enter | K::Char(' ')) || !q.touched {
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
        let mut line = row(" ← ", TEXT);
        for (i, q) in self.questions.iter().enumerate() {
            let answered = !q.chosen.is_empty();
            let label = format!(" {} {} ", if answered { "■" } else { "□" }, q.name);
            line.push_span(if self.tab == i {
                s(label, INVERSE_TEXT).bg(CHOSEN)
            } else {
                s(label, if answered { DONE } else { MUTED })
            });
            line.push_span(" ")
        }
        line.push_span(if self.tab == self.questions.len() {
            s(" ✓ Submit ", INVERSE_TEXT).bg(CHOSEN)
        } else {
            s(" ✓ Submit ", MUTED)
        });
        line.push_span(" →");
        line
    }
    fn preview(q: &Question) -> Rows {
        let mut lines = vec![row(format!("┌{}┐", "─".repeat(42)), DIALOG)];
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
                s("│ ", DIALOG),
                s(format!("{t:41}"), TEXT),
                s("│", DIALOG),
            ]))
        }
        lines.push(row(format!("└{}┘", "─".repeat(42)), DIALOG));
        lines
    }
    fn options(&self, q: &Question, w: usize, small: bool) -> Rows {
        let mut rows = vec![];
        for (i, (name, desc)) in q
            .options
            .iter()
            .copied()
            .chain([(q.own_label(), "")])
            .enumerate()
        {
            let focus = q.focus == i && q.touched && self.edit.is_none() && !self.blur;
            let color = if focus { CHOSEN } else { TEXT };
            let mut line = row(if focus { "❯ " } else { "  " }, color);
            line.push_span(s(
                format!("{}. ", i + 1),
                if q.multi { TEXT } else { color },
            ));
            if q.multi {
                line.push_span(if q.chosen.contains(&i) {
                    s("[✔] ", CHOSEN)
                } else {
                    s("[ ] ", MUTED)
                })
            }
            let label = if i == q.options.len() && !q.custom.is_empty() {
                if q.deny {
                    format!("No: {}", q.custom)
                } else {
                    q.custom.clone()
                }
            } else {
                name.to_string()
            };
            let title = s(label, color);
            line.push_span(if focus { title.bold() } else { title });
            rows.push(line);
            if !(desc.is_empty() || small && self.edit.is_some()) {
                rows.push(row(format!("     {desc}"), MUTED))
            }
        }
        if q.multi {
            rows.push(if q.focus > q.options.len() {
                row("❯ Next", CHOSEN).bold()
            } else {
                row("  Next", TEXT)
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
                        row(format!("{:44}", "Notes: press n to add notes"), MUTED),
                        w,
                    ))
                }
            } else {
                // Stacked under the list, the preview lines up with the option numbers.
                if !small {
                    rows.push(Row::default())
                }
                rows.extend(preview.into_iter().map(|mut r| {
                    r.spans.insert(0, Span::raw("  "));
                    r
                }));
                if q.note.is_empty() {
                    rows.push(row("  Notes: press n to add notes", MUTED))
                }
            }
        }
        rows
    }
    fn review(&self, w: usize, small: bool) -> Rows {
        let mut rows = vec![];
        if !self.compact {
            rows.push(row(format!(" Review your {}", self.noun()), DIALOG).bold());
            if !small {
                rows.push(Row::default())
            }
        }
        for q in &self.questions {
            if !self.compact {
                rows.push(row(format!("  ● {}", q.name), MUTED))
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
                rows.push(Line::from(vec![s("    → ", MUTED), s(t, STRONG)]))
            }
            if !q.note.is_empty() {
                rows.push(row(
                    format!("      Note for this answer: {}", q.note),
                    MUTED,
                ))
            }
            if self.approval {
                // The confirm step says what will happen, in words, before the second press.
                let effect = match q.chosen.first() {
                    Some(0) => format!("{DELETE} runs once in storefront."),
                    Some(1) => {
                        format!("{DELETE} runs now, and again without asking until tomorrow 22:26.")
                    }
                    _ => "Nothing runs. shop-helper gets your instructions.".into(),
                };
                for t in wrap(&effect, w - 6) {
                    rows.push(row(format!("      {t}"), MUTED))
                }
            }
        }
        if !self.overall.is_empty() {
            // With one question the note belongs to that answer, so it sits under it.
            rows.push(if self.compact {
                row(format!("      Note: {}", self.overall), MUTED)
            } else {
                row(format!(" Overall note: {}", self.overall), MUTED)
            })
        }
        rows
    }
    pub(super) fn render(&self, w: usize, h: usize) -> Rows {
        let small = h < 34;
        let many = self.questions.len() > 1;
        let current = self.questions.get(self.tab);
        let mut rows = vec![rule(w, DIALOG)];
        if many {
            rows.push(self.tabs());
            if !small {
                rows.extend([Row::default(), Row::default()])
            }
        } else if self.approval {
            rows.push(join(
                row(" Permission · shop-helper", DIALOG).bold(),
                row("Expires in 23h ", MUTED),
                w,
            ));
            rows.push(Row::default());
            rows.push(row(" Delete the old build folders?", TEXT).bold());
            rows.push(row(format!("   {DELETE}"), ERROR).bold());
            rows.push(row("   Working copy: storefront · Branch: main", MUTED));
            rows.push(row(
                "   Matching folders and their contents will be removed.",
                MUTED,
            ));
            rows.push(Row::default())
        } else {
            rows.push(Row::default())
        }
        let mut bottom = vec![rule(w, DIALOG)];
        if !small {
            bottom.push(Row::default())
        }
        if let Some(q) = current {
            if !self.approval {
                rows.push(row(format!(" {}", q.prompt), TEXT).bold());
                if !small || !many {
                    rows.push(Row::default())
                }
            }
            rows.extend(self.options(q, w, small));
            if self.approval && self.edit.is_none() {
                if !small {
                    rows.push(Row::default())
                }
                rows.push(row(" shop-helper starts nothing until you answer.", MUTED))
            }
            if self.edit.is_none() && !q.note.is_empty() {
                if !small {
                    rows.push(Row::default())
                }
                rows.push(row(format!(" Note for this answer: {}", q.note), MUTED))
            }
            // Every hint has a sentence form for wide screens and a short form below 114 columns;
            // both fit whole, so no key is ever cut off.
            let (long, short) = if self.edit.is_some() {
                (
                    " Enter to save · Shift+Enter for a new line · Esc to go back · Ctrl+] to collapse",
                    " Enter save · Shift+Enter newline · Esc back · Ctrl+] fold",
                )
            } else if self.approval && !q.touched {
                (
                    " Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later",
                    " Nothing chosen yet · 1-3 or ↑↓ choose · Esc later",
                )
            } else if self.approval {
                (
                    " Enter to review · ↑/↓ to navigate · Esc for later",
                    " Enter review · ↑↓ move · Esc later",
                )
            } else if q.multi {
                (
                    " Space to toggle · ↑/↓ to navigate · n to add notes · Tab to switch questions · Esc for later · Ctrl+] to collapse",
                    " Space toggle · ↑↓ move · n note · Tab switch · Esc later · Ctrl+] fold",
                )
            } else if many {
                (
                    " Enter to select · ↑/↓ to navigate · n to add notes · Tab to switch questions · Esc for later · Ctrl+] to collapse",
                    " Enter select · ↑↓ move · n note · Tab switch · Esc later · Ctrl+] fold",
                )
            } else {
                (
                    " Enter to select · ↑/↓ to navigate · n to add notes · Esc for later · Ctrl+] to collapse",
                    " Enter select · ↑↓ move · n note · Esc later · Ctrl+] fold",
                )
            };
            let hint = if w >= 114 { long } else { short };
            // Like Pi, a hint wider than the screen ends in an ellipsis.
            bottom.push(row(clip(hint, w.saturating_sub(1)), MUTED));
        } else {
            if self.compact && !self.approval {
                if let Some(q) = self.questions.first() {
                    rows.push(row(format!(" {}", q.prompt), TEXT).bold());
                }
                rows.push(Row::default())
            }
            rows.extend(self.review(w, small));
            if self.edit.is_none() {
                if self.compact {
                    bottom.push(Line::from(vec![
                        s(" ❯ ", CHOSEN),
                        s(
                            if self.approval {
                                "Enter to confirm decision"
                            } else {
                                "Enter to send answer"
                            },
                            CHOSEN,
                        )
                        .bold(),
                        s(
                            if self.approval {
                                "     Esc to change"
                            } else {
                                "     Esc to change · n to add a note"
                            },
                            MUTED,
                        ),
                    ]))
                } else {
                    let ready = self.questions.iter().all(|q| !q.chosen.is_empty());
                    let ready_line = format!(" Ready to submit your {}?", self.noun());
                    let submit = format!("Submit {}", self.noun());
                    bottom.push(row(
                        if ready {
                            &ready_line
                        } else {
                            " Some questions still need an answer."
                        },
                        MUTED,
                    ));
                    for (i, label) in [
                        if ready {
                            submit.as_str()
                        } else {
                            "Go to unanswered question"
                        },
                        if self.questions.len() == 1 {
                            "Return to the question"
                        } else {
                            "Return to questions"
                        },
                    ]
                    .into_iter()
                    .enumerate()
                    {
                        let focus = self.review_choice == i;
                        bottom.push(row(
                            format!("{} {}. {label}", if focus { "❯" } else { " " }, i + 1),
                            if focus { CHOSEN } else { STRONG },
                        ))
                    }
                    bottom.push(row(
                        if w >= 114 {
                            " Enter to select · ↑/↓ to navigate · n to add a note · Esc to change"
                        } else {
                            " Enter select · ↑↓ move · n note · Esc change"
                        },
                        MUTED,
                    ))
                }
            } else {
                bottom.push(row(
                    if w >= 114 {
                        " Enter to save · Esc to go back"
                    } else {
                        " Enter save · Esc back"
                    },
                    MUTED,
                ))
            }
        }
        if let Some((custom, ed)) = &self.edit {
            if !small {
                rows.push(Row::default())
            }
            rows.push(row(
                if *custom { " Your answer:" } else { " Notes:" },
                MUTED,
            ));
            rows.push(rule(w, MUTED));
            rows.extend(ed.rows(w, if small { 1 } else { 3 }));
            rows.push(rule(w, MUTED))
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
        // At small heights a blank row comes back under the tabs and above the footer, only if it fits.
        if small {
            if many && rows.len() + bottom.len() < max {
                rows.insert(2, Row::default())
            }
            if rows.len() + bottom.len() < max {
                bottom.push(Row::default())
            }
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
