use nsh_base::theme;
use nsh_core::GlassEffect;
use nsh_core::desktop::{Backdrop, WindowAttributes};
use nsh_core::element::desktop::window_state;
use nsh_core::platform::Os;
use nsh_core::prelude::*;

pub const GROUND_MAC: f32 = 0.8;
pub const GROUND_WINDOWS: f32 = 0.84;
const TINT_DARK: f32 = 0.65;
const TINT_LIGHT: f32 = 0.28;
const WASH_DARK: f32 = 0.66;
const WASH_LIGHT: f32 = 0.56;
pub const PANEL: f32 = 0.72;
const TOAST: f32 = 0.48;
const DIALOG: f32 = 0.72;
pub const IN_APP: f32 = 0.85;
pub const PANE_INSET: f32 = 8.0;
pub const PANE_RADIUS: f32 = 8.0;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Surface {
    Popover,
    Toast,
    Dialog,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Blur {
    pub radius: f32,
    pub saturate: f32,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Ground {
    pub fill: AdaptiveColor,
    pub glass: bool,
    pub tint: Option<AdaptiveColor>,
    pub blur: Option<Blur>,
    pub macos_backdrop: Option<MacOsBackdrop>,
}

impl Ground {
    const PLAIN: Ground = Ground {
        fill: AdaptiveColor::TRANSPARENT,
        glass: false,
        tint: None,
        blur: None,
        macos_backdrop: None,
    };
}

pub fn window_attributes(glass: bool, os: Os) -> WindowAttributes {
    let mut attributes = WindowAttributes::default();
    // why: Windows ignores `transparent` changes after the window opens, so there only the backdrop follows the style.
    attributes.transparent = Some(glass && os == Os::MacOs);
    attributes.backdrop = Some(if glass && os == Os::Windows {
        Backdrop::Popover
    } else {
        Backdrop::None
    });
    attributes
}

fn shows_material(os: Os) -> bool {
    matches!(os, Os::MacOs | Os::Windows)
}

fn liquid(os: Os, version: (u16, u16)) -> bool {
    os == Os::MacOs && version.0 >= 26
}

pub fn ground(
    background: AdaptiveColor,
    active: bool,
    glass: bool,
    os: Os,
    version: (u16, u16),
    dark: bool,
) -> Ground {
    if !glass || !active || !shows_material(os) {
        return Ground {
            fill: background,
            ..Ground::PLAIN
        };
    }
    if os == Os::Windows {
        return Ground {
            fill: background.opacity(GROUND_WINDOWS),
            ..Ground::PLAIN
        };
    }
    if liquid(os, version) {
        let (fill, tint) = if dark {
            (background.opacity(WASH_DARK), background.opacity(TINT_DARK))
        } else {
            (
                background
                    .map(|c| c.mix_oklab(white(), 0.45))
                    .opacity(WASH_LIGHT),
                background.opacity(TINT_LIGHT),
            )
        };
        return Ground {
            fill,
            tint: Some(tint),
            glass: true,
            ..Ground::PLAIN
        };
    }
    let mut backdrop = MacOsBackdrop::default();
    backdrop.material = MacOsBackdropMaterial::UnderWindowBackground;
    backdrop.blending = MacOsBackdropBlending::BehindWindow;
    Ground {
        fill: background.opacity(GROUND_MAC),
        macos_backdrop: Some(backdrop),
        ..Ground::PLAIN
    }
}

pub fn overlay(
    fill: AdaptiveColor,
    surface: Surface,
    glass: bool,
    os: Os,
    version: (u16, u16),
) -> Ground {
    if !glass {
        return Ground {
            fill,
            ..Ground::PLAIN
        };
    }
    match os {
        Os::MacOs => {
            let liquid = liquid(os, version);
            let alpha = match surface {
                Surface::Popover => PANEL,
                Surface::Toast => TOAST,
                Surface::Dialog => DIALOG,
            };
            let blur = if liquid {
                Blur {
                    radius: 28.0,
                    saturate: 1.7,
                }
            } else {
                Blur {
                    radius: 24.0,
                    saturate: 1.4,
                }
            };
            Ground {
                fill: fill.opacity(alpha),
                glass: liquid,
                blur: Some(blur),
                ..Ground::PLAIN
            }
        }
        Os::Ios | Os::Android | Os::Web => Ground {
            fill: fill.opacity(IN_APP),
            blur: Some(Blur {
                radius: 24.0,
                saturate: 1.6,
            }),
            ..Ground::PLAIN
        },
        _ => Ground {
            fill,
            ..Ground::PLAIN
        },
    }
}

#[derive(Clone, Copy, PartialEq, Default)]
pub struct Mode(pub bool);

pub fn on() -> bool {
    global::<Mode>().get().0
}

pub fn set(glass: bool) {
    global::<Mode>().set(Mode(glass));
}

pub fn has_window_material() -> bool {
    on() && shows_material(os())
}

pub fn liquid_glass() -> bool {
    liquid(os(), os_version())
}

pub fn paint<S: Styled>(s: S, spec: impl Fn() -> Ground + Copy + 'static) -> S {
    s.bg(move || spec().fill)
        .glass_tint_color(move || spec().tint)
        .style_with(move |s| {
            let ground = spec();
            let s = if ground.glass {
                s.glass_effect(GlassEffect::Regular)
            } else {
                s
            };
            match ground.blur {
                Some(blur) => s
                    .backdrop_blur(px(blur.radius))
                    .backdrop_saturate(blur.saturate),
                None => s,
            }
        })
}

pub fn shell_root(view: View) -> View {
    paint(view, shell_ground).macos_backdrop(move || shell_ground().macos_backdrop)
}

fn active() -> bool {
    window_state().is_none_or(|state| state.focused)
}

pub fn shell_ground() -> Ground {
    ground(
        theme().background,
        active(),
        on(),
        os(),
        os_version(),
        dark(),
    )
}

pub fn popover_ground() -> Ground {
    overlay(theme().popover, Surface::Popover, on(), os(), os_version())
}

pub fn sheet_ground() -> Ground {
    overlay(theme().card, Surface::Popover, on(), os(), os_version())
}

pub fn toast_ground() -> Ground {
    overlay(theme().card, Surface::Toast, on(), os(), os_version())
}

pub fn dialog_ground() -> Ground {
    overlay(theme().card, Surface::Dialog, on(), os(), os_version())
}

#[cfg(test)]
mod tests {
    use super::*;

    const EVERY_OS: [Os; 6] = [
        Os::Ios,
        Os::Android,
        Os::MacOs,
        Os::Windows,
        Os::Linux,
        Os::Web,
    ];

    fn under_window() -> MacOsBackdrop {
        let mut backdrop = MacOsBackdrop::default();
        backdrop.material = MacOsBackdropMaterial::UnderWindowBackground;
        backdrop.blending = MacOsBackdropBlending::BehindWindow;
        backdrop
    }

    #[test]
    fn the_ground_is_opaque_without_glass_or_without_a_window_material() {
        let background = AdaptiveColor::rgb(0x111111, 0x222222);
        for os in EVERY_OS {
            for version in [(26, 0), (15, 0), (31, 0)] {
                let classic = ground(background, true, false, os, version, true);
                assert_eq!(
                    classic,
                    Ground {
                        fill: background,
                        ..Ground::PLAIN
                    },
                    "{os:?}"
                );
                let inactive = ground(background, false, true, os, version, true);
                assert_eq!(inactive, classic, "{os:?}");
            }
        }
        let phone = ground(background, true, true, Os::Android, (31, 0), true);
        assert_eq!(phone.fill, background);
        let web = ground(background, true, true, Os::Web, (0, 0), false);
        assert_eq!(web.fill, background);
    }

    #[test]
    fn the_ground_takes_the_system_material_of_each_desktop() {
        let background = AdaptiveColor::rgb(0xf6f7f9, 0x0c0e11);

        let liquid = ground(background, true, true, Os::MacOs, (26, 0), true);
        assert!(liquid.glass && liquid.blur.is_none() && liquid.macos_backdrop.is_none());
        assert_eq!(liquid.tint, Some(background.opacity(TINT_DARK)));
        assert_eq!(liquid.fill, background.opacity(WASH_DARK));

        let liquid_light = ground(background, true, true, Os::MacOs, (26, 1), false);
        assert!(liquid_light.glass);
        assert_eq!(liquid_light.tint, Some(background.opacity(TINT_LIGHT)));
        assert_eq!(
            liquid_light.fill,
            background
                .map(|c| c.mix_oklab(white(), 0.45))
                .opacity(WASH_LIGHT)
        );

        let tinted = AdaptiveColor::rgb(0xfdf6e3, 0x002b36);
        let wash = ground(tinted, true, true, Os::MacOs, (26, 0), false);
        assert_eq!(
            wash.fill,
            tinted
                .map(|c| c.mix_oklab(white(), 0.45))
                .opacity(WASH_LIGHT)
        );
        let drift = (wash.fill.light.h - tinted.light.h).abs() * 360.0;
        assert!(
            drift < 4.0,
            "the light wash keeps its hue: {drift} degrees off"
        );

        let pre_liquid = ground(background, true, true, Os::MacOs, (15, 3), true);
        assert!(!pre_liquid.glass && pre_liquid.tint.is_none() && pre_liquid.blur.is_none());
        assert_eq!(pre_liquid.fill, background.opacity(GROUND_MAC));
        assert_eq!(pre_liquid.macos_backdrop, Some(under_window()));

        let windows = ground(background, true, true, Os::Windows, (10, 0), true);
        assert_eq!(windows.fill, background.opacity(GROUND_WINDOWS));
        assert!(!windows.glass && windows.tint.is_none() && windows.blur.is_none());
        assert!(windows.macos_backdrop.is_none());
    }

    #[test]
    fn overlays_frost_where_something_blurs_behind_them() {
        let panel = AdaptiveColor::rgb(0xeceef2, 0x1e2023);
        for os in EVERY_OS {
            let classic = overlay(panel, Surface::Dialog, false, os, (26, 0));
            assert_eq!(
                classic,
                Ground {
                    fill: panel,
                    ..Ground::PLAIN
                },
                "{os:?}"
            );
        }
        for os in [Os::Windows, Os::Linux] {
            let opaque = overlay(panel, Surface::Toast, true, os, (26, 0));
            assert_eq!(opaque.fill, panel, "{os:?}");
            assert!(!opaque.glass && opaque.blur.is_none(), "{os:?}");
        }

        let liquid = overlay(panel, Surface::Popover, true, Os::MacOs, (26, 0));
        assert!(liquid.glass && liquid.tint.is_none() && liquid.macos_backdrop.is_none());
        assert_eq!(
            liquid.blur,
            Some(Blur {
                radius: 28.0,
                saturate: 1.7
            })
        );
        assert_eq!(liquid.fill, panel.opacity(PANEL));

        let toast = overlay(panel, Surface::Toast, true, Os::MacOs, (26, 0));
        assert_eq!(toast.fill, panel.opacity(TOAST));

        let frosted = overlay(panel, Surface::Dialog, true, Os::MacOs, (15, 0));
        assert!(!frosted.glass);
        assert_eq!(
            frosted.blur,
            Some(Blur {
                radius: 24.0,
                saturate: 1.4
            })
        );
        assert_eq!(frosted.fill, panel.opacity(DIALOG));

        for os in [Os::Ios, Os::Android, Os::Web] {
            let in_app = overlay(panel, Surface::Popover, true, os, (31, 0));
            assert!(!in_app.glass && in_app.tint.is_none(), "{os:?}");
            assert_eq!(
                in_app.blur,
                Some(Blur {
                    radius: 24.0,
                    saturate: 1.6
                }),
                "{os:?}"
            );
            assert_eq!(in_app.fill, panel.opacity(IN_APP), "{os:?}");
        }
    }

    #[test]
    fn the_window_material_follows_the_style_and_windows_only_moves_its_backdrop() {
        for os in EVERY_OS {
            let classic = window_attributes(false, os);
            assert_eq!(classic.transparent, Some(false), "{os:?}");
            assert_eq!(classic.backdrop, Some(Backdrop::None), "{os:?}");
            let glass = window_attributes(true, os);
            assert_eq!(glass.transparent, Some(os == Os::MacOs), "{os:?}");
            let backdrop = if os == Os::Windows {
                Backdrop::Popover
            } else {
                Backdrop::None
            };
            assert_eq!(glass.backdrop, Some(backdrop), "{os:?}");
        }
    }
}
