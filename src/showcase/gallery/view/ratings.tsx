import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Slider } from "nsh/base";
import { Button, ChoiceButton } from "../../../ui/Button";
import { SliderControl } from "../../../ui/Controls";
import { Section } from "../../../ui/Layout";
import { Label, Muted } from "../../../ui/Text";

export function ratingsStatus(value: number, locked: boolean): string {
  if (locked) return t("gallery.ratings.locked", { value });
  return value === 0 ? t("gallery.ratings.none") : t("gallery.ratings.rated", { n: value });
}

export function single(value: number | [number, number]): number {
  return typeof value === "number" ? value : value[0];
}

export function RatingsSection(): JSX.Element {
  const stars = signal(3);
  const locked = signal(false);
  const low = signal(20);
  const high = signal(80);
  const level = signal(40);
  const speed = signal(100);
  const pick = (n: number) => () => {
    if (!locked()) stars.set(n);
  };
  return (
    <Section title={t("gallery.ratings.title")}>
      <View class="flex-col gap-4">
        <View class="flex-row gap-1" testID="rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <ChoiceButton name={`${n} stars`} selected={stars() >= n} onPress={pick(n)}>
              {n <= stars() ? "★" : "☆"}
            </ChoiceButton>
          ))}
        </View>
        <View class="flex-row gap-2">
          <Button variant="ghost" size="small" name="Clear rating" onPress={() => stars.set(0)}>
            {t("gallery.ratings.clear")}
          </Button>
          <Button variant="outline" size="small" name="Lock rating" onPress={() => locked.update((on) => !on)}>
            {t(locked() ? "gallery.ratings.unlock" : "gallery.ratings.lock")}
          </Button>
        </View>
        <Muted>{ratingsStatus(stars(), locked())}</Muted>
        <Label>{t("gallery.ratings.range")}</Label>
        <SliderControl name="Price low" value={low} min={0} max={100} />
        <SliderControl name="Price high" value={high} min={0} max={100} />
        <Muted>{t("gallery.ratings.price", { low: low(), high: high() })}</Muted>
        <Label>{t("gallery.ratings.level", { n: level() })}</Label>
        <View style={{ height: 160 }} class="items-center">
          <Slider
            axis="vertical"
            value={level()}
            min={0}
            max={100}
            onChange={(event) => level.set(single(event.value))}
          />
        </View>
        <Label>{t("gallery.ratings.speed", { n: speed() })}</Label>
        <Slider
          value={speed()}
          min={1}
          max={1000}
          scale="logarithmic"
          onChange={(event) => speed.set(Math.round(single(event.value)))}
        />
      </View>
    </Section>
  );
}
