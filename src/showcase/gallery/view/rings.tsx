import { effect, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { ProgressControl } from "../../../ui/Controls";
import { Section } from "../../../ui/Layout";
import { Label, Muted } from "../../../ui/Text";
import { Spinner } from "./loading";

export function arcShare(value: number, total: number): number {
  return total === 0 ? 0 : Math.min(1, Math.max(0, value / total));
}

export function RingsSection(): JSX.Element {
  const value = signal(0);
  const installing = signal(false);
  effect(() => {
    if (!installing()) return;
    const id = setInterval(() => {
      const next = Math.min(value() + 10, 100);
      value.set(next);
      if (next >= 100) installing.set(false);
    }, 250);
    return () => clearInterval(id);
  });
  return (
    <Section title={t("gallery.rings.title")}>
      <View class="flex-col gap-4">
        <View class="flex-row items-center gap-4">
          <View class="size-24 items-center justify-center rounded-full border-8 border-muted">
            <View
              class="absolute size-24 rounded-full border-8 border-primary"
              style={{ borderRightColor: "transparent", borderBottomColor: "transparent", transform: [{ rotate: `${-45 + arcShare(value(), 100) * 360}deg` }] }}
            />
            <Label>{`${Math.round(value())}%`}</Label>
          </View>
          <View class="flex-1 gap-2">
            <ProgressControl value={value()} />
            <Muted>{t("gallery.rings.status", { value: Math.round(value()) })}</Muted>
          </View>
        </View>
        <View class="flex-row gap-2">
          <Button variant="primary" size="small" disabled={installing()} name="Install update" onPress={() => { value.set(0); installing.set(true); }}>
            {t(installing() ? "gallery.rings.installing" : "gallery.rings.install")}
          </Button>
          <Button variant="ghost" size="small" name="Reset the ring" onPress={() => { installing.set(false); value.set(0); }}>
            {t("gallery.rings.reset")}
          </Button>
        </View>
        <View class="flex-row items-center gap-4">
          <Spinner size={16} />
          <Spinner size={24} />
          <Muted>{t("gallery.rings.spinners")}</Muted>
        </View>
        <View class="h-px bg-border" style={{ backgroundColor: token("border") }} />
      </View>
    </Section>
  );
}
