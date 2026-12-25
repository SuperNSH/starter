import { View, signal, windowSize } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { SwitchRow } from "../../../ui/Controls";
import { SegmentedLabels } from "../../../ui/Segmented";
import { SheetOf } from "../../../ui/Sheet";
import { readSaid, sayKeyed, sayOf, sayWith, type Said } from "../said";
import { Row, SaidLine, StatusLine } from "./common";
import { Caption } from "../../../ui/Text";
import { sheetReasonKey } from "./reasons";

const HEIGHTS = [
  { key: "overlays.sheet.short", share: 0.4 },
  { key: "overlays.sheet.half", share: 0.6 },
  { key: "overlays.sheet.tall", share: 0.9 },
] as const;
const HALF = 1;
const TALL = 2;

function compact(): boolean {
  return windowSize().width < 600;
}

export function SheetSection(): JSX.Element {
  const open = signal(false);
  const detent = signal(HALF);
  const push = signal(true);
  const mentions = signal(false);
  const status = signal<Said>(sayOf("overlays.status.closed"));
  return (
    <View class="flex-col gap-3">
      <Row>
        <Button
          variant="outline"
          onPress={() => {
            status.set(sayOf("overlays.status.opened"));
            open.set(true);
          }}
        >
          {t("overlays.sheet.open")}
        </Button>
        <SaidLine note={status} />
      </Row>
      <If when={compact()}>
        <SegmentedLabels testID="overlays-sheet-height" labels={HEIGHTS.map(({ key }) => t(key))} selected={detent} onSelect={detent.set} />
        <StatusLine>{readSaid(sayWith("overlays.sheet.detent_of", String(detent())))}</StatusLine>
      </If>
      <Row>
        <View>
          <SwitchRow
            label={t("overlays.sheet.push")}
            name={t("overlays.sheet.push", { locale: "en" })}
            checked={push}
            onChange={(next) => push.set(next)}
          />
        </View>
        <View>
          <SwitchRow
            label={t("overlays.sheet.mentions")}
            name={t("overlays.sheet.mentions", { locale: "en" })}
            checked={mentions}
            onChange={(next) => mentions.set(next)}
          />
        </View>
      </Row>
      <SheetOf
        open={open}
        title={t("overlays.sheet.heading")}
        height={compact() ? windowSize().height * HEIGHTS[detent()].share : undefined}
        closeOnSwipe
        onClose={(reason) => status.set(sayKeyed("overlays.sheet.closed_by", sheetReasonKey(reason)))}
      >
        <SwitchRow
          label={t("overlays.sheet.push")}
          name={t("overlays.sheet.push", { locale: "en" })}
          checked={push}
          onChange={(next) => push.set(next)}
        />
        <SwitchRow
          label={t("overlays.sheet.mentions")}
          name={t("overlays.sheet.mentions", { locale: "en" })}
          checked={mentions}
          onChange={(next) => mentions.set(next)}
        />
        <If when={compact()}>
          <Caption>{readSaid(sayWith("overlays.sheet.detent", String(detent())))}</Caption>
        </If>
        <If when={compact() && detent() === TALL}>
          <Caption testID="sheet-tall-marker">{t("overlays.sheet.tall_marker")}</Caption>
        </If>
        <View class="flex-row justify-end gap-2">
          <Button
            variant="primary"
            onPress={() => {
              status.set(sayOf("overlays.sheet.closed_done"));
              open.set(false);
            }}
          >
            {t("overlays.done")}
          </Button>
        </View>
      </SheetOf>
    </View>
  );
}
