import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPagination, CarouselPaginationItem, CarouselPrevious } from "nsh/base";
import { Image, split, token, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { focusRing } from "./Button";
import { CHEVRON_LEFT, CHEVRON_RIGHT, svgUri } from "./Icons";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";

export interface CarouselOfProps {
  name: string;
  pages: JSX.Element[];
  page: Signal<number>;
  testID?: string;
  class?: string;
}

const CAROUSEL_OWN = ["name", "pages", "page", "testID"] as const;
const ARROW_CLASS = "items-center justify-center rounded-full border border-border transition-colors hover:bg-accent active:opacity-70";
const ARROW_STYLE = { minWidth: 40, minHeight: 40 };

export function CarouselOf(props: CarouselOfProps): JSX.Element {
  const [own, rest] = split(props, CAROUSEL_OWN);
  const at = (index: number) => own.page() === index;
  return (
    <Carousel
      {...rest}
      accessibilityLabel={own.name}
      index={own.page()}
      onChange={(e) => own.page.set(e.index)}
      testID={own.testID}
      class={classes("flex-col gap-2", rest.class)}
    >
      <CarouselContent class="flex-1 overflow-hidden rounded-lg">
        <Each of={own.pages} key="index">
          {(page) => (
            <CarouselItem class="w-full items-center justify-center rounded-lg bg-muted">
              {page()}
            </CarouselItem>
          )}
        </Each>
      </CarouselContent>
      <View class="flex-row items-center justify-between">
        <CarouselPrevious
          accessibilityLabel={t("ui.carousel.previous")}
          class={ARROW_CLASS}
          style={ARROW_STYLE}
          focusVisibleStyle={focusRing()}
        >
          <Image src={svgUri(CHEVRON_LEFT)} style={{ width: 14, height: 14, tintColor: token("foreground") }} />
        </CarouselPrevious>
        <CarouselPagination accessibilityLabel={t("ui.carousel.slides")} class="flex-row items-center gap-1.5" indicatorStyle={{ top: 0, bottom: 0, borderRadius: 999 }}>
          <Each of={own.pages} key="index">
            {(_, index) => (
              <CarouselPaginationItem
                index={index()}
                accessibilityLabel={t("ui.carousel.go_to", { n: index() + 1 })}
                class="items-center justify-center rounded-full"
                style={{ minWidth: 24, minHeight: 40 }}
                selectedStyle={{ opacity: 1 }}
              >
                <View class="rounded-full transition-colors" style={{ width: 8, height: 8, backgroundColor: at(index()) ? token("primary") : withAlpha(token("foreground"), 0.2) }} />
              </CarouselPaginationItem>
            )}
          </Each>
        </CarouselPagination>
        <CarouselNext accessibilityLabel={t("ui.carousel.next")} class={classes(ARROW_CLASS)} style={ARROW_STYLE} focusVisibleStyle={focusRing()}>
          <Image src={svgUri(CHEVRON_RIGHT)} style={{ width: 14, height: 14, tintColor: token("foreground") }} />
        </CarouselNext>
      </View>
    </Carousel>
  );
}
