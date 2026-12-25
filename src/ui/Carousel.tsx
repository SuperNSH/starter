import { Carousel, CarouselContent, CarouselItem, CarouselPagination, CarouselPaginationItem } from "nsh/base";
import { split, token, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { GlassIconButton } from "./GlassButton";
import { ARROW_DOWN, ARROW_UP, CHEVRON_LEFT, CHEVRON_RIGHT } from "./Icons";
import { focusRing } from "./State";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

export interface CarouselOfProps {
  name: string;
  pages: JSX.Element[];
  page: Signal<number>;
  vertical?: boolean;
  looping?: boolean;
  testID?: string;
  class?: string;
}

const CAROUSEL_OWN = ["name", "pages", "page", "vertical", "looping", "testID"] as const;

function target(): number {
  return design.sized(design.height.row);
}

export function CarouselOf(props: CarouselOfProps): JSX.Element {
  const [own, rest] = split(props, CAROUSEL_OWN);
  const at = (index: number) => own.page() === index;
  const count = () => own.pages.length;
  const step = (by: number) => own.page.set((own.page() + by + count()) % count());
  return (
    <Carousel
      {...rest}
      accessibilityLabel={own.name}
      axis={own.vertical ? "vertical" : "horizontal"}
      looping={own.looping}
      index={own.page()}
      onChange={(e) => own.page.set(e.index)}
      testID={own.testID}
      class={classes("flex-col gap-2", rest.class)}
    >
      <CarouselContent class="flex-1 overflow-hidden rounded-(--radius-card)">
        <Each of={own.pages} key="index">
          {(page) => (
            <CarouselItem class={classes(own.vertical ? "h-full" : null, "w-full items-center justify-center rounded-(--radius-card) border border-border bg-card")}>
              {page()}
            </CarouselItem>
          )}
        </Each>
      </CarouselContent>
      <View class="flex-row items-center justify-between">
        <GlassIconButton
          svg={own.vertical ? ARROW_UP : CHEVRON_LEFT}
          name={t("ui.carousel.previous")}
          disabled={!own.looping && own.page() <= 0}
          onPress={() => step(-1)}
        />
        <CarouselPagination accessibilityLabel={t("ui.carousel.slides")} class="flex-row items-center gap-2" indicatorStyle={{ top: 0, bottom: 0, borderRadius: design.radius.pill }}>
          <Each of={own.pages} key="index">
            {(_, index) => (
              <CarouselPaginationItem
                index={index()}
                accessibilityLabel={t("ui.carousel.go_to", { n: index() + 1 })}
                class="items-center justify-center rounded-full"
                style={{ minWidth: design.height.mini, minHeight: target() }}
                selectedStyle={{ opacity: 1 }}
                focusVisibleStyle={focusRing()}
              >
                <View class="rounded-full transition-colors" style={{ width: design.height.dot, height: design.height.dot, backgroundColor: at(index()) ? token("primary") : withAlpha(token("foreground"), design.alpha.medium) }} />
              </CarouselPaginationItem>
            )}
          </Each>
        </CarouselPagination>
        <GlassIconButton
          svg={own.vertical ? ARROW_DOWN : CHEVRON_RIGHT}
          name={t("ui.carousel.next")}
          disabled={!own.looping && own.page() >= count() - 1}
          onPress={() => step(1)}
        />
      </View>
    </Carousel>
  );
}
