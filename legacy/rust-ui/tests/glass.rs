use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime};

use nsh_core::{
    Command, Filter, GlassEffect, MacOsBackdrop, MacOsBackdropBlending, MacOsBackdropMaterial,
    MountItem, NodeId, ViewStyle,
    color::Rgba,
    desktop::{Backdrop, DesktopCommand, WindowAttributes},
    geometry::{Bounds, Points, Size},
    platform::Os,
    time::Clock,
};
use nsh_engine::{EngineConfig, Root};
use nsh_starter::ui::glass::{GROUND_MAC, GROUND_WINDOWS, IN_APP, PANE_INSET, PANE_RADIUS, PANEL};
use nsh_testing::{Headless, MemoryStorage, Screen};

const ROOT: &str = "shell-root";
const SIDEBAR: &str = "shell-sidebar";
const HEADER: &str = "page-header";
const PANE: &str = "shell-pane";
const DIALOG: &str = "dialog-card";
const PALETTE: &str = "palette-card";
const STYLE: &str = "id:settings-interface-style";
const WAIT: Duration = Duration::from_secs(5);

type Styles = Arc<Mutex<HashMap<NodeId, ViewStyle>>>;

fn start(os: Os, version: (u16, u16), stored: &[(&str, &str)]) -> (Headless, Styles) {
    let mut config = EngineConfig::new(Root::of::<nsh_starter::App>());
    config.viewport = Size::new(Points(1280.0), Points(800.0));
    config.environment.os = os;
    config.environment.os_version = version;
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    config.storage =
        Some(MemoryStorage::new(stored.iter().map(|(key, value)| {
            ((*key).to_owned(), (*value).to_owned())
        })));
    let mut app = Headless::start(config).unwrap();
    app.wait_for(&format!("id:{ROOT}")).unwrap();
    let styles = Styles::default();
    let sink = styles.clone();
    app.observe(move |_, batch| {
        let mut styles = sink.lock().unwrap_or_else(|e| e.into_inner());
        for item in &batch.items {
            if let MountItem::ViewStyle { id, style } = item {
                styles.insert(*id, (**style).clone());
            }
        }
    });
    (app, styles)
}

fn node_of(screen: &Screen, test_id: &str) -> Option<NodeId> {
    screen
        .layout_nodes()
        .into_iter()
        .find(|node| node.test_id.as_deref() == Some(test_id))
        .map(|node| node.id)
}

fn style_of(styles: &Styles, id: NodeId) -> Option<ViewStyle> {
    styles
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(&id)
        .cloned()
}

fn mounted_style(screen: &Screen, styles: &Styles, test_id: &str) -> Option<ViewStyle> {
    style_of(styles, node_of(screen, test_id)?)
}

/// The style of the first view from `test_id` up that has a style, so a
/// control's own style is found through the view inside it that carries the id.
fn enclosing_style(screen: &Screen, styles: &Styles, test_id: &str) -> Option<ViewStyle> {
    let nodes = screen.layout_nodes();
    let mut id = nodes
        .iter()
        .find(|node| node.test_id.as_deref() == Some(test_id))?
        .id;
    loop {
        if let Some(style) = style_of(styles, id) {
            return Some(style);
        }
        id = nodes.iter().find(|node| node.id == id)?.parent;
    }
}

fn wait_mounted(
    app: &mut Headless,
    what: &str,
    styles: &Styles,
    test_id: &'static str,
    done: impl Fn(&ViewStyle) -> bool + 'static,
) {
    let styles = styles.clone();
    app.wait_until(what, WAIT, move |screen| {
        mounted_style(screen, &styles, test_id).is_some_and(|style| done(&style))
    })
    .unwrap();
}

fn wait_enclosing(
    app: &mut Headless,
    what: &str,
    styles: &Styles,
    test_id: &'static str,
    done: impl Fn(&ViewStyle) -> bool + 'static,
) {
    let styles = styles.clone();
    app.wait_until(what, WAIT, move |screen| {
        enclosing_style(screen, &styles, test_id).is_some_and(|style| done(&style))
    })
    .unwrap();
}

fn pane_bounds(app: &Headless) -> Bounds<Points> {
    app.screen()
        .layout(&format!("id:{PANE}"))
        .unwrap()
        .expect(PANE)
        .bounds
}

fn wait_pane(app: &mut Headless, what: &str, inset: f32) {
    app.wait_until(what, WAIT, move |screen| {
        let Some(layout) = screen.layout(&format!("id:{PANE}")).ok().flatten() else {
            return false;
        };
        let bounds = layout.bounds;
        let side = 232.0 + inset;
        bounds.origin.x.0 == side
            && bounds.origin.y.0 == inset
            && bounds.right().0 == 1280.0 - inset
            && bounds.bottom().0 == 800.0 - inset
    })
    .unwrap();
}

fn set_style(app: &mut Headless, name: &str) {
    if !app.screen().matches(STYLE).unwrap() {
        app.press("id:nav-settings").unwrap();
        app.wait_for(STYLE).unwrap();
    }
    app.press(&format!("{STYLE} >> role:button[{name}]"))
        .unwrap();
}

fn merged(commands: &[(NodeId, Command)]) -> WindowAttributes {
    let mut merged = WindowAttributes::default();
    let mut window = None;
    for (id, command) in commands {
        let Command::Desktop(desktop) = command else {
            continue;
        };
        match &**desktop {
            DesktopCommand::OpenWindow(open) => {
                window = Some(*id);
                merged.merge(&open.options.attributes);
            }
            DesktopCommand::SetAttributes(attributes) if Some(*id) == window => {
                merged.merge(attributes);
            }
            _ => {}
        }
    }
    merged
}

fn attributes(app: &Headless) -> WindowAttributes {
    merged(app.screen().commands())
}

fn wait_backdrop(app: &mut Headless, what: &str, backdrop: Backdrop) {
    app.wait_until(what, WAIT, |screen| {
        merged(screen.commands()).backdrop == Some(backdrop)
    })
    .unwrap();
}

fn wait_transparent(app: &mut Headless, what: &str, transparent: bool) {
    app.wait_until(what, WAIT, move |screen| {
        merged(screen.commands()).transparent == Some(transparent)
    })
    .unwrap();
}

fn wait_shown(
    app: &mut Headless,
    what: &str,
    test_id: &'static str,
    done: impl Fn(f32) -> bool + 'static,
) {
    let selector = format!("id:{test_id}");
    app.wait_until(what, WAIT, move |screen| {
        screen
            .view_style(&selector)
            .ok()
            .flatten()
            .is_some_and(|style| done(style.background_color.map_or(0.0, packed_alpha)))
    })
    .unwrap();
}

fn packed_alpha(color: u32) -> f32 {
    Rgba::from(nsh_core::Color(color)).a
}

fn shown_alpha(app: &Headless, test_id: &str) -> f32 {
    app.screen()
        .view_style(&format!("id:{test_id}"))
        .unwrap()
        .expect(test_id)
        .background_color
        .map_or(0.0, packed_alpha)
}

fn alpha(style: &ViewStyle) -> f32 {
    Rgba::from(style.background_color).a
}

fn blurs(style: &ViewStyle) -> Vec<f32> {
    style
        .effects
        .iter()
        .flat_map(|effects| effects.backdrop_filters.iter())
        .filter_map(|filter| match filter {
            Filter::Blur(radius) => Some(radius.0),
            _ => None,
        })
        .collect()
}

fn near(a: f32, b: f32) -> bool {
    (a - b).abs() < 0.01
}

fn opaque(style: &ViewStyle) -> bool {
    alpha(style) == 1.0
        && style.glass_effect == GlassEffect::None
        && style.glass_tint_color.is_none()
        && style.macos_backdrop.is_none()
        && blurs(style).is_empty()
}

fn border_width(style: &ViewStyle, width: f32) -> bool {
    style.borders.widths.to_array() == [Points(width); 4]
}

fn edge(style: &ViewStyle) -> bool {
    border_width(style, 1.0)
        && style
            .borders
            .colors
            .iter()
            .all(|color| !color.is_transparent())
}

fn pane_card(style: &ViewStyle) -> bool {
    style.border_radius.0 == PANE_RADIUS && edge(style) && opaque(style)
}

fn pane_plain(style: &ViewStyle) -> bool {
    style.border_radius.0 == 0.0 && border_width(style, 0.0) && alpha(style) == 0.0
}

fn under_window() -> MacOsBackdrop {
    let mut backdrop = MacOsBackdrop::default();
    backdrop.material = MacOsBackdropMaterial::UnderWindowBackground;
    backdrop.blending = MacOsBackdropBlending::BehindWindow;
    backdrop
}

#[test]
fn classic_keeps_the_window_opaque() {
    for os in [Os::Linux, Os::Windows] {
        let (app, styles) = start(os, (10, 0), &[]);
        assert_eq!(shown_alpha(&app, ROOT), 1.0, "{os:?}");
        assert_eq!(shown_alpha(&app, SIDEBAR), 1.0, "{os:?}");
        assert_eq!(shown_alpha(&app, HEADER), 1.0, "{os:?}");
        let bounds = pane_bounds(&app);
        assert_eq!(
            (bounds.origin.x.0, bounds.origin.y.0),
            (232.0, 0.0),
            "{os:?}"
        );
        assert!(
            pane_plain(&mounted_style(app.screen(), &styles, PANE).expect(PANE)),
            "{os:?}"
        );
        let attributes = attributes(&app);
        assert_eq!(attributes.transparent, Some(false), "{os:?}");
        assert_eq!(attributes.backdrop, Some(Backdrop::None), "{os:?}");
    }
}

#[test]
fn macos_opens_transparent_and_from_26_takes_liquid_glass() {
    let (mut app, styles) = start(Os::MacOs, (26, 0), &[]);
    wait_transparent(&mut app, "Glass opens see-through", true);
    assert_eq!(attributes(&app).backdrop, Some(Backdrop::None));
    assert!(shown_alpha(&app, ROOT) < 1.0);
    assert_eq!(shown_alpha(&app, SIDEBAR), 0.0);
    assert_eq!(shown_alpha(&app, HEADER), 1.0);
    wait_pane(&mut app, "the pane card is inset", PANE_INSET);
    wait_mounted(&mut app, "the pane card", &styles, PANE, pane_card);
    app.press("id:nav-settings").unwrap();
    app.wait_for(STYLE).unwrap();
    wait_enclosing(
        &mut app,
        "a Liquid Glass capsule",
        &styles,
        "nav-settings",
        |style| {
            style.border_radius.0 == 15.0
                && style.glass_effect == GlassEffect::Regular
                && style.glass_interactive
                && style.glass_tint_color.is_some()
                && blurs(style) == [24.0]
                && alpha(style) == 0.0
        },
    );

    set_style(&mut app, "Classic");
    wait_mounted(
        &mut app,
        "Classic covers the material",
        &styles,
        ROOT,
        opaque,
    );
    wait_transparent(&mut app, "Classic is opaque", false);
    wait_shown(&mut app, "the sidebar takes its fill again", SIDEBAR, |a| {
        a == 1.0
    });
    wait_pane(&mut app, "no card in Classic", 0.0);
    wait_mounted(
        &mut app,
        "a plain column in Classic",
        &styles,
        PANE,
        pane_plain,
    );
    wait_enclosing(
        &mut app,
        "the Classic row",
        &styles,
        "nav-settings",
        |style| {
            style.border_radius.0 == 6.0
                && style.glass_effect == GlassEffect::None
                && blurs(style).is_empty()
                && alpha(style) == 1.0
        },
    );

    set_style(&mut app, "Glass");
    wait_mounted(&mut app, "Liquid Glass again", &styles, ROOT, |style| {
        style.glass_effect == GlassEffect::Regular
            && style.glass_tint_color.is_some()
            && style.macos_backdrop.is_none()
            && blurs(style).is_empty()
            && alpha(style) < 1.0
    });
    wait_transparent(&mut app, "see-through again", true);
    wait_shown(&mut app, "the sidebar sits on the ground", SIDEBAR, |a| {
        a == 0.0
    });
    wait_pane(&mut app, "the card returns", PANE_INSET);
    wait_mounted(&mut app, "the pane card again", &styles, PANE, pane_card);
}

#[test]
fn macos_before_26_blurs_what_is_behind_the_window() {
    let (mut app, styles) = start(Os::MacOs, (15, 3), &[]);
    wait_transparent(&mut app, "Glass opens see-through", true);
    assert!(shown_alpha(&app, ROOT) < 1.0);
    wait_pane(&mut app, "the pane card is inset", PANE_INSET);
    app.press("id:nav-settings").unwrap();
    app.wait_for(STYLE).unwrap();
    wait_enclosing(
        &mut app,
        "a frosted capsule",
        &styles,
        "nav-settings",
        |style| {
            style.border_radius.0 == 15.0
                && style.glass_effect == GlassEffect::None
                && edge(style)
                && alpha(style) > 0.0
                && blurs(style).is_empty()
        },
    );
    set_style(&mut app, "Classic");
    wait_mounted(
        &mut app,
        "Classic covers the material",
        &styles,
        ROOT,
        opaque,
    );
    set_style(&mut app, "Glass");
    wait_mounted(&mut app, "the under-window blur", &styles, ROOT, |style| {
        style.glass_effect == GlassEffect::None
            && style.glass_tint_color.is_none()
            && blurs(style).is_empty()
            && near(alpha(style), GROUND_MAC)
            && style.macos_backdrop == Some(under_window())
    });
}

#[test]
fn windows_glass_is_acrylic_under_a_wash_that_follows_the_setting() {
    let (mut app, styles) = start(Os::Windows, (10, 0), &[]);
    assert_eq!(shown_alpha(&app, ROOT), 1.0);
    assert_eq!(attributes(&app).backdrop, Some(Backdrop::None));
    assert!(pane_plain(
        &mounted_style(app.screen(), &styles, PANE).expect(PANE)
    ));

    set_style(&mut app, "Glass");
    wait_mounted(&mut app, "the wash over Acrylic", &styles, ROOT, |style| {
        near(alpha(style), GROUND_WINDOWS) && blurs(style).is_empty()
    });
    wait_backdrop(&mut app, "Acrylic on", Backdrop::Popover);
    assert_eq!(attributes(&app).transparent, Some(false));
    assert_eq!(shown_alpha(&app, SIDEBAR), 0.0);
    assert_eq!(shown_alpha(&app, HEADER), 1.0);
    wait_pane(&mut app, "the pane card is inset", PANE_INSET);
    wait_mounted(&mut app, "the pane card", &styles, PANE, pane_card);

    set_style(&mut app, "Classic");
    wait_mounted(&mut app, "opaque again", &styles, ROOT, opaque);
    wait_backdrop(&mut app, "Acrylic off", Backdrop::None);
    assert_eq!(attributes(&app).transparent, Some(false));
    wait_pane(&mut app, "no card in Classic", 0.0);
    wait_mounted(
        &mut app,
        "a plain column in Classic",
        &styles,
        PANE,
        pane_plain,
    );
}

#[test]
fn glass_frosts_the_palette_in_app_on_android_and_web() {
    for os in [Os::Android, Os::Web] {
        let (mut app, styles) = start(os, (31, 0), &[]);
        set_style(&mut app, "Classic");
        app.press_key("mod+k").unwrap();
        app.wait_for(&format!("id:{PALETTE}")).unwrap();
        assert_eq!(shown_alpha(&app, PALETTE), 1.0, "{os:?}: a classic palette");
        app.press_key("mod+k").unwrap();
        app.wait_for_gone(&format!("id:{PALETTE}"), WAIT).unwrap();

        set_style(&mut app, "Glass");
        app.press_key("mod+k").unwrap();
        app.wait_for(&format!("id:{PALETTE}")).unwrap();
        wait_mounted(&mut app, "the palette frosts", &styles, PALETTE, |style| {
            style.glass_effect == GlassEffect::None
                && near(alpha(style), IN_APP)
                && blurs(style) == [24.0]
        });
        assert_eq!(shown_alpha(&app, ROOT), 1.0, "{os:?}: no window material");
        assert!(
            pane_plain(&mounted_style(app.screen(), &styles, PANE).expect(PANE)),
            "{os:?}: no card without a window material"
        );
    }
}

#[test]
fn glass_frosts_the_dialog_card_on_macos() {
    let cases: [((u16, u16), f32, f32, bool); 2] =
        [((26, 0), 28.0, 1.7, true), ((15, 0), 24.0, 1.4, false)];
    for (version, radius, saturate, liquid) in cases {
        let (mut app, styles) = start(Os::MacOs, version, &[]);
        set_style(&mut app, "Classic");
        app.press("id:nav-gallery").unwrap();
        app.wait_for("text:Overlays").unwrap();
        app.press("role:button[Open dialog]").unwrap();
        app.wait_for("text:Delete the draft?").unwrap();
        wait_mounted(&mut app, "a classic dialog", &styles, DIALOG, opaque);
        app.press("role:button[Cancel]").unwrap();
        app.wait_for_gone("text:Delete the draft?", WAIT).unwrap();

        set_style(&mut app, "Glass");
        app.press("id:nav-gallery").unwrap();
        app.wait_for("text:Overlays").unwrap();
        app.press("role:button[Open dialog]").unwrap();
        app.wait_for("text:Delete the draft?").unwrap();
        wait_mounted(
            &mut app,
            "the dialog frosts",
            &styles,
            DIALOG,
            move |style| {
                style.glass_effect
                    == if liquid {
                        GlassEffect::Regular
                    } else {
                        GlassEffect::None
                    }
                    && near(alpha(style), PANEL)
                    && style.effects.iter().any(|effects| {
                        effects
                            .backdrop_filters
                            .contains(&Filter::Blur(Points(radius)))
                            && effects
                                .backdrop_filters
                                .contains(&Filter::Saturate(saturate))
                    })
            },
        );
        app.press("role:button[Cancel]").unwrap();
        app.wait_for_gone("text:Delete the draft?", WAIT).unwrap();
    }
}

#[test]
fn the_stored_style_beats_the_system_default() {
    let classic = (
        "app.config",
        r#"{"schema_version":2,"interface_style":"classic"}"#,
    );
    let (app, _) = start(Os::MacOs, (26, 0), &[classic]);
    assert_eq!(shown_alpha(&app, ROOT), 1.0);
    assert_eq!(shown_alpha(&app, SIDEBAR), 1.0);
    assert_eq!(attributes(&app).transparent, Some(false));

    let glass = (
        "app.config",
        r#"{"schema_version":2,"interface_style":"glass"}"#,
    );
    let (mut app, _) = start(Os::Windows, (10, 0), &[glass]);
    wait_backdrop(&mut app, "the stored glass is restored", Backdrop::Popover);
}

#[test]
fn high_contrast_forces_classic_and_linux_offers_no_glass() {
    let high_contrast = (
        "app.config",
        r#"{"schema_version":2,"palette":"high-contrast","interface_style":"glass"}"#,
    );
    let (mut app, _) = start(Os::MacOs, (26, 0), &[high_contrast]);
    assert_eq!(shown_alpha(&app, ROOT), 1.0);
    app.press("id:page-settings").unwrap();
    app.wait_for("id:settings-appearance").unwrap();
    assert_eq!(app.screen().count(STYLE).unwrap(), 0);

    let glass = (
        "app.config",
        r#"{"schema_version":2,"interface_style":"glass"}"#,
    );
    let (mut app, _) = start(Os::Linux, (0, 0), &[glass]);
    assert_eq!(shown_alpha(&app, ROOT), 1.0);
    assert_eq!(shown_alpha(&app, SIDEBAR), 1.0);
    app.press("id:page-settings").unwrap();
    app.wait_for("id:settings-appearance").unwrap();
    assert_eq!(app.screen().count(STYLE).unwrap(), 0);
}
