import { Canvas, Picker, View, cleanup, computed, effect, signal, untracked } from "nsh";
import type { JSX } from "nsh";
import { appLocale, text } from "../../store/locale";
import { Button, ChoiceButton } from "../../ui/Button";
import { GlassIconButton } from "../../ui/GlassButton";
import { Stage } from "../../ui/Layout";
import { MINUS, PLUS } from "../../ui/Icons";
import { t } from "nsh/i18n";
import { type About, MAX_FILE, SECONDS, aboutText, bundledClip, openPicked } from "./source";
import { ClipSpeaker, type Track, wantOf } from "./speaker";
import { colors, paintOverview, paintWaveform } from "./draw";
import { FieldRow, Panel, Readout, SmallButton, ValueSlider } from "./parts";
import {
  MAX_ZOOM,
  advance,
  clearSelection,
  fit,
  follow,
  formatSeconds,
  newTransport,
  scroll,
  seek,
  select,
  setLooping,
  stop,
  timeAt,
  toggle,
  visible,
  zoomBy,
  zoomToSelection,
  ended,
  type Transport,
} from "./transport";
import type { Clip } from "starter-media";

const WAVE_H = 160;
const OVERVIEW_H = 40;
const TAP_SLOP = 4;
const TICK_MS = 50;

interface ClipView {
  readonly clip: Clip;
  readonly track: Track;
  readonly about: About;
}

export function ClipPlayer(): JSX.Element {
  const view = signal<ClipView>({ clip: bundledClip(), track: { kind: "bundled" }, about: { kind: "bundled" } });
  const transport = signal<Transport>(newTransport(SECONDS));
  const playing = computed(() => transport().playing);
  const cue = computed(() => transport().cue);
  const hasSelection = computed(() => transport().selection !== null);
  const fitted = computed(() => transport().zoom <= 1);
  const atRest = computed(() => !transport().playing && stop(transport()).position === transport().position);
  let openedCount = 0;
  let alive = true;
  let waveWidth = 0;
  let overviewWidth = 0;
  let anchorX = 0;
  let moved = false;

  const speaker = new ClipSpeaker({
    follow: (at) => transport.update((tr) => follow(tr, at)),
    ended: () => transport.update(ended),
  });
  speaker.prime(view().track);
  cleanup(() => {
    alive = false;
    speaker.dispose();
  });
  effect(() => {
    speaker.use(view().track);
    playing();
    cue();
    speaker.apply(untracked(() => wantOf(transport())));
  });
  effect(() => {
    if (!playing()) return;
    const id = setInterval(() => transport.update((tr) => advance(tr, TICK_MS / 1000)), TICK_MS);
    return () => clearInterval(id);
  });

  const open = async (): Promise<void> => {
    const picked = await Picker.pickFiles({
      multiple: false,
      limit: 1,
      filters: [{ name: "Audio", extensions: ["wav", "flac", "mp3", "ogg"] }],
      maxSize: MAX_FILE,
    });
    if (picked.length === 0 || !alive) return;
    openedCount += 1;
    const id = openedCount;
    const result = await openPicked(picked[0]);
    if (!alive) return;
    if (result.kind === "ok") {
      view.set({ clip: result.clip, track: { kind: "opened", id, clip: result.clip }, about: result.about });
      transport.set(newTransport(result.clip.seconds));
    } else {
      view.update((v) => ({ ...v, about: result.about }));
    }
  };

  const anchor = (tr: Transport): number => {
    const end = tr.viewStart + visible(tr);
    if (tr.position >= tr.viewStart && tr.position <= end) return tr.position;
    return tr.viewStart + visible(tr) / 2;
  };
  const playLabel = text("audio.clip.play");
  const pauseLabel = text("audio.clip.pause");
  const loopLabel = text("audio.clip.loop");
  const selectionText = (): string => {
    appLocale();
    const tr = transport();
    if (tr.selection === null) return t("audio.clip.no_selection");
    const [a, b] = tr.selection;
    const params = { from: formatSeconds(a), to: formatSeconds(b), length: formatSeconds(b - a) };
    return tr.looping ? t("audio.clip.looping", params) : t("audio.clip.selected", params);
  };
  const positionText = (): string => {
    appLocale();
    const tr = transport();
    return t("audio.clip.position", { at: formatSeconds(tr.position), of: formatSeconds(tr.duration) });
  };
  const zoomText = (): string => {
    appLocale();
    const tr = transport();
    return t("audio.clip.zoom", {
      zoom: String(tr.zoom),
      shown: formatSeconds(visible(tr)),
      from: formatSeconds(tr.viewStart),
    });
  };
  const scrubTo = (x: number): void => {
    const fraction = Math.min(Math.max(x / Math.max(overviewWidth, 1), 0), 1);
    transport.update((tr) => seek(tr, fraction * tr.duration));
  };

  return (
    <Panel titleKey="audio.clip.title">
      <View class="flex-col gap-3">
        <View class="flex-row flex-wrap items-center gap-2">
          <SmallButton label={text("audio.clip.open")} name="Open audio file" onPress={() => void open()} />
          <Readout testID="audio-file" content={() => aboutText(view().about)} />
        </View>
        <Stage>
          <Canvas
            testID="audio-waveform"
            accessibilityLabel="Waveform: drag to select, tap to move the playhead"
            style={{ height: WAVE_H }}
            draw={(cx, size) => paintWaveform(cx, size.width, size.height, view().clip, transport(), colors())}
            onLayout={(event) => {
              waveWidth = event.bounds.size.width;
            }}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(event) => {
              anchorX = event.locationX;
              moved = false;
              return true;
            }}
            onResponderTerminationRequest={() => false}
            onResponderMove={(event) => {
              if (!moved && Math.abs(event.locationX - anchorX) <= TAP_SLOP) return;
              moved = true;
              transport.update((tr) => select(tr, timeAt(tr, anchorX, waveWidth), timeAt(tr, event.locationX, waveWidth)));
            }}
            onResponderRelease={() => {
              if (moved) return;
              transport.update((tr) => seek(tr, timeAt(tr, anchorX, waveWidth)));
            }}
          />
        </Stage>
        <Stage>
          <Canvas
            testID="audio-overview"
            accessibilityLabel="Clip overview: drag to scrub"
            style={{ height: OVERVIEW_H }}
            draw={(cx, size) => paintOverview(cx, size.width, size.height, view().clip, transport(), colors())}
            onLayout={(event) => {
              overviewWidth = event.bounds.size.width;
            }}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(event) => {
              scrubTo(event.locationX);
              return true;
            }}
            onResponderTerminationRequest={() => false}
            onResponderMove={(event) => scrubTo(event.locationX)}
          />
        </Stage>
        <View class="flex-row flex-wrap items-center gap-2">
          <Button variant="primary" size="small" onPress={() => transport.update(toggle)}>
            {playing() ? pauseLabel() : playLabel()}
          </Button>
          <SmallButton label={text("audio.clip.stop")} name="Stop" disabled={atRest} onPress={() => transport.update(stop)} />
          <ChoiceButton
            name="Loop selection"
            selected={transport().looping}
            disabled={!hasSelection()}
            onPress={() => transport.update((tr) => setLooping(tr, !tr.looping))}
          >
            {loopLabel()}
          </ChoiceButton>
          <SmallButton
            label={text("audio.clip.clear_selection")}
            name="Clear selection"
            disabled={() => !hasSelection()}
            onPress={() => transport.update(clearSelection)}
          />
        </View>
        <View class="flex-row flex-wrap items-center gap-2">
          <GlassIconButton size="small" material="regular" svg={MINUS} name="Zoom out" disabled={fitted()} onPress={() => transport.update((tr) => zoomBy(tr, 0.5, anchor(tr)))} />
          <GlassIconButton size="small" material="regular" svg={PLUS} name="Zoom in" disabled={transport().zoom >= MAX_ZOOM} onPress={() => transport.update((tr) => zoomBy(tr, 2, anchor(tr)))} />
          <SmallButton label={text("audio.clip.fit")} name="Zoom to fit" disabled={fitted} onPress={() => transport.update(fit)} />
          <SmallButton
            label={text("audio.clip.zoom_selection")}
            name="Zoom to selection"
            disabled={() => !hasSelection()}
            onPress={() => transport.update(zoomToSelection)}
          />
        </View>
        <FieldRow label={text("audio.clip.scroll")}>
          <ValueSlider
            name="Scroll"
            min={0}
            scale={100}
            value={() => transport().viewStart}
            max={() => Math.max(transport().duration - visible(transport()), 0)}
            disabled={fitted}
            onChange={(start) => transport.update((tr) => scroll(tr, start))}
          />
        </FieldRow>
        <View class="flex-row flex-wrap gap-x-6 gap-y-2">
          <Readout testID="audio-position" content={positionText} />
          <Readout testID="audio-selection" content={selectionText} />
          <Readout testID="audio-zoom" content={zoomText} />
        </View>
      </View>
    </Panel>
  );
}
