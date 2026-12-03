use std::time::Duration;

use nsh_base::theme;
use nsh_core::{Bounds, Points, prelude::*};
use rust_i18n::t;

use super::draw;
use super::parts::{field_row, panel, readout, small_button, tab_bar, value_slider};
use crate::services::microphone;
use crate::showcase::audio::dsp::meter::SILENCE_DB;
use crate::showcase::audio::live::{BANDS, HISTORY, Live, SourceKind};
use crate::showcase::audio::mic;
use crate::store::locale;
use crate::ui;

const TICK: Duration = Duration::from_millis(50);
const SOURCES: &[&str] = &[
    "audio.live.voice",
    "audio.live.tone",
    "audio.live.microphone",
];
const VIEWS: &[&str] = &["audio.live.bars", "audio.live.line"];

#[derive(Clone, PartialEq)]
enum MicStatus {
    Off,
    Asking,
    Recording,
    Unavailable(String),
}

impl MicStatus {
    fn text(&self) -> String {
        locale::app_locale();
        match self {
            MicStatus::Off => String::new(),
            MicStatus::Asking => t!("audio.live.asking").to_string(),
            MicStatus::Recording => t!("audio.live.recording").to_string(),
            MicStatus::Unavailable(why) => t!("audio.live.unavailable", why = why).to_string(),
        }
    }
}

fn marks() -> Vec<(usize, &'static str)> {
    [(100.0, "100 Hz"), (1_000.0, "1 kHz"), (5_000.0, "5 kHz")]
        .into_iter()
        .filter_map(|(hz, label)| {
            (0..BANDS)
                .min_by(|&a, &b| {
                    (Live::band_hz(a) - hz)
                        .abs()
                        .total_cmp(&(Live::band_hz(b) - hz).abs())
                })
                .map(|band| (band, label))
        })
        .collect()
}

fn db(value: f32) -> String {
    if value <= SILENCE_DB {
        String::from("−∞")
    } else {
        format!("{value:.1}")
    }
}

#[derive(Clone, Copy)]
struct State {
    live: Stored<Live>,
    frame: Signal<u64>,
}

impl State {
    fn read<R>(&self, f: impl FnOnce(&Live) -> R) -> R {
        self.frame.get();
        self.live.with(|l| f(l))
    }

    fn change(&self, f: impl FnOnce(&mut Live)) {
        self.live.with(f);
        self.frame.update(|n| *n += 1);
    }
}

fn start_mic(s: State, status: Signal<MicStatus>, owner: Owner, mine: Mine) {
    let buffer = mic::Buffer::default();
    s.change(|l| l.set_input(Box::new(mic::MicSource::new(buffer.clone()))));
    status.set(MicStatus::Asking);
    let ticket = mine.ticket.get() + 1;
    mine.ticket.set(ticket);
    Owner::detached().run(|| {
        spawn(async move {
            let recorder = microphone::recorder();
            let config = mic::config();
            let started = recorder.start(&config, mic::sink(buffer)).await;
            if mine.ticket.get() != ticket {
                if started.is_ok() {
                    let _ = recorder.cancel().await;
                }
                return;
            }
            mine.recording.set(started.is_ok());
            if owner.is_live() {
                status.set(match started {
                    Ok(()) => MicStatus::Recording,
                    Err(error) => MicStatus::Unavailable(error.kind().message().to_string()),
                });
            }
        })
    });
}

#[derive(Default)]
struct Claim {
    ticket: std::cell::Cell<u64>,
    recording: std::cell::Cell<bool>,
}

type Mine = std::rc::Rc<Claim>;

fn stop_mic(status: Signal<MicStatus>, mine: &Mine) {
    cancel_recording(mine);
    status.set(MicStatus::Off);
}

fn cancel_recording(mine: &Mine) {
    mine.ticket.set(mine.ticket.get() + 1);
    if mine.recording.replace(false) {
        let recorder = microphone::recorder();
        Owner::detached().run(|| {
            spawn(async move {
                let _ = recorder.cancel().await;
            })
        });
    }
}

fn running_now(s: State) -> bool {
    s.live.with(|l| l.running)
}

#[component]
pub fn LiveInput() -> impl IntoElement {
    let s = State {
        live: stored(Live::new(SourceKind::Voice)),
        frame: signal(0_u64),
    };
    set_interval(TICK, move || {
        if s.live.with(|l| l.running) {
            s.change(|l| l.tick(TICK.as_millis() as u64));
        }
    });
    let (source, mode) = (signal(0_usize), signal(0_usize));
    let mic_status = signal(MicStatus::Off);
    let owner = Owner::current();
    let on_unmount = Mine::default();
    let mine = stored(on_unmount.clone());
    cleanup(move || cancel_recording(&on_unmount));
    let (meter_w, roll_w, spec_w) = (signal(0.0_f32), signal(0.0_f32), signal(0.0_f32));
    let marks = marks();
    let running = move || s.read(|l| l.running);
    let clipped = move || s.read(|l| l.meter.clipped);
    panel(
        "audio.live.title",
        "audio.live.subtitle",
        view()
            .flex_col()
            .gap_3()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .justify_between()
                    .gap_2()
                    .child(tab_bar(
                        move || source.get(),
                        SOURCES,
                        move |at: usize| {
                            source.set(at);
                            match at {
                                0 | 1 => {
                                    mine.with(|m| stop_mic(mic_status, m));
                                    let kind = if at == 0 {
                                        SourceKind::Voice
                                    } else {
                                        SourceKind::Tone
                                    };
                                    s.change(|l| l.set_source(kind));
                                }
                                _ => {
                                    let mine = mine.with(|m| m.clone());
                                    stop_mic(mic_status, &mine);
                                    start_mic(s, mic_status, owner, mine);
                                }
                            }
                        },
                    ))
                    .child(ui::button::button_with(
                        move || {
                            locale::text(if running() {
                                "audio.live.stop"
                            } else {
                                "audio.live.start"
                            })()
                        },
                        ui::button::ButtonVariant::Secondary,
                        ui::button::ButtonSize::Small,
                        false,
                        None,
                        move || {
                            let on = !running_now(s);
                            s.change(|l| l.running = on);
                            if source.get_untracked() == 2 {
                                let mine = mine.with(|m| m.clone());
                                stop_mic(mic_status, &mine);
                                if on {
                                    start_mic(s, mic_status, owner, mine);
                                }
                            }
                        },
                    )),
            )
            .child(when(
                move || mic_status.get() != MicStatus::Off,
                move || readout("audio-mic-status", move || mic_status.get().text()),
            ))
            .child(
                canvas(move || s.read(|l| draw::meter(l, meter_w.get(), 14.0)))
                    .h(px(14.0))
                    .rounded_full()
                    .overflow_hidden()
                    .test_id("audio-meter")
                    .label("Input level")
                    .on_layout(move |f: &Bounds<Points>| meter_w.set(f.size.width.0)),
            )
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_2()
                    .child(readout("audio-levels", move || {
                        locale::app_locale();
                        s.read(|l| {
                            t!(
                                "audio.live.levels",
                                rms = db(l.meter.rms_db),
                                peak = db(l.meter.peak_db),
                                hold = db(l.meter.held_db)
                            )
                            .to_string()
                        })
                    }))
                    .child(view().flex_1())
                    .child(dynamic(move || {
                        let (label, tone) = if clipped() {
                            ("audio.live.clipped", ui::layout::BadgeTone::Danger)
                        } else {
                            ("audio.live.no_clipping", ui::layout::BadgeTone::Neutral)
                        };
                        view()
                            .test_id("audio-clip")
                            .child(ui::layout::badge(locale::text(label), tone))
                    }))
                    .child(small_button(
                        locale::text("audio.live.reset"),
                        "Reset clip",
                        move || !clipped(),
                        move || s.change(|l| l.meter.reset_clip()),
                    )),
            )
            .child(field_row(
                "audio.live.gain",
                view()
                    .flex_1()
                    .flex_row()
                    .items_center()
                    .gap_2()
                    .child(value_slider(
                        "Input gain",
                        (-24.0, 24.0),
                        1.0,
                        move || s.read(|l| l.gain_db as f64),
                        || 24.0,
                        move |v| s.change(|l| l.gain_db = v as f32),
                    ))
                    .child(view().w(px(52.0)).child(readout("audio-gain", move || {
                        s.read(|l| format!("{:+} dB", l.gain_db))
                    }))),
            ))
            .child(
                canvas(move || s.read(|l| draw::rolling(&l.columns, HISTORY, roll_w.get(), 80.0)))
                    .h(px(80.0))
                    .test_id("audio-rolling")
                    .label("Input waveform, last three seconds")
                    .rounded(px(6.0))
                    .bg(move || theme().muted)
                    .on_layout(move |f: &Bounds<Points>| roll_w.set(f.size.width.0)),
            )
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .justify_between()
                    .gap_2()
                    .child(ui::text::label(locale::text("audio.live.spectrum")))
                    .child(tab_bar(move || mode.get(), VIEWS, move |at| mode.set(at))),
            )
            .child(
                canvas(move || {
                    let line = mode.get() == 1;
                    s.read(|l| draw::spectrum(&l.bands, line, &marks, spec_w.get(), 140.0))
                })
                .h(px(140.0))
                .test_id("audio-spectrum")
                .label("Spectrum")
                .on_layout(move |f: &Bounds<Points>| spec_w.set(f.size.width.0)),
            )
            .child(readout("audio-spectrum-peak", move || {
                locale::app_locale();
                s.read(|l| {
                    let top = (0..BANDS)
                        .max_by(|&a, &b| l.bands[a].total_cmp(&l.bands[b]))
                        .unwrap_or(0);
                    if l.bands[top] <= 0.0 {
                        t!("audio.live.quiet").to_string()
                    } else {
                        let hz = format!("{:.0}", Live::band_hz(top));
                        t!("audio.live.loudest", hz = hz).to_string()
                    }
                })
            })),
    )
}
