import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { CarouselOf } from "../../ui/Carousel";
import { Body, Muted, SectionTitle } from "../../ui/Text";
import * as design from "../../ui/Design";

const COVERS = ["Atlas", "Beacon", "Compass", "Dune", "Ember"];

export function CarouselView(): JSX.Element {
  const page = signal(0);
  return (
    <View class="gap-3">
      <SectionTitle>{t("lists.carousel.title")}</SectionTitle>
      <View class="w-full" style={{ height: design.showcase.plot + design.height.editor, maxWidth: design.layout.textMax }}>
        <CarouselOf
          name={t("lists.carousel.title")}
          page={page}
          testID="carousel"
          class="size-full"
          pages={COVERS.map((cover) => (
            <View class="w-full items-center justify-center p-4">
              <Body>{cover}</Body>
            </View>
          ))}
        />
      </View>
      {() => <Muted testID="carousel-caption">{t("lists.carousel.caption", { n: page() + 1, total: COVERS.length })}</Muted>}
    </View>
  );
}
