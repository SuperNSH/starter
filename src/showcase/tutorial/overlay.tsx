import { View, cleanup, effect, keymap, signal, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { CheckboxRow } from "../../ui/Controls";
import { Button } from "../../ui/Button";
import { Body, Caption, SectionTitle } from "../../ui/Text";
import { pageBottom } from "../../ui/Layout";
import { popupSurface } from "../../ui/Popups";
import { backdrop, withAlpha } from "../../ui/Tokens";
import { STEPS, bands, cutout, isFirst, isLast, placeCard, progressLabel, type Rect } from "./tour";
import { back, close, next, optedOut, progress, setOptedOut, size, spot } from "./state";
import { GlassPanel } from "../../ui/LiquidGlass";
import * as design from "../../ui/Design";

const PAD = 8;
const CARD_W = 340;
const MARGIN = 16;

export function Overlay(): JSX.Element {
  return <If when={progress() !== null}>{() => <Spotlight />}</If>;
}

function Spotlight(): JSX.Element {
  effect(() => {
    const unbind = keymap.bind({
      right: () => next(),
      enter: () => next(),
      left: () => back(),
      escape: () => close(t("tutorial.announce.closed")),
    });
    cleanup(unbind);
  });
  const cardH = signal(180);
  const hole = (): Rect => {
    const { w, h } = size();
    const s = spot();
    return s === null ? { x: w / 2, y: h, w: 0, h: 0 } : cutout(s, PAD, w, h);
  };
  const cardW = () => Math.max(Math.min(CARD_W, size().w - 2 * MARGIN), 200);
  const at = () => {
    const { w, h } = size();
    return placeCard(hole(), cardW(), cardH(), w, h - pageBottom(0), MARGIN);
  };
  return (
    <>
      {[0, 1, 2, 3].map((side) => (
        <Band rect={() => bands(hole(), size().w, size().h)[side]} />
      ))}
      <If when={spot() !== null}>{() => <Ring rect={hole} />}</If>
      <View class="absolute" style={{ left: at().x, top: at().y, width: cardW() }} onLayout={(e) => cardH.set(e.bounds.size.height)}>
        <Callout />
      </View>
    </>
  );
}

function Band(props: { rect: () => Rect }): JSX.Element {
  return (
    <View
      class="absolute"
      style={{ left: props.rect().x, top: props.rect().y, width: props.rect().w, height: props.rect().h, backgroundColor: backdrop() }}
      onPress={() => {}}
    />
  );
}

function Ring(props: { rect: () => Rect }): JSX.Element {
  const r = () => props.rect();
  return (
    <View
      testID="tutorial-ring"
      class="absolute rounded-(--radius-overlay) border-2"
      style={{ left: r().x, top: r().y, width: r().w, height: r().h, borderColor: token("ring") }}
    />
  );
}

function Callout(): JSX.Element {
  const current = () => progress();
  const step = () => STEPS[current()?.at ?? 0];
  return (
    <View testID="tutorial-callout" accessibilityLabel="Tour" class="gap-3 rounded-(--radius-overlay) border border-border p-4 shadow-overlay" style={popupSurface()}>
      <GlassPanel surface="popover" radius={design.radius.overlay} />
      <View class="flex-row items-center justify-between">
        <Caption accessibilityLiveRegion="polite">
          {current() === null ? "" : progressLabel(current()!)}
        </Caption>
        <Dots />
      </View>
      <SectionTitle>{t(step().title)}</SectionTitle>
      <Body>{t(step().body)}</Body>
      <CheckboxRow label={t("tutorial.dont_show")} checked={optedOut} onChange={setOptedOut} />
      <View class="flex-row items-center gap-2">
        <Button variant="ghost" size="small" name="Skip the tour" onPress={() => close(t("tutorial.announce.skipped"))}>
          {t("tutorial.skip")}
        </Button>
        <View class="flex-1" />
        <Button variant="outline" size="small" disabled={current() === null || isFirst(current()!)} onPress={back}>
          {t("tutorial.back")}
        </Button>
        <Button variant="primary" size="small" onPress={next}>
          {current() !== null && isLast(current()!) ? t("tutorial.finish") : t("tutorial.next")}
        </Button>
      </View>
    </View>
  );
}

function Dots(): JSX.Element {
  return (
    <View class="flex-row gap-1">
      {STEPS.map((_, at) => (
        <View
          class="rounded-full"
          style={{ width: design.height.dot, height: design.height.dot, backgroundColor: progress()?.at === at ? token("primary") : withAlpha(token("foreground"), design.alpha.medium) }}
        />
      ))}
    </View>
  );
}
