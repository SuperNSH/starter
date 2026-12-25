import { Canvas, View, cleanup, effect, signal } from "nsh";
import type { JSX } from "nsh";
import { Dsp, Live } from "starter-media";
import { t } from "nsh/i18n";
import { appLocale, text } from "../../store/locale";
import { Button } from "../../ui/Button";
import * as design from "../../ui/Design";
import { Badge, Stage } from "../../ui/Layout";
import { SegmentedLabels } from "../../ui/Segmented";
import { Label } from "../../ui/Text";
import { colors, paintMeter, paintRolling, paintSpectrum, type Mark } from "./draw";
import { FieldRow, Panel, Readout, SmallButton, ValueSlider } from "./parts";
import { Mic, type MicStatus } from "./mic";

const TICK_MS = 50;
const BANDS = 32;
const HISTORY = 1200;
const LOW_HZ = 60;
const HIGH_HZ = 7900;
const SOURCE_KEYS = ["audio.live.voice", "audio.live.tone", "audio.live.microphone"] as const;
const VIEW_KEYS = ["audio.live.bars", "audio.live.line"] as const;
const MARKS: ReadonlyArray<readonly [number, string]> = [
  [100, "100 Hz"],
  [1000, "1 kHz"],
  [5000, "5 kHz"],
];

function bandHz(band: number): number {
  return Dsp.bandHz(band, BANDS, LOW_HZ, HIGH_HZ);
}

function marks(): Mark[] {
  return MARKS.map(([hz, label]) => {
    let best = 0;
    for (let band = 1; band < BANDS; band++) {
      if (Math.abs(bandHz(band) - hz) < Math.abs(bandHz(best) - hz)) best = band;
    }
    return { band: best, label };
  });
}

function db(value: number): string {
  return value <= Dsp.SILENCE_DB ? "−∞" : value.toFixed(1);
}

function loudest(bands: readonly number[]): number {
  let top = 0;
  for (let band = 1; band < bands.length; band++) {
    if (bands[band] > bands[top]) top = band;
  }
  return top;
}

export function LiveInput(): JSX.Element {
  const live = new Live("voice");
  const frame = signal(0);
  const source = signal(0);
  const mode = signal(0);
  const micStatus = signal<MicStatus>({ kind: "off" });
  const read = <R,>(f: (l: Live) => R): R => {
    frame();
    return f(live);
  };
  const change = (f: (l: Live) => void): void => {
    f(live);
    frame.update((n) => n + 1);
  };
  let alive = true;
  const mic = new Mic(live, (status) => {
    if (alive) micStatus.set(status);
  });
  cleanup(() => {
    alive = false;
    mic.cancel();
  });
  effect(() => {
    const id = setInterval(() => {
      if (!live.running) return;
      live.tick(TICK_MS);
      frame.update((n) => n + 1);
    }, TICK_MS);
    return () => clearInterval(id);
  });

  const selectSource = (at: number): void => {
    source.set(at);
    mic.cancel();
    if (at === 2) {
      change((l) => l.setSource("mic"));
      mic.start();
      return;
    }
    micStatus.set({ kind: "off" });
    change((l) => l.setSource(at === 0 ? "voice" : "tone"));
  };
  const toggleRun = (): void => {
    const on = !read((l) => l.running);
    change((l) => {
      l.running = on;
    });
    if (source() !== 2) return;
    mic.cancel();
    micStatus.set({ kind: "off" });
    if (on) mic.start();
  };
  const micText = (): string => {
    appLocale();
    const status = micStatus();
    if (status.kind === "asking") return t("audio.live.asking");
    if (status.kind === "recording") return t("audio.live.recording");
    if (status.kind === "unavailable") return t("audio.live.unavailable", { why: status.why });
    return "";
  };
  const rmsText = (): string => {
    appLocale();
    return t("audio.live.rms", { db: db(read((l) => l.rmsDb)) });
  };
  const levelText = (): string => {
    appLocale();
    return t("audio.live.peak", { db: db(read((l) => l.peakDb)) });
  };
  const heldText = (): string => {
    appLocale();
    return t("audio.live.hold", { db: db(read((l) => l.heldDb)) });
  };
  const gainText = (): string => {
    const gain = read((l) => l.gainDb);
    return (gain >= 0 ? "+" : "") + String(gain) + " dB";
  };
  const peakText = (): string => {
    appLocale();
    const bands = read((l) => l.bands);
    const top = loudest(bands);
    if (bands[top] <= 0) return t("audio.live.quiet");
    return t("audio.live.loudest", { hz: String(Math.round(bandHz(top))) });
  };
  const runOn = text("audio.live.stop");
  const runOff = text("audio.live.start");
  const clipOn = text("audio.live.clipped");
  const clipOff = text("audio.live.no_clipping");
  const spectrumLabel = text("audio.live.spectrum");
  const spectrumMarks = marks();

  return (
    <Panel titleKey="audio.live.title">
      <View class="flex-col gap-3">
        <View class="flex-row flex-wrap items-center justify-between gap-2">
          <SegmentedLabels selected={source} labels={SOURCE_KEYS.map((key) => t(key))} onSelect={selectSource} />
          <Button variant="secondary" size="small" onPress={toggleRun}>
            {read((l) => l.running) ? runOn() : runOff()}
          </Button>
        </View>
        {micStatus().kind !== "off" ? <Readout testID="audio-mic-status" content={micText} /> : null}
        <Stage>
          <Canvas
            testID="audio-meter"
            accessibilityLabel="Input level"
            style={{ height: 14 }}
            draw={(cx, size) =>
              paintMeter(
                cx,
                size.width,
                size.height,
                { rmsDb: read((l) => l.rmsDb), peakDb: read((l) => l.peakDb), heldDb: read((l) => l.heldDb) },
                colors(),
              )
            }
          />
        </Stage>
        <View class="flex-row flex-wrap items-center gap-2">
          <View style={{ width: design.showcase.meterColumn }}>
            <Readout testID="audio-rms" content={rmsText} />
          </View>
          <View style={{ width: design.showcase.meterColumn }}>
            <Readout testID="audio-peak" content={levelText} />
          </View>
          <View style={{ width: design.showcase.meterUnitColumn }}>
            <Readout testID="audio-held" content={heldText} />
          </View>
          <View class="ml-auto flex-row items-center gap-2">
            <View testID="audio-clip" style={{ width: design.showcase.clipColumn }}>
              <Badge tone={read((l) => l.clipped) ? "danger" : "neutral"}>{read((l) => l.clipped) ? clipOn() : clipOff()}</Badge>
            </View>
            <SmallButton
              label={text("audio.live.reset")}
              name="Reset clip"
              disabled={() => !read((l) => l.clipped)}
              onPress={() => change((l) => l.resetClip())}
            />
          </View>
        </View>
        <FieldRow label={text("audio.live.gain")}>
          <ValueSlider
            name="Input gain"
            min={-24}
            value={() => read((l) => l.gainDb)}
            max={() => 24}
            onChange={(gain) =>
              change((l) => {
                l.gainDb = gain;
              })
            }
          />
          <View class="w-16">
            <Readout testID="audio-gain" content={gainText} />
          </View>
        </FieldRow>
        <Stage>
          <Canvas
            testID="audio-rolling"
            accessibilityLabel="Input waveform, last three seconds"
            style={{ height: 80 }}
            draw={(cx, size) => paintRolling(cx, read((l) => l.columns), HISTORY, size.width, size.height, colors())}
          />
        </Stage>
        <View class="flex-row items-center justify-between gap-2">
          <Label>{spectrumLabel()}</Label>
          <SegmentedLabels selected={mode} labels={VIEW_KEYS.map((key) => t(key))} onSelect={mode.set} />
        </View>
        <Stage>
          <Canvas
            testID="audio-spectrum"
            accessibilityLabel="Spectrum"
            style={{ height: 140 }}
            draw={(cx, size) => paintSpectrum(cx, read((l) => l.bands), mode() === 1, spectrumMarks, size.width, size.height, colors())}
          />
        </Stage>
        <Readout testID="audio-spectrum-peak" content={peakText} />
      </View>
    </Panel>
  );
}
