import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { CarouselOf } from "../../ui/Carousel";
import { Card } from "../../ui/Layout";
import { Body, Muted, SectionTitle } from "../../ui/Text";

const COVERS = ["Atlas", "Beacon", "Compass", "Dune", "Ember"];

export function CarouselView(): JSX.Element {
  const page = signal(0);
  return (
    <View class="flex-1 gap-3">
      <SectionTitle>{t("lists.carousel.title")}</SectionTitle>
      <Muted>{t("lists.carousel.note")}</Muted>
      <CarouselOf
        name={t("lists.carousel.title")}
        page={page}
        testID="carousel"
        pages={COVERS.map((cover) => (
          <Card class="h-40 items-center justify-center p-4">
            <Body>{cover}</Body>
          </Card>
        ))}
      />
      {() => <Muted testID="carousel-caption">{t("lists.carousel.caption", { n: page() + 1, total: COVERS.length })}</Muted>}
    </View>
  );
}
