import { Pagination } from "nsh/base";
import type { PaginationItemState } from "nsh/base";
import { Image, platform, Text, token, windowSize } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t } from "nsh/i18n";
import { CHEVRON_LEFT, CHEVRON_RIGHT, svgUri } from "./Icons";
import { classes } from "./Style";
import { Body } from "./Text";
import * as design from "./Design";

export interface PaginationOfProps {
  page: Accessor<number>;
  totalPages: number;
  onSelect: (page: number) => void;
  testID?: string;
}

function narrow(): boolean {
  return !platform.desktop && windowSize().width < design.layout.wideContent;
}

export function PaginationOf(props: PaginationOfProps): JSX.Element {
  return (
    <Pagination
      page={props.page()}
      totalPages={props.totalPages}
      compact={narrow()}
      accessibilityLabel={t("ui.pagination.pages")}
      previousAccessibilityLabel={t("ui.pagination.previous")}
      nextAccessibilityLabel={t("ui.pagination.next")}
      testID={props.testID}
      class="flex-row items-center gap-1"
      itemClass={classes(platform.desktop ? "min-w-8 min-h-8" : "min-w-12 min-h-12", "items-center justify-center rounded-(--radius-control) px-2 text-sm font-medium text-foreground hover:bg-foreground/6 active:bg-foreground/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring selected:bg-primary selected:hover:bg-primary selected:active:bg-primary selected:text-primary-foreground disabled:opacity-50")}
      renderItem={(item: PaginationItemState) => itemView(item)}
      onChange={(e) => props.onSelect(e.page)}
    >
      <If when={narrow()}>
        <Body class="px-2 tabular-nums">{t("ui.pagination.at", { page: props.page(), pages: props.totalPages })}</Body>
      </If>
    </Pagination>
  );
}

function itemView(item: PaginationItemState): JSX.Element {
  if (item.kind === "previous" || item.kind === "next") {
    return <Image src={svgUri(item.kind === "previous" ? CHEVRON_LEFT : CHEVRON_RIGHT)} style={{ width: design.icon.small, height: design.icon.small, tintColor: token("foreground") }} />;
  }
  return (
    <Text class="text-sm" style={{ fontWeight: design.weight.medium, color: item.current ? token("primary-foreground") : token("foreground") }}>
      {item.kind === "ellipsis" ? "…" : String(item.page)}
    </Text>
  );
}
