// ───────────────────────────────────────────────────────────────────
// MODULE: Age
// ───────────────────────────────────────────────────────────────────

//! The age formatters: the unit a duration rounds down to, the label a stale read draws and the
//! timestamp forms a detail line or a routine row reads, on the clock the operator lives by.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::EpochMs;
use crate::model::parse_utc;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The three-letter English month names, so a date reads the same in every locale.
const MONTHS: [&str; 12] = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/// The three-letter English weekday names, starting on Sunday, to match the day count.
const WEEKDAYS: [&str; 7] = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The largest whole unit a duration fits, rounded down.
pub fn span(ms: i64) -> String {
    let s = ms.unsigned_abs() / 1000;
    if s < 60 {
        format!("{s}s")
    } else if s < 3_600 {
        format!("{}m", s / 60)
    } else if s < 86_400 {
        format!("{}h", s / 3_600)
    } else {
        format!("{}d", s / 86_400)
    }
}

/// A panel age keeps the same short form even when the clock is behind the bot.
pub fn compact_age(now: EpochMs, text: &str) -> String {
    match parse_utc(text).map(|at| now.saturating_sub(at)) {
        Some(ms) if ms < 60_000 => "now".to_string(),
        Some(ms) => span(ms),
        None => "?".to_string(),
    }
}

/// How long ago an instant was, or how far ahead it is.
pub fn age_label(now: EpochMs, at: EpochMs) -> String {
    if now >= at {
        format!("{} ago", span(now - at))
    } else {
        format!("in {}", span(at - now))
    }
}

/// The one age formatter for a stale flag, which the header draws and every pane title calls.
pub fn stale_label(now: EpochMs, last_ok_at: EpochMs) -> String {
    format!("stale {}", span(now - last_ok_at))
}

/// How long a send has been out, in whole seconds, as the chat title and the working line draw it.
///
/// A negative span counts as no time at all, so a clock that steps back never draws a negative
/// label. A whole minute reads in the short form every other place uses; past it the seconds are
/// two digits, so the label keeps one width per minute.
pub fn elapsed_label(ms: i64) -> String {
    let s = ms.max(0) / 1000;
    if s < 60 {
        format!("{s}s")
    } else if s % 60 == 0 {
        format!("{}m", s / 60)
    } else {
        format!("{}m {:02}s", s / 60, s % 60)
    }
}

/// Drops the fraction from a timestamp or draws a question mark when it does not parse.
pub fn instant(text: &str) -> String {
    if parse_utc(text).is_none() {
        return "?".to_string();
    }
    match text.split_once('.') {
        Some((head, _)) => format!("{head}Z"),
        None => text.to_string(),
    }
}

/// The age of a timestamp or a question mark when it does not parse.
pub fn age(now: EpochMs, text: &str) -> String {
    match parse_utc(text) {
        Some(at) => age_label(now, at),
        None => "?".to_string(),
    }
}

/// The age of a timestamp, or `yesterday` for one of the local day before that is at least a day
/// old, where the count alone would leave the day open.
pub fn day_age(now: EpochMs, text: &str, offset: fn(EpochMs) -> i64) -> String {
    const DAY_MS: i64 = 86_400_000;
    let day = |at| local_seconds(at, offset).div_euclid(86_400);
    match parse_utc(text) {
        Some(at) if now.saturating_sub(at) >= DAY_MS && day(now) - day(at) == 1 => {
            "yesterday".to_string()
        }
        _ => age(now, text),
    }
}

/// The UTC hour and minute of a timestamp or a question mark when it does not parse.
pub fn clock(at: &str) -> String {
    match parse_utc(at) {
        Some(at) => {
            let minutes = at.div_euclid(60_000).rem_euclid(1_440);
            format!("{:02}:{:02}", minutes / 60, minutes % 60)
        }
        None => "?".to_string(),
    }
}

/// The local epoch seconds of an instant: its own seconds plus the zone's offset at that instant.
fn local_seconds(at: EpochMs, offset: fn(EpochMs) -> i64) -> i64 {
    at.div_euclid(1_000).saturating_add(offset(at))
}

/// The local hour and minute of a timestamp, on the clock the operator lives by, or `??:??` when
/// it does not parse, so a time column keeps its width whatever the read carried.
pub fn local_clock(at: &str, offset: fn(EpochMs) -> i64) -> String {
    match parse_utc(at) {
        Some(at) => {
            let second_of_day = local_seconds(at, offset).rem_euclid(86_400);
            format!(
                "{:02}:{:02}",
                second_of_day / 3_600,
                (second_of_day % 3_600) / 60
            )
        }
        None => "??:??".to_string(),
    }
}

/// The year, month and day a count of days since the epoch falls on.
///
/// The calendar repeats every 400 years, so a day count becomes a date by arithmetic alone and no
/// clock, no zone and no date library is read.
fn civil(days: i64) -> (i64, usize, usize) {
    let shifted = days + 719_468;
    let era = shifted.div_euclid(146_097);
    let day_of_era = shifted.rem_euclid(146_097);
    let year_of_era =
        (day_of_era - day_of_era / 1_460 + day_of_era / 36_524 - day_of_era / 146_096) / 365;
    let year = year_of_era + era * 400;
    let day_of_year = day_of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let month_index = (5 * day_of_year + 2) / 153;
    let day = day_of_year - (153 * month_index + 2) / 5 + 1;
    let month = if month_index < 10 {
        month_index + 3
    } else {
        month_index - 9
    };
    // January and February close the shifted year, so they belong to the year after it.
    let year = if month <= 2 { year + 1 } else { year };
    (year, month as usize, day as usize)
}

/// The local time of an instant, with the date only as far as the reader needs to place it.
///
/// An instant on the same local day as `now` draws its clock alone. Tomorrow draws `Tomorrow`
/// and the clock, the next six days draw the weekday and the clock, and any other day of the same
/// local year adds the day and the month, with the year too on another year, so a line stays as
/// short as the reader can still place it.
pub fn short_date(now: EpochMs, at: EpochMs, offset: fn(EpochMs) -> i64) -> String {
    let now_seconds = local_seconds(now, offset);
    let at_seconds = local_seconds(at, offset);
    let second_of_day = at_seconds.rem_euclid(86_400);
    let clock = format!(
        "{:02}:{:02}",
        second_of_day / 3_600,
        (second_of_day % 3_600) / 60
    );
    let day = at_seconds.div_euclid(86_400);
    let now_day = now_seconds.div_euclid(86_400);
    if day == now_day {
        return clock;
    }
    let ahead = day - now_day;
    if ahead == 1 {
        return format!("Tomorrow {clock}");
    }
    if (2..=6).contains(&ahead) {
        let weekday = WEEKDAYS[(day + 4).rem_euclid(7) as usize];
        return format!("{weekday} {clock}");
    }
    let (year, month, day_of_month) = civil(day);
    let (now_year, _, _) = civil(now_day);
    if year == now_year {
        format!("{day_of_month} {} {clock}", MONTHS[month - 1])
    } else {
        format!("{day_of_month} {} {year} {clock}", MONTHS[month - 1])
    }
}

/// The date a day number in the operator's own zone reads by, with the year where it differs from
/// now's year.
///
/// A day heading names its day as a date rather than a count of days ago, so a page read days
/// later still says which day its turns belong to. The day number is the one the operator's own
/// calendar counts, so the date is read straight off it with no clock part that could go stale.
pub fn day_date(now: EpochMs, day: i64, offset: fn(EpochMs) -> i64) -> String {
    let (year, month, day_of_month) = civil(day);
    let (now_year, _, _) = civil(local_seconds(now, offset).div_euclid(86_400));
    if year == now_year {
        format!("{day_of_month} {}", MONTHS[month - 1])
    } else {
        format!("{day_of_month} {} {year}", MONTHS[month - 1])
    }
}

/// The local day and month an instant falls on, with the year when it differs from now's year.
///
/// A deadline further out than a day reads as a date rather than a countdown, so the label names
/// the day the operator's own calendar shows and carries no clock part that could go stale.
pub fn day_month(now: EpochMs, at: EpochMs, offset: fn(EpochMs) -> i64) -> String {
    let now_seconds = local_seconds(now, offset);
    let at_seconds = local_seconds(at, offset);
    let (year, month, day_of_month) = civil(at_seconds.div_euclid(86_400));
    let (now_year, _, _) = civil(now_seconds.div_euclid(86_400));
    if year == now_year {
        format!("{day_of_month} {}", MONTHS[month - 1])
    } else {
        format!("{day_of_month} {} {year}", MONTHS[month - 1])
    }
}

/// The age of a timestamp and the local time it draws, or nothing when the text names no instant.
///
/// A line reads both halves from one call, so the wait beside a time and the time itself can never
/// disagree about which instant they name.
pub fn when(now: EpochMs, text: &str, offset: fn(EpochMs) -> i64) -> Option<(String, String)> {
    let at = parse_utc(text)?;
    Some((age_label(now, at), short_date(now, at, offset)))
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// The instant the pane frames are written against, so a case reads a day it names.
    const NOW: EpochMs = 1_795_641_244_000;

    /// The instant a timestamp names, so a case reads the clock it wrote.
    fn at(text: &str) -> EpochMs {
        parse_utc(text).expect("the case writes a parseable instant")
    }

    /// The zone a case reads unless it names another.
    fn utc(_: EpochMs) -> i64 {
        0
    }

    /// One hour ahead of UTC, the zone that moves a late evening into the next day.
    fn plus_hour(_: EpochMs) -> i64 {
        3_600
    }

    /// Every unit boundary the span formatter rounds down at.
    #[test]
    fn stale_label_formats_the_age() {
        assert_eq!(stale_label(1_000_120_000, 1_000_000_000), "stale 2m");
        assert_eq!(stale_label(1_000_059_000, 1_000_000_000), "stale 59s");
        assert_eq!(stale_label(1_000_119_999, 1_000_000_000), "stale 1m");
        assert_eq!(age_label(1_000_012_000, 1_000_000_000), "12s ago");
        assert_eq!(
            age_label(1_000_000_000, 1_000_000_000 + 10_856_000),
            "in 3h"
        );
        assert_eq!(
            age_label(1_000_000_000 + 2 * 86_400_000 + 5_000, 1_000_000_000),
            "2d ago"
        );
    }

    /// The date keeps only the part that places the day: the clock for today, `Tomorrow` and the
    /// weekday close by, and the day and month once the date is further out.
    #[test]
    fn short_date_keeps_only_the_part_that_places_the_day() {
        assert_eq!(short_date(NOW, at("2026-11-25T18:15:00Z"), utc), "18:15");
        assert_eq!(short_date(NOW, at("2026-11-25T23:30:00Z"), utc), "23:30");
        assert_eq!(
            short_date(NOW, at("2026-11-26T09:00:00Z"), utc),
            "Tomorrow 09:00"
        );
        assert_eq!(
            short_date(NOW, at("2026-11-30T09:00:00Z"), utc),
            "Mon 09:00"
        );
        assert_eq!(
            short_date(NOW, at("2026-12-01T00:15:00Z"), utc),
            "Tue 00:15"
        );
        assert_eq!(
            short_date(NOW, at("2026-12-02T00:15:00Z"), utc),
            "2 Dec 00:15"
        );
        assert_eq!(
            short_date(NOW, at("2026-11-03T05:04:00Z"), utc),
            "3 Nov 05:04"
        );
        assert_eq!(
            short_date(NOW, at("2025-11-25T21:12:00Z"), utc),
            "25 Nov 2025 21:12"
        );
    }

    /// One fixed clock reads today, tomorrow, the weekday range and a far date in the forms the
    /// schedule lines draw.
    #[test]
    fn short_date_draws_today_tomorrow_weekday_and_far_dates() {
        let now = at("2026-11-25T09:15:04Z");
        assert_eq!(short_date(now, at("2026-11-25T18:15:00Z"), utc), "18:15");
        assert_eq!(
            short_date(now, at("2026-11-26T02:00:00Z"), utc),
            "Tomorrow 02:00"
        );
        assert_eq!(
            short_date(now, at("2026-11-27T02:00:00Z"), utc),
            "Fri 02:00"
        );
        assert_eq!(
            short_date(now, at("2026-12-01T02:00:00Z"), utc),
            "Tue 02:00"
        );
        assert_eq!(
            short_date(now, at("2026-12-02T02:00:00Z"), utc),
            "2 Dec 02:00"
        );
        assert_eq!(
            short_date(now, at("2027-01-02T02:00:00Z"), utc),
            "2 Jan 2027 02:00"
        );
    }

    /// A zone moves an instant into another local day and another local year, so the same instant
    /// reads as today at UTC and as tomorrow one hour ahead of it.
    #[test]
    fn short_date_reads_the_zone_of_the_instant() {
        let now = at("2026-11-25T22:00:00Z");
        let late = at("2026-11-25T23:30:00Z");
        assert_eq!(short_date(now, late, utc), "23:30");
        assert_eq!(short_date(now, late, plus_hour), "Tomorrow 00:30");

        let eve = at("2026-12-31T23:30:00Z");
        let before = at("2026-12-20T12:00:00Z");
        assert_eq!(short_date(before, eve, utc), "31 Dec 23:30");
        assert_eq!(short_date(before, eve, plus_hour), "1 Jan 2027 00:30");
    }

    /// A distant deadline reads as the day and month it falls on, with the year only when it
    /// differs from now's, and a zone moves the day the label names.
    #[test]
    fn day_month_names_the_local_day_and_month() {
        assert_eq!(day_month(NOW, at("2026-12-21T21:14:04Z"), utc), "21 Dec");
        assert_eq!(day_month(NOW, at("2026-11-25T21:14:04Z"), utc), "25 Nov");
        assert_eq!(
            day_month(NOW, at("2027-01-05T12:00:00Z"), utc),
            "5 Jan 2027"
        );

        let now = at("2026-11-25T22:00:00Z");
        let late = at("2026-11-25T23:30:00Z");
        assert_eq!(day_month(now, late, utc), "25 Nov");
        assert_eq!(day_month(now, late, plus_hour), "26 Nov");

        let eve = at("2026-12-31T23:30:00Z");
        let before = at("2026-12-31T12:00:00Z");
        assert_eq!(day_month(before, eve, utc), "31 Dec");
        assert_eq!(day_month(before, eve, plus_hour), "1 Jan 2027");
    }

    /// A detail line reads the wait and the clock from one call, and a text that names no instant
    /// gives neither.
    #[test]
    fn when_names_the_wait_and_the_local_time() {
        assert_eq!(
            when(NOW, "2026-11-18T21:14:04Z", utc),
            Some(("7d ago".to_string(), "18 Nov 21:14".to_string()))
        );
        assert_eq!(
            when(NOW, "2026-11-25T23:14:04Z", utc),
            Some(("in 2h".to_string(), "23:14".to_string()))
        );
        assert_eq!(
            when(NOW, "2026-11-18T21:14:04Z", plus_hour),
            Some(("7d ago".to_string(), "18 Nov 22:14".to_string()))
        );
        assert_eq!(when(NOW, "", utc), None);
        assert_eq!(when(NOW, "soon", utc), None);
    }

    /// A whole minute reads in the short form every other place uses, and a minute with seconds
    /// left keeps them.
    #[test]
    fn elapsed_label_reads_a_whole_minute_short() {
        assert_eq!(elapsed_label(59_000), "59s");
        assert_eq!(elapsed_label(60_000), "1m");
        assert_eq!(elapsed_label(540_000), "9m");
        assert_eq!(elapsed_label(545_000), "9m 05s");
        assert_eq!(elapsed_label(75_000), "1m 15s");
    }
}
