import { Pagination } from "nsh/base";
import type { PaginationItemState } from "nsh/base";
import { Image, platform, Text, token } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { CHEVRON_LEFT, CHEVRON_RIGHT, svgUri } from "./Icons";
import { classes } from "./Style";
import * as design from "./Design";

export interface PaginationOfProps {
  page: Signal<number>;
  totalPages: number;
  testID?: string;
}

export function PaginationOf(props: PaginationOfProps): JSX.Element {
  return (
    <Pagination
      page={props.page()}
      totalPages={props.totalPages}
      accessibilityLabel={t("ui.pagination.pages")}
      testID={props.testID}
      class="flex-row items-center gap-1"
      itemClass={classes(platform.desktop ? "min-w-8 min-h-8" : "min-w-12 min-h-12", "items-center justify-center rounded-(--radius-control) px-2 text-sm text-foreground hover:bg-accent active:bg-accent focus:outline-2 focus:outline-offset-2 focus:outline-ring selected:bg-primary selected:text-primary-foreground disabled:opacity-50")}
      renderItem={(item: PaginationItemState) => itemView(item)}
      onChange={(e) => props.page.set(e.page)}
    />
  );
}

function itemView(item: PaginationItemState): JSX.Element {
  if (item.kind === "previous" || item.kind === "next") {
    return <Image src={svgUri(item.kind === "previous" ? CHEVRON_LEFT : CHEVRON_RIGHT)} style={{ width: design.icon.pagination, height: design.icon.pagination, tintColor: token("foreground") }} />;
  }
  return (
    <Text class="text-sm" style={{ fontWeight: item.current ? design.weight.semibold : design.weight.medium, color: item.current ? token("primary-foreground") : token("foreground") }}>
      {item.kind === "ellipsis" ? "…" : String(item.page)}
    </Text>
  );
}
