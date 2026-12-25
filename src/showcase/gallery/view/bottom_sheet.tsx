import { signal, View } from "nsh";
import type { JSX, Signal } from "nsh";
import type { SheetDetent } from "nsh/types";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Card, Section } from "../../../ui/Layout";
import { SheetOf } from "../../../ui/Sheet";
import { Body } from "../../../ui/Text";
import { sectionTitle } from "./navigator";

const THREE_STOPS: SheetDetent[] = [{ fraction: 0.3 }, "medium", "large"];
const TWO_STOPS: SheetDetent[] = ["medium", "large"];
const STOPS = Array.from({ length: 24 }, (_, at) => at + 1);

function Rows(props: { count: number }): JSX.Element {
  return (
    <View class="flex-col gap-2">
      {STOPS.slice(0, props.count).map((number) => (
        <Card testID={`gallery-sheet-row-${number}`}>
          <Body>{t("gallery.bottom_sheet.row", { number: String(number) })}</Body>
        </Card>
      ))}
    </View>
  );
}

function Done(props: { open: Signal<boolean> }): JSX.Element {
  return (
    <Button testID="gallery-sheet-done" variant="primary" onPress={() => props.open.set(false)}>
      {t("gallery.page.done")}
    </Button>
  );
}

export function BottomSheetSection(): JSX.Element {
  const pull = signal(false);
  const scroll = signal(false);
  const fit = signal(false);
  return (
    <Section title={sectionTitle("Bottom sheet")}>
      <View class="flex-row flex-wrap gap-2">
        <Button testID="gallery-sheet-pull" variant="outline" onPress={() => pull.set(true)}>
          {t("gallery.bottom_sheet.pull")}
        </Button>
        <Button testID="gallery-sheet-scroll" variant="outline" onPress={() => scroll.set(true)}>
          {t("gallery.bottom_sheet.scroll")}
        </Button>
        <Button testID="gallery-sheet-fit" variant="outline" onPress={() => fit.set(true)}>
          {t("gallery.bottom_sheet.fit")}
        </Button>
      </View>
      <SheetOf open={pull} title={t("gallery.bottom_sheet.pull")} detents={THREE_STOPS} footer={<Done open={pull} />}>
        <Rows count={STOPS.length} />
      </SheetOf>
      <SheetOf open={scroll} title={t("gallery.bottom_sheet.scroll")} detents={TWO_STOPS} expandOnScroll>
        <Rows count={STOPS.length} />
      </SheetOf>
      <SheetOf open={fit} title={t("gallery.bottom_sheet.fit")} footer={<Done open={fit} />}>
        <Rows count={3} />
      </SheetOf>
    </Section>
  );
}
