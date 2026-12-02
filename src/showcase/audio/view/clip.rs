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

use super::draw;
use super::parts::{field_row, panel, readout, small_button, value_slider};
use crate::showcase::audio::decode::decode;
use crate::showcase::audio::dsp::pyramid::Pyramid;
use crate::showcase::audio::source::voice_clip;
use crate::showcase::audio::speaker::{self, RATE, SECONDS, Track};
use crate::showcase::audio::transport::{Transport, format_seconds};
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
    about: String,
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
            about: format!("Bundled voice clip · {RATE} Hz · mono"),
        }
    }

    /// The picked file decoded, or why it is not a clip.
    fn opened(file: PickedFile, id: u32) -> Result<(Clip, f64), String> {
        if file.status == PickedStatus::TooLarge {
            return Err(format!(
                "{} did not open: larger than {} MB",
                file.name,
                MAX_FILE / 1024 / 1024
            ));
        }
        let name = file.name.clone();
        let decoded = decode(&name, file.data.bytes().to_vec())
            .map_err(|e| format!("{name} did not open: {e}"))?;
        let seconds = decoded.seconds();
        let channels = match decoded.channels {
            1 => "mono".to_owned(),
            n => format!("{n} channels mixed to mono"),
        };
        let samples: Rc<[f32]> = decoded.samples.into();
        let clip = Clip {
            pyr: Rc::new(Pyramid::new(samples.to_vec(), BUCKET)),
            rate: decoded.rate,
            track: Track::Opened {
                id,
                samples,
                rate: decoded.rate,
            },
            about: format!("{name} · {} Hz · {channels}", decoded.rate),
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
        "Clip player",
        "A synthetic voice clip, or an audio file you open, through the speakers: zoom, scroll, select a region, loop it, scrub the playhead",
        view()
            .flex_col()
            .gap_3()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_2()
                    .child(small_button("Open audio…", "Open audio file", false, open))
                    .child(readout("audio-file", move || {
                        clip.with(|c| c.about.clone())
                    })),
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
                            if t.with(|t| t.playing) {
                                "Pause"
                            } else {
                                "Play"
                            }
                        },
                        ui::button::ButtonVariant::Primary,
                        ui::button::ButtonSize::Small,
                        false,
                        None,
                        move || t.update(Transport::toggle),
                    ))
                    .child(small_button("Stop", "Stop", false, move || {
                        t.update(Transport::stop)
                    }))
                    .child(ui::button::choice_button(
                        "Loop",
                        "Loop selection",
                        move || t.with(|t| t.looping),
                        move || !has_selection(),
                        move || t.update(|t| t.set_looping(!t.looping)),
                    ))
                    .child(small_button(
                        "Clear selection",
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
                    .child(small_button("Fit", "Zoom to fit", false, move || {
                        t.update(Transport::fit)
                    }))
                    .child(small_button(
                        "Zoom to selection",
                        "Zoom to selection",
                        move || !has_selection(),
                        move || t.update(Transport::zoom_to_selection),
                    )),
            )
            .child(field_row(
                "Scroll",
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
                t.with(|t| {
                    format!(
                        "{} of {}",
                        format_seconds(t.position),
                        format_seconds(t.duration)
                    )
                })
            }))
            .child(readout("audio-selection", move || {
                t.with(|t| match t.selection {
                    Some((a, b)) => format!(
                        "{} {} – {} · {}",
                        if t.looping { "Looping" } else { "Selected" },
                        format_seconds(a),
                        format_seconds(b),
                        format_seconds(b - a)
                    ),
                    None => String::from("No selection"),
                })
            }))
            .child(readout("audio-zoom", move || {
                t.with(|t| {
                    format!(
                        "Zoom {}× · {} shown from {}",
                        t.zoom,
                        format_seconds(t.visible()),
                        format_seconds(t.view_start)
                    )
                })
            })),
    )
}
