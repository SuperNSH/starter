import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPagination, CarouselPaginationItem, CarouselPrevious } from "nsh/base";
import { Image, split, token, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { focusRing } from "./Button";
import { CHEVRON_LEFT, CHEVRON_RIGHT, svgUri } from "./Icons";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

export interface CarouselOfProps {
  name: string;
  pages: JSX.Element[];
  page: Signal<number>;
  testID?: string;
  class?: string;
}

const CAROUSEL_OWN = ["name", "pages", "page", "testID"] as const;
const ARROW_CLASS = "items-center justify-center rounded-(--radius-control) border border-border transition-colors hover:bg-accent active:opacity-70";

function target(): number {
  return design.sized(design.height.carouselArrow);
}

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
      <CarouselContent class="flex-1 overflow-hidden rounded-(--radius-card)">
        <Each of={own.pages} key="index">
          {(page) => (
            <CarouselItem class="w-full items-center justify-center rounded-(--radius-card) bg-muted">
              {page()}
            </CarouselItem>
          )}
        </Each>
      </CarouselContent>
      <View class="flex-row items-center justify-between">
        <CarouselPrevious
          accessibilityLabel={t("ui.carousel.previous")}
          class={ARROW_CLASS}
          style={{ minWidth: target(), minHeight: target() }}
          focusVisibleStyle={focusRing()}
        >
          <Image src={svgUri(CHEVRON_LEFT)} style={{ width: design.icon.carousel, height: design.icon.carousel, tintColor: token("foreground") }} />
        </CarouselPrevious>
        <CarouselPagination accessibilityLabel={t("ui.carousel.slides")} class="flex-row items-center gap-2" indicatorStyle={{ top: 0, bottom: 0, borderRadius: design.radius.pill }}>
          <Each of={own.pages} key="index">
            {(_, index) => (
              <CarouselPaginationItem
                index={index()}
                accessibilityLabel={t("ui.carousel.go_to", { n: index() + 1 })}
                class="items-center justify-center rounded-full"
                style={{ minWidth: design.height.carouselDotTarget, minHeight: target() }}
                selectedStyle={{ opacity: 1 }}
                focusVisibleStyle={focusRing()}
              >
                <View class="rounded-full transition-colors" style={{ width: design.height.carouselDot, height: design.height.carouselDot, backgroundColor: at(index()) ? token("primary") : withAlpha(token("foreground"), design.alpha.carouselDot) }} />
              </CarouselPaginationItem>
            )}
          </Each>
        </CarouselPagination>
        <CarouselNext accessibilityLabel={t("ui.carousel.next")} class={classes(ARROW_CLASS)} style={{ minWidth: target(), minHeight: target() }} focusVisibleStyle={focusRing()}>
          <Image src={svgUri(CHEVRON_RIGHT)} style={{ width: design.icon.carousel, height: design.icon.carousel, tintColor: token("foreground") }} />
        </CarouselNext>
      </View>
    </Carousel>
  );
}
