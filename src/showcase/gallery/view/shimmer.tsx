import { effect, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Section, Stage } from "../../../ui/Layout";
import { Body, Caption } from "../../../ui/Text";
import { withAlpha } from "../../../ui/Tokens";
import * as design from "../../../ui/Design";

const SWEEP = { width: 240, band: 48 };

export function band(progress: number, width: number, bandWidth: number): number {
  const start = -bandWidth + progress * (width + bandWidth);
  return start;
}

export function ShimmerSection(): JSX.Element {
  const progress = signal(0);
  const sweeping = signal(false);
  effect(() => {
    if (!sweeping()) return;
    const id = setInterval(() => {
      progress.update((p) => (p >= 1 ? 0 : Math.min(1, p + 0.05)));
    }, 50);
    return () => clearInterval(id);
  });
  const once = () => {
    progress.set(0);
    sweeping.set(true);
    setTimeout(() => {
      sweeping.set(false);
      progress.set(0);
    }, 1000);
  };
  return (
    <Section title={t("gallery.shimmer.title")}>
      <View class="flex-col gap-3">
        <Stage class="self-start px-3 py-2" style={{ width: SWEEP.width }} testID="shimmer-text">
          <Body>{t("gallery.shimmer.loading")}</Body>
          <View class="absolute top-0 bottom-0" style={{ width: SWEEP.band, left: band(progress(), SWEEP.width, SWEEP.band), backgroundColor: withAlpha(token("foreground"), design.alpha.soft) }} />
        </Stage>
        <View class="flex-row gap-2">
          <Button variant="outline" size="small" name="Sweep once" onPress={once}>
            {t("gallery.shimmer.sweep")}
          </Button>
          <Button variant="ghost" size="small" name="Keep sweeping" onPress={() => sweeping.update((on) => !on)}>
            {t(sweeping() ? "gallery.shimmer.stop" : "gallery.shimmer.keep")}
          </Button>
        </View>
        <Caption>{t("gallery.shimmer.note")}</Caption>
      </View>
    </Section>
  );
}
