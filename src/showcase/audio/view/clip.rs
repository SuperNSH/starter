//! The clip player: the zoomable waveform (drag to select a region, tap
//! to move the playhead), the overview strip (drag to scrub), and the
//! transport with its loop, over the bundled clip or an opened file.

use std::{rc::Rc, time::Duration};

use nsh_core::{
    Bounds, Points,
    file_dialog::FileFilter,
    picker::{FilePickRequest, PickedFile, PickedStatus},
    prelude::*,
};
// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use super::draw;
use super::parts::{field_row, panel, readout, small_button, value_slider};
use crate::showcase::audio::decode::{DecodeError, decode};
use crate::showcase::audio::dsp::pyramid::Pyramid;
use crate::showcase::audio::source::voice_clip;
use crate::showcase::audio::speaker::{self, RATE, SECONDS, Track};
use crate::showcase::audio::transport::{Transport, format_seconds};
use crate::store::locale;
use crate::ui;

/// Samples per level-0 bucket of the pyramid.
const BUCKET: usize = 16;
const TICK: Duration = Duration::from_millis(50);
/// A drag shorter than this, in points, is a tap.
const TAP_SLOP: f32 = 4.0;
const WAVE_H: f32 = 160.0;
const OVERVIEW_H: f32 = 40.0;

/// The largest audio file the player opens.
const MAX_FILE: u64 = 64 * 1024 * 1024;

/// What the player holds: the samples' pyramid, their rate, what the
/// speaker plays, and a line saying where they came from.
#[derive(Clone)]
struct Clip {
    pyr: Rc<Pyramid>,
    rate: u32,
    track: Track,
    about: About,
}

/// Where the clip came from, or why an opened file is not one: kept as
/// facts, so the line redraws in a new language.
#[derive(Clone, PartialEq)]
enum About {
    Bundled,
    Opened {
        name: String,
        rate: u32,
        channels: usize,
    },
    TooLarge(String),
    Failed(String, DecodeError),
}

impl About {
    /// The line in the app's language. Tracked.
    fn text(&self) -> String {
        locale::app_locale();
        match self {
            About::Bundled => t!("audio.clip.bundled", rate = RATE).to_string(),
            About::Opened {
                name,
                rate,
                channels,
            } => {
                let channels = match channels {
                    1 => t!("audio.clip.mono").to_string(),
                    n => t!("audio.clip.mixed", n = n).to_string(),
                };
                format!("{name} · {rate} Hz · {channels}")
            }
            About::TooLarge(name) => t!(
                "audio.clip.too_large",
                name = name,
                mb = MAX_FILE / 1024 / 1024
            )
            .to_string(),
            About::Failed(name, why) => {
                t!("audio.clip.failed", name = name, why = why.text()).to_string()
            }
        }
    }
}

/// Two clips are the same when they draw the same pyramid and say the same.
impl PartialEq for Clip {
    fn eq(&self, other: &Self) -> bool {
        Rc::ptr_eq(&self.pyr, &other.pyr) && self.about == other.about
    }
}

impl Clip {
    fn bundled() -> Self {
        Clip {
            pyr: Rc::new(Pyramid::new(voice_clip(RATE, SECONDS), BUCKET)),
            rate: RATE,
            track: Track::Bundled,
            about: About::Bundled,
        }
    }

    /// The picked file decoded, or why it is not a clip.
    fn opened(file: PickedFile, id: u32) -> Result<(Clip, f64), About> {
        if file.status == PickedStatus::TooLarge {
            return Err(About::TooLarge(file.name));
        }
        let name = file.name.clone();
        let decoded = decode(&name, file.data.bytes().to_vec())
            .map_err(|e| About::Failed(name.clone(), e))?;
        let seconds = decoded.seconds();
        let samples: Rc<[f32]> = decoded.samples.into();
        let clip = Clip {
            pyr: Rc::new(Pyramid::new(samples.to_vec(), BUCKET)),
            rate: decoded.rate,
            track: Track::Opened {
                id,
                samples,
                rate: decoded.rate,
            },
            about: About::Opened {
                name,
                rate: decoded.rate,
                channels: decoded.channels,
            },
        };
        Ok((clip, seconds))
    }
}

/// Where a drag on the waveform began, and whether it became a selection.
#[derive(Clone, Copy, Default)]
struct Gesture {
    anchor_x: f32,
    moved: bool,
}

#[component]
pub fn ClipPlayer() -> impl IntoElement {
    let clip = signal(Clip::bundled());
    let t = signal(Transport::new(SECONDS as f64));
    let opened = stored(0_u32);
    speaker::attach(t, move || clip.with(|c| c.track.clone()));
    let owner = Owner::current();
    let open = move || {
        spawn(async move {
            let request = FilePickRequest::new(false, 1)
                .filter(FileFilter::new("Audio", ["wav", "flac", "mp3", "ogg"]))
                .max_size(MAX_FILE);
            let picked = pick_files(request).await;
            let Some(file) = picked.into_iter().next().filter(|_| owner.is_live()) else {
                return;
            };
            opened.with(|n| *n += 1);
            match Clip::opened(file, opened.get()) {
                Ok((next, seconds)) => {
                    clip.set(next);
                    t.set(Transport::new(seconds));
                }
                Err(why) => clip.update(|c| c.about = why),
            }
        });
    };
    set_interval(TICK, move || {
        if t.with_untracked(|t| t.playing) {
            t.update(|t| t.advance(TICK.as_secs_f64()));
        }
    });
    let (width, ov_width) = (signal(0.0_f32), signal(0.0_f32));
    let gesture = stored(Gesture::default());
    let wave = canvas(move || {
        clip.with(|c| {
            let rate = f64::from(c.rate);
            t.with(|t| draw::waveform(&c.pyr, rate, t, width.get(), WAVE_H))
        })
    })
    .h(px(WAVE_H))
    .test_id("audio-waveform")
    .label("Waveform: drag to select, tap to move the playhead")
    .rounded(px(6.0))
    .on_layout(move |frame: &Bounds<Points>| width.set(frame.size.width.0))
    .claim_touches(TouchClaim::on_start())
    .keep_touches(true)
    .on_responder_grant(move |e: &ResponderEvent| {
        gesture.replace(Gesture {
            anchor_x: e.location.x.0,
            moved: false,
        });
    })
    .on_responder_move(move |e: &ResponderEvent| {
        let (x, g) = (e.location.x.0, gesture.get());
        if g.moved || (x - g.anchor_x).abs() > TAP_SLOP {
            gesture.with(|g| g.moved = true);
            let w = width.get_untracked();
            t.update(|t| t.select(t.time_at(g.anchor_x, w), t.time_at(x, w)));
        }
    })
    .on_responder_release(move |_: &ResponderEvent| {
        let g = gesture.get();
        if !g.moved {
            let w = width.get_untracked();
            t.update(|t| t.seek(t.time_at(g.anchor_x, w)));
        }
    });
    let scrub = move |e: &ResponderEvent| {
        let f = (e.location.x.0 / ov_width.get_untracked().max(1.0)).clamp(0.0, 1.0) as f64;
        t.update(|t| t.seek(f * t.duration));
    };
    let overview = canvas(move || {
        clip.with(|c| {
            let rate = f64::from(c.rate);
            t.with(|t| draw::overview(&c.pyr, rate, t, ov_width.get(), OVERVIEW_H))
        })
    })
    .h(px(OVERVIEW_H))
    .test_id("audio-overview")
    .label("Clip overview: drag to scrub")
    .on_layout(move |frame: &Bounds<Points>| ov_width.set(frame.size.width.0))
    .claim_touches(TouchClaim::on_start())
    .keep_touches(true)
    .on_responder_grant(scrub)
    .on_responder_move(scrub);
    let has_selection = move || t.with(|t| t.selection.is_some());
    let anchor = move |t: &Transport| {
        let end = t.view_start + t.visible();
        if (t.view_start..=end).contains(&t.position) {
            t.position
        } else {
            t.view_start + t.visible() / 2.0
        }
    };
    panel(
        "audio.clip.title",
        "audio.clip.subtitle",
        view()
            .flex_col()
            .gap_3()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_2()
                    .child(small_button(
                        locale::text("audio.clip.open"),
                        "Open audio file",
                        false,
                        open,
                    ))
                    .child(readout("audio-file", move || clip.with(|c| c.about.text()))),
            )
            .child(wave)
            .child(overview)
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_2()
                    .child(ui::button::button_with(
                        move || {
                            locale::text(if t.with(|t| t.playing) {
                                "audio.clip.pause"
                            } else {
                                "audio.clip.play"
                            })()
                        },
                        ui::button::ButtonVariant::Primary,
                        ui::button::ButtonSize::Small,
                        false,
                        None,
                        move || t.update(Transport::toggle),
                    ))
                    .child(small_button(
                        locale::text("audio.clip.stop"),
                        "Stop",
                        false,
                        move || t.update(Transport::stop),
                    ))
                    .child(ui::button::choice_button(
                        locale::text("audio.clip.loop"),
                        "Loop selection",
                        move || t.with(|t| t.looping),
                        move || !has_selection(),
                        move || t.update(|t| t.set_looping(!t.looping)),
                    ))
                    .child(small_button(
                        locale::text("audio.clip.clear_selection"),
                        "Clear selection",
                        move || !has_selection(),
                        move || t.update(Transport::clear_selection),
                    )),
            )
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_2()
                    .child(small_button(
                        "−",
                        "Zoom out",
                        move || t.with(|t| t.zoom <= 1.0),
                        move || t.update(|t| t.zoom_by(0.5, anchor(t))),
                    ))
                    .child(small_button("+", "Zoom in", false, move || {
                        t.update(|t| t.zoom_by(2.0, anchor(t)))
                    }))
                    .child(small_button(
                        locale::text("audio.clip.fit"),
                        "Zoom to fit",
                        false,
                        move || t.update(Transport::fit),
                    ))
                    .child(small_button(
                        locale::text("audio.clip.zoom_selection"),
                        "Zoom to selection",
                        move || !has_selection(),
                        move || t.update(Transport::zoom_to_selection),
                    )),
            )
            .child(field_row(
                "audio.clip.scroll",
                value_slider(
                    "Scroll",
                    (0.0, 0.0),
                    0.0,
                    move || t.with(|t| t.view_start),
                    move || t.with(|t| t.duration - t.visible()),
                    move |start| t.update(|t| t.scroll_to(start)),
                ),
            ))
            .child(readout("audio-position", move || {
                let (at, of) = t.with(|t| (format_seconds(t.position), format_seconds(t.duration)));
                locale::app_locale();
                t!("audio.clip.position", at = at, of = of).to_string()
            }))
            .child(readout("audio-selection", move || {
                locale::app_locale();
                t.with(|t| match t.selection {
                    Some((a, b)) => t!(
                        if t.looping {
                            "audio.clip.looping"
                        } else {
                            "audio.clip.selected"
                        },
                        from = format_seconds(a),
                        to = format_seconds(b),
                        length = format_seconds(b - a)
                    )
                    .to_string(),
                    None => t!("audio.clip.no_selection").to_string(),
                })
            }))
            .child(readout("audio-zoom", move || {
                locale::app_locale();
                t.with(|t| {
                    t!(
                        "audio.clip.zoom",
                        zoom = t.zoom,
                        shown = format_seconds(t.visible()),
                        from = format_seconds(t.view_start)
                    )
                    .to_string()
                })
            })),
    )
}
