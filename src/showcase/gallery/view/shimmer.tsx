import { effect, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Section } from "../../../ui/Layout";
import { Body, Muted } from "../../../ui/Text";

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
        <View class="overflow-hidden rounded-(--radius-control) bg-muted px-3 py-2" testID="shimmer-text">
          <Body>{t("gallery.shimmer.loading")}</Body>
          <View class="absolute top-0 bottom-0 w-12 opacity-40" style={{ left: band(progress(), 240, 48), backgroundColor: token("background") }} />
        </View>
        <View class="flex-row gap-2">
          <Button variant="outline" size="small" name="Sweep once" onPress={once}>
            {t("gallery.shimmer.sweep")}
          </Button>
          <Button variant="ghost" size="small" name="Keep sweeping" onPress={() => sweeping.update((on) => !on)}>
            {t(sweeping() ? "gallery.shimmer.stop" : "gallery.shimmer.keep")}
          </Button>
        </View>
        <Muted>{t("gallery.shimmer.note")}</Muted>
      </View>
    </Section>
  );
}
