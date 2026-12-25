import { effect, Image, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { ProgressControl } from "../../../ui/Controls";
import { Section } from "../../../ui/Layout";
import { Label, Muted } from "../../../ui/Text";
import { svgUri } from "../../../ui/Icons";
import { Spinner } from "./loading";
import * as design from "../../../ui/Design";

const RING_TRACK = svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><circle cx="48" cy="48" r="44" fill="none" stroke="currentColor" stroke-width="8"/></svg>');

export function ringArc(share: number): string {
  const angle = Math.min(share, 0.9999) * 2 * Math.PI;
  const x = 48 + 44 * Math.sin(angle);
  const y = 48 - 44 * Math.cos(angle);
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><path d="M48 4A44 44 0 ${share > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/></svg>`);
}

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
          <View class="size-24 items-center justify-center">
            <Image src={RING_TRACK} class="absolute" style={{ width: 96, height: 96, tintColor: token("border") }} />
            <If when={arcShare(value(), 100) > 0}>
              <Image src={ringArc(arcShare(value(), 100))} class="absolute" style={{ width: 96, height: 96, tintColor: token("primary") }} />
            </If>
            <Label>{`${Math.round(value())}%`}</Label>
          </View>
          <View class="flex-1 gap-2">
            <ProgressControl value={value()} />
            <Muted>{t("gallery.rings.status", { value: Math.round(value()) })}</Muted>
          </View>
        </View>
        <View class="flex-row gap-2">
          <Button variant="primary" size="small" disabled={installing()} name="Install update" onPress={() => { value.set(0); installing.set(true); }}>
            {installing() ? t("gallery.rings.installing", { pct: Math.round(value()) }) : t("gallery.rings.install")}
          </Button>
          <Button variant="ghost" size="small" disabled={value() === 0 && !installing()} name="Reset the ring" onPress={() => { installing.set(false); value.set(0); }}>
            {t("gallery.rings.reset")}
          </Button>
        </View>
        <View class="flex-row items-center gap-4">
          <Spinner size={design.icon.medium} />
          <Spinner size={design.height.mini} />
          <Muted>{t("gallery.rings.spinners")}</Muted>
        </View>
      </View>
    </Section>
  );
}
