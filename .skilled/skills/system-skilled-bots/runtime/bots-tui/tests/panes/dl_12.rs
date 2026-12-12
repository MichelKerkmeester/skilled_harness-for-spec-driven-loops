// ───────────────────────────────────────────────────────────────────
// MODULE: Theme Ground Tests
// ───────────────────────────────────────────────────────────────────

//! A picked theme decides the surface polarity, so a page measured on the other side of mid grey
//! never leaves the theme's inks on a surface they were not chosen against.

use ratatui::style::Color;

use bots_tui::style::look::{Ground, Polarity, Surface, ThemeName, Tier};
use bots_tui::style::Theme;
use bots_tui::Options;

/// A picked theme decides the polarity whatever the terminal reported, so light inks never draw on
/// a dark reply's page and dark inks never draw on a light one.
#[test]
fn dl_12_theme_flag_overrides_the_query() {
    let light = Options {
        tier: Tier::Rgb,
        theme: ThemeName::Light,
        ground: Ground {
            polarity: Polarity::Dark,
            page: Some((0x1e, 0x1e, 0x1e)),
        },
        ..Options::default()
    };
    assert_eq!(
        Theme::new(&light).look().fill(Surface::Raised),
        Some(Color::Rgb(0xe7, 0xe6, 0xe1)),
        "the light pairs over a dark reply"
    );

    let dark = Options {
        tier: Tier::Rgb,
        theme: ThemeName::Dark,
        ground: Ground {
            polarity: Polarity::Light,
            page: Some((0xfa, 0xfa, 0xfa)),
        },
        ..Options::default()
    };
    // The dark sheet draws no plane at all, so over a light reply it draws no fill, and never the
    // light pairs.
    assert_eq!(
        Theme::new(&dark).look().fill(Surface::Raised),
        None,
        "the dark sheet over a light reply"
    );
}

/// A mono screen holds no background, so a picked theme never puts a surface back on one.
#[test]
fn dl_12_no_color_beats_theme_for_surfaces() {
    let opts = Options {
        mono: true,
        tier: Tier::Rgb,
        theme: ThemeName::Light,
        ..Options::default()
    };
    assert_eq!(
        Theme::new(&opts).look().fill(Surface::Raised),
        None,
        "a mono screen draws no surface under a picked theme"
    );
}

/// A live switch flips the pairs with the theme, and a switch back to system takes the sheet the
/// start read found, the dark one when the query was skipped, which draws no plane.
#[test]
fn dl_12_a_live_theme_switch_flips_the_pairs() {
    let opts = Options {
        tier: Tier::Rgb,
        ..Options::default()
    };
    let theme = Theme::new(&opts);
    assert_eq!(
        theme
            .with_name(ThemeName::Light)
            .look()
            .fill(Surface::Raised),
        Some(Color::Rgb(0xe7, 0xe6, 0xe1)),
        "the light pairs after the switch"
    );
    assert_eq!(
        theme
            .with_name(ThemeName::System)
            .look()
            .fill(Surface::Raised),
        None,
        "the no-reply dark sheet on a switch back to system"
    );
}

/// A dark theme keeps the dark sheet on a light reply, because the reported page does not belong to
/// the polarity the theme draws, so it draws no plane rather than the light chrome.
#[test]
fn dl_12_theme_dark_on_a_light_reply_keeps_dark() {
    let opts = Options {
        tier: Tier::Rgb,
        theme: ThemeName::Dark,
        ground: Ground {
            polarity: Polarity::Light,
            page: Some((0xfa, 0xfa, 0xfa)),
        },
        ..Options::default()
    };
    assert_eq!(
        Theme::new(&opts).look().fill(Surface::Chrome),
        None,
        "the dark sheet over a light reply"
    );
}
