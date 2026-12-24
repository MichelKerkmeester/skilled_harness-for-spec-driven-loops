use super::*;
const TESTS: [&str; 11] = [
    "> storefront@2.4.0 test",
    "> vitest run",
    " ● tests/cart.test.ts (12 tests) 38ms",
    " ● tests/discount.test.ts (9 tests) 21ms",
    " ● tests/checkout.test.ts (17 tests) 64ms",
    " ● tests/shipping.test.ts (8 tests) 19ms",
    " ● tests/tax.test.ts (14 tests) 27ms",
    " ● tests/receipt.test.ts (6 tests) 12ms",
    " Test Files  6 passed (6)",
    "      Tests  66 passed (66)",
    "   Duration  780ms",
];
const RECEIPT:&str="The receipt prints the discount after the tax line. For a gross price that is the wrong way round, because the tax is part of the price the customer sees. I need to know which of the two the shop shows before I move the line. The settings file names the price type, so I can read it there instead of asking.";
struct Log {
    elapsed: u64,
    rows: Rows,
    w: usize,
    folded: bool,
    open: bool,
    dot: &'static str,
    tail: bool,
    turns: usize,
}
impl Log {
    fn prose(&mut self, mark: &str, text: &str, c: Color) {
        for (i, t) in wrap(text, self.w - 3).into_iter().enumerate() {
            let mut line = Line::from(vec![
                s(
                    if i == 0 {
                        format!(" {mark} ")
                    } else {
                        "   ".into()
                    },
                    if mark == "❯" { STRONG } else { c },
                ),
                s(t, c),
            ]);
            // The own band is only a shade off the canvas, so the bold mark and text carry it.
            if mark == "❯" {
                line = line.bold()
            }
            if mark == "❯" {
                line.push_span(" ".repeat(self.w.saturating_sub(line.width())));
                line = line.bg(OWN_BAND)
            }
            self.rows.push(line)
        }
        self.rows.push(Row::default())
    }
    fn user(&mut self, t: &str) {
        self.turns += 1;
        self.prose("❯", t, STRONG)
    }
    fn reply(&mut self, t: &str) {
        self.prose("●", t, TEXT)
    }
    fn thought(&mut self, t: &str) {
        if self.folded {
            self.prose("∴", "Thought for 1s (ctrl+t to expand)", MUTED)
        } else {
            self.prose("∴", &format!("Thinking: {t}"), MUTED)
        }
    }
    /// A green dot means done. A running step blinks in the text colour, and a step that waits
    /// for the operator blinks in the dialog colour, so neither reads as finished.
    fn header(&mut self, verb: &str, path: &str, tail: &str, running: bool) {
        self.header_in(verb, path, tail, running, if running { TEXT } else { DONE })
    }
    fn header_in(&mut self, verb: &str, path: &str, tail: &str, running: bool, dot: Color) {
        let line = Line::from(vec![
            s(if running { self.dot } else { " ● " }, dot),
            s(verb, STRONG).bold(),
            s(format!(" {path}"), TEXT),
        ]);
        self.rows.push(join(line, row(tail, MUTED), self.w - 1))
    }
    fn child(&mut self, last: bool, t: &str, c: Color) {
        self.rows.push(Line::from(vec![
            s(if last { "   └ " } else { "   ├ " }, RULE_SUBTLE),
            s(t, c),
        ]))
    }
    fn call(&mut self, last: bool, verb: &str, subject: &str, tail: &str) {
        let line = Line::from(vec![
            s(if last { "   └ " } else { "   ├ " }, RULE_SUBTLE),
            s(verb, STRONG),
            s(format!(" {subject}"), TEXT),
        ]);
        self.rows.push(join(line, row(tail, MUTED), self.w - 1))
    }
    fn group(&mut self, failed: bool, running: bool) {
        let label = if failed {
            "Ran 1 shell command, read 1 file"
        } else if running {
            "Read 2 files, running 1 shell command…"
        } else {
            "Read 2 files, ran 1 shell command"
        };
        let mut line = Line::from(vec![
            s(
                if running { self.dot } else { " ● " },
                if failed {
                    ERROR
                } else if running {
                    TEXT
                } else {
                    DONE
                },
            ),
            s(label, TEXT),
        ]);
        if failed {
            line.push_span(s(" · 2 failed", ERROR))
        }
        line.push_span(s(" (ctrl+o", MUTED));
        line.push_span(s(" to toggle", MUTED));
        line.push_span(s(")", MUTED));
        self.rows.push(line);
        if self.open {
            if failed {
                self.child(false, "Bash cat src/cart/price.ts · exit 1", ERROR);
                // A failure shows its first line of error output at once, not only its exit code.
                self.rows.push(Line::from(vec![
                    s("   │   ", RULE_SUBTLE),
                    s("cat: src/cart/price.ts: No such file or directory", MUTED),
                ]));
                self.child(true, "Read src/cart/price.ts · file not found", ERROR)
            } else {
                self.call(false, "Read", "src/cart/cart.ts", "");
                self.call(running, "Read", "src/cart/discount.ts", "");
                if !running {
                    self.call(true, "Bash", "rg applyDiscounts src/cart", "")
                }
            }
        }
        if running {
            // The call that runs now stays visible under its group, with its own clock.
            // Same start as the working line, so both clocks show the same seconds.
            let secs = format!("{}s", 3 + self.elapsed / 1000);
            self.call(true, "Bash", "rg applyDiscounts src/cart", &secs)
        }
        self.rows.push(Row::default())
    }
    fn diff(&mut self) {
        self.header("Edit", "src/cart/discount.ts", "", false);
        let counts = |branch: &str, tail: &str| {
            Line::from(vec![
                s(format!("   {branch} "), RULE_SUBTLE),
                s("+3", ADD_MARK),
                s(" -1", DEL_MARK),
                s(tail, MUTED),
            ])
        };
        self.rows.push(counts("├", " at line 6"));
        let divider = Line::from(vec![
            s("   │ ", RULE_SUBTLE),
            s("─".repeat(self.w - 6), RULE_SUBTLE),
        ]);
        self.rows.push(divider.clone());
        for (num, sign, code) in [
            (6, '+', "  const seen = new Set<string>();"),
            (7, ' ', "  for (const discount of discounts) {"),
            (7, '-', "    if (discount.active) {"),
            (
                8,
                '+',
                "    if (discount.active && !seen.has(discount.code)) {",
            ),
            (9, '+', "      seen.add(discount.code);"),
            (10, ' ', "      total = total - total * discount.rate;"),
            (11, ' ', "    }"),
            (12, ' ', "  }"),
        ] {
            let (color, bg, gutter) = match sign {
                '+' => (ADD_MARK, ADD_ROW, ADD_GUTTER),
                '-' => (DEL_MARK, DEL_ROW, DEL_GUTTER),
                _ => (MUTED, TEXT, TEXT),
            };
            // The words the edit really added get the stronger word background.
            let added = match (sign, code.find(" &&"), code.find(")) {")) {
                ('+', Some(a), Some(b)) => a..b + 1,
                _ => 0..0,
            };
            let mut line = Line::from(vec![
                s("   │ ", RULE_SUBTLE),
                s(if sign == ' ' { " " } else { "▌" }, color),
                s(format!("{num:2}{sign} "), color).bg(gutter),
                s("│ ", RULE_SUBTLE),
            ]);
            let mut word = String::new();
            for (i, ch) in code.chars().chain([' ']).enumerate() {
                if ch.is_alphabetic() {
                    word.push(ch);
                    continue;
                }
                let at = |j: usize| if added.contains(&j) { ADD_WORD } else { bg };
                if !word.is_empty() {
                    // Unchanged context reads quieter than the change, in one grey.
                    let fg = match (sign, word.as_str()) {
                        (' ', _) => MUTED,
                        (_, "const" | "if" | "for" | "new" | "of" | "string") => CODE_KEYWORD,
                        (_, "Set" | "has" | "add") => CODE_FUNCTION,
                        _ => CODE,
                    };
                    let from = i - word.chars().count();
                    line.push_span(s(std::mem::take(&mut word), fg).bg(at(from)))
                }
                let fg = if sign == ' ' { MUTED } else { CODE };
                line.push_span(s(ch.to_string(), fg).bg(at(i)))
            }
            line.push_span(s(" ".repeat((self.w - 1).saturating_sub(line.width())), TEXT).bg(bg));
            self.rows.push(line)
        }
        self.rows.push(divider);
        self.rows.push(counts("└", " • 1 hunk at line 6"));
        self.rows.push(Row::default())
    }
    fn bash(&mut self, cmd: &str, live: Option<u64>) {
        let n = live.map_or(11, |_| {
            5 + usize::try_from((self.elapsed / 1800).min(3)).unwrap_or_default()
        });
        let tail = live.map_or_else(|| "<1s".into(), |ms| format!("{n} lines · {}s", ms / 1000));
        self.header(
            "Bash",
            if self.open { "command" } else { cmd },
            &tail,
            live.is_some(),
        );
        if self.open {
            self.child(false, cmd, TEXT);
            self.child(
                true,
                &format!(
                    "{} ({n} lines)",
                    if live.is_some() { "Running" } else { "Done" }
                ),
                MUTED,
            );
            for t in TESTS.iter().take(n.min(10)) {
                self.rows.push(row(format!("     {t}"), MUTED))
            }
            if n > 10 {
                self.rows
                    .push(row("     ... (1 more line • ctrl+o to toggle)", MUTED))
            }
        } else if live.is_none() {
            self.child(true, "Done (11 lines) (ctrl+o to toggle)", MUTED)
        } else if self.tail {
            // Live tail: the newest five lines follow the command without a key press.
            let lines: Vec<&str> = TESTS
                .iter()
                .take(n)
                .skip(n.saturating_sub(5))
                .copied()
                .collect();
            for (i, t) in lines.iter().enumerate() {
                let branch = if i + 1 == lines.len() {
                    "   └ "
                } else {
                    "   │ "
                };
                self.rows
                    .push(Line::from(vec![s(branch, RULE_SUBTLE), s(*t, MUTED)]))
            }
        }
        self.rows.push(Row::default())
    }
    fn finish(&mut self) {
        self.bash("./scripts/test.sh", None);
        self.reply("A code now counts once, even when it is entered twice.");
        self.rows.push(Line::from(vec![
            s("   ◉ ", MUTED),
            s("Changed: ", TEXT).bold(),
            s("src/cart/discount.ts", TEXT),
            s(" keeps a set of the codes it has used.", TEXT),
        ]));
        self.rows.push(Line::from(vec![
            s("   ◉ ", MUTED),
            s("Checked: ", TEXT).bold(),
            s("all 66 tests pass.", TEXT),
        ]));
        self.rows.push(Row::default());
        self.prose(" ","The checkout still calculates the total two times. That is slow, not wrong, so I left it alone.",TEXT);
        self.prose("✻", "Turn took 1s (Total time 1s · 1 turn)", MUTED)
    }
}
impl Chat {
    pub(super) fn history(&self, w: usize, ms: u64) -> Rows {
        let mut l = Log {
            elapsed: ms,
            rows: vec![],
            turns: 0,
            w,
            folded: self.folded,
            open: self.expanded,
            tail: self.live_tail,
            // The shared blink starts in its bright half, so a still frame never hides a running step.
            dot: if (ms / 500).is_multiple_of(2) {
                " ● "
            } else {
                "   "
            },
        };
        match self.scene {
            "empty" => (),
            "watch" => {
                l.user("Watch for price changes.");
                l.reply("Checking the storefront catalog.")
            }
            "failed" => {
                l.user("Read the price file.");
                l.group(true, false);
                l.reply("There is no price file yet.");
                l.prose("✻", "Turn took 0s (Total time 0s · 1 turn)", MUTED)
            }
            "slash" | "ask" | "ask-one" | "approve" | "release" => {
                if self.scene == "approve" {
                    l.user("Clean up last year's builds.");
                    l.thought(
                        "The old build folders are under dist. Deleting them needs permission.",
                    );
                    l.reply("I need your permission before I remove the 2025 builds.")
                } else if self.scene == "release" {
                    l.user("Draft the release notes.");
                    l.reply("The discount fix is ready to announce.")
                } else {
                    l.user("Look at the receipt mail.");
                    l.thought(RECEIPT);
                    if self.scene != "slash" {
                        l.user("Ask me how two codes should combine.");
                        l.reply("Two codes on one cart can be handled in more than one way, so I need your choice.")
                    }
                }
                if let Some(f) = &self.form {
                    l.header_in(
                        if f.approval {
                            "Permission"
                        } else {
                            "Ask User Question"
                        },
                        &f.title(),
                        "",
                        !f.sent,
                        if f.sent { DONE } else { DIALOG },
                    );
                    if f.sent {
                        let answers = f.summary();
                        for (i, (key, val)) in answers.iter().enumerate() {
                            let key = if key.is_empty() {
                                String::new()
                            } else {
                                format!("{key} ")
                            };
                            for (j, t) in wrap(val, w.saturating_sub(key.len() + 5))
                                .iter()
                                .enumerate()
                            {
                                l.rows.push(Line::from(vec![
                                    s(
                                        if j > 0 {
                                            "     "
                                        } else if i + 1 == answers.len() {
                                            "   └ "
                                        } else {
                                            "   ├ "
                                        },
                                        RULE_SUBTLE,
                                    ),
                                    s(if j == 0 { key.clone() } else { String::new() }, STRONG),
                                    s(t.clone(), MUTED),
                                ]))
                            }
                        }
                        l.rows.push(Row::default());
                        l.reply(&f.response());
                        // The receipt counts the prompts this conversation really has.
                        let (turn, total) = if l.turns > 1 { (9, 26) } else { (4, 4) };
                        let plural = if l.turns == 1 { "" } else { "s" };
                        let receipt = format!(
                            "Turn took {turn}s (Total time {total}s · {} turn{plural})",
                            l.turns
                        );
                        l.prose("✻", &receipt, MUTED)
                    } else {
                        l.rows.push(Row::default())
                    }
                }
            }
            _ => {
                l.user("The cart total is wrong when a code is entered twice. Find out why and fix it.");
                l.thought("The total is wrong only when the same code is entered twice. I should look at how the discounts are applied before I touch the checkout.");
                l.group(false, self.scene == "work");
                if self.scene != "work" {
                    l.thought("applyDiscounts walks the whole list and never asks whether a code was already used.");
                    l.reply("The loop applies every entry in the list, so the same code counts twice. I will count each code once.");
                    l.diff();
                    if self.scene == "edit" {
                        l.bash("./scripts/test.sh", Some(ms))
                    } else {
                        l.finish();
                        if matches!(self.scene, "command" | "steer") {
                            l.rows.push(row(" Tool output: collapsed", MUTED));
                            l.rows.push(Row::default());
                            l.user("Run the whole suite again.");
                            l.thought(
                                "The change touches every price, so the whole suite has to run.",
                            );
                            l.bash(
                                "./scripts/test.sh 3",
                                Some(ms + if self.scene == "steer" { 10000 } else { 9000 }),
                            )
                        }
                    }
                }
            }
        }
        for m in &self.messages {
            l.user(m)
        }
        if !self.notice.is_empty() {
            l.rows.push(row(format!(" {}", self.notice), MUTED));
            l.rows.push(Row::default())
        }
        l.rows
    }
    pub(super) fn status(&self, ms: u64) -> Option<Row> {
        let (label, start, tokens) = match self.scene {
            "watch" => ("Checking prices…", 240, "↓ 16 tokens"),
            // Each bot keeps its own clock, matching the age its line in the bot list shows.
            "release" if self.pending() => ("Waiting for your answer…", 124, "↓ 52 tokens"),
            "work" => (
                "Running rg applyDiscounts src/cart…",
                3,
                "thought for 1s · ↓ 24 tokens",
            ),
            "edit" => ("Running ./scripts/test.sh…", 0, "↓ 24 tokens"),
            "command" | "steer" => (
                "Running ./scripts/test.sh 3…",
                if self.scene == "steer" { 10 } else { 9 },
                "↓ 24 tokens",
            ),
            "approve" if self.pending() => ("Waiting for permission…", 2, "↓ 36 tokens"),
            _ if self.pending() => ("Waiting for your answer…", 2, "↓ 36 tokens"),
            _ => return None,
        };
        let phase = match self.scene {
            "work" => 3,
            "command" => 1,
            "steer" => 2,
            _ => 0,
        };
        let glyph = "✻✽✶✳✢··✢✳✶✽✻"
            .chars()
            .nth(usize::try_from((ms / 170 + phase) % 12).ok()?)?;
        // The star shimmers lighter every other second; a still frame shows the plain work colour.
        let bright = (ms / 1000) % 2 == 1;
        Some(Line::from(vec![
            s(
                format!(" {glyph} "),
                if bright { WORK_SHIMMER } else { WORK },
            ),
            s(label.to_string(), WORK),
            s(format!(" ({tokens} · {})", clock(start + ms / 1000)), MUTED),
        ]))
    }
}
impl Chat {
    /// One line for the bots list: what the bot waits for or does, and how long ago.
    pub(super) fn about(&self) -> (String, &'static str) {
        let pending = self.pending();
        let text = match self.scene {
            "release" if pending => "Asks who should see the release notes",
            "release" => "Release notes drafted for the discount fix",
            "watch" => "Checks prices every hour · checking the catalog now",
            "empty" => "Ready · no conversation yet",
            "approve" if pending => "Wants to run rm -r dist/2025-* · expires in 23h",
            "ask" | "ask-one" if pending => "Asks how two codes on one cart should combine",
            "ask" | "ask-one" => "Applies the best code only",
            "work" => "Running rg applyDiscounts src/cart",
            "edit" | "command" | "steer" => "Running ./scripts/test.sh",
            "failed" => "Stopped · the price file does not exist",
            _ => "Fixed the double discount · all 66 tests pass",
        };
        let age = match self.scene {
            "release" => "2m",
            "watch" => "4m",
            "empty" => "1d",
            _ => "now",
        };
        (text.into(), age)
    }
}
fn clock(secs: u64) -> String {
    if secs < 60 {
        format!("{secs}s")
    } else {
        format!("{}m {}s", secs / 60, secs % 60)
    }
}
