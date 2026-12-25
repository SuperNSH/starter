import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { TabBar } from "../../../ui/Tabs";
import { CarouselOf } from "../../../ui/Carousel";
import { fitColumns } from "../../../ui/Columns";
import { Section } from "../../../ui/Layout";
import { Body, Label, Muted } from "../../../ui/Text";
import * as design from "../../../ui/Design";

const PLACES = ["gallery.tabs.mountains", "gallery.tabs.coast", "gallery.tabs.desert"] as const;
const STYLES = ["underline", "pill", "outline", "segmented"] as const;
type TabStyle = (typeof STYLES)[number];

export function TabStylesSection(): JSX.Element {
  const selected = signal<Record<TabStyle, number>>({ underline: 0, pill: 0, outline: 0, segmented: 0 });
  const pick = (style: TabStyle, at: number) => selected.update((map) => ({ ...map, [style]: at }));
  const labels = [t("gallery.tab_styles.overview"), t("gallery.tab_styles.activity"), t("gallery.tab_styles.settings")];
  const verticalPage = signal(0);
  const loopPage = signal(0);
  const verticalSlides = [0, 1, 2].map((n) => <Body>{t("gallery.tabs.vertical_slide", { n: n + 1 })}</Body>);
  const loopingSlides = PLACES.map((key, n) => <Body>{t("gallery.tabs.looping_slide", { n: n + 1, place: t(key) })}</Body>);
  return (
    <Section title={t("gallery.tab_styles.title")}>
      <View class="flex-col gap-4">
        <View class="w-full" style={{ display: "grid", gridTemplateColumns: fitColumns(280), gap: design.space.lg }}>
        {STYLES.map((style) => (
          <View class="gap-1" testID={`tabs-${style}`}>
            <Label>{t(`gallery.tab_styles.${style}`)}</Label>
            <TabBar variant={style} selected={() => selected()[style]} labels={labels} onSelect={(at: number) => pick(style, at)} />
            <Muted>{t("gallery.tab_styles.selected", { label: labels[selected()[style]] })}</Muted>
          </View>
        ))}
        </View>
        <View class="flex-row flex-wrap gap-4">
        <View class="flex-1 min-w-[240px] gap-1">
          <Label>{t("gallery.tab_styles.carousel_vertical")}</Label>
          <View style={{ height: design.height.editor }}>
            <CarouselOf name="Vertical" vertical pages={verticalSlides} page={verticalPage} testID="carousel-vertical" class="size-full" />
          </View>
        </View>
        <View class="flex-1 min-w-[240px] gap-1">
          <Label>{t("gallery.tab_styles.carousel_looping")}</Label>
          <View style={{ height: design.height.editor }}>
            <CarouselOf name="Looping" looping pages={loopingSlides} page={loopPage} testID="carousel-looping" class="size-full" />
          </View>
        </View>
        </View>
      </View>
    </Section>
  );
}
