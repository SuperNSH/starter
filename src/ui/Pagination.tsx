import { Pagination } from "nsh/base";
import type { PaginationItemState } from "nsh/base";
import { Image, Text, token } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { CHEVRON_LEFT, CHEVRON_RIGHT, svgUri } from "./Icons";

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
      itemClass="min-w-10 min-h-10 items-center justify-center rounded-md px-2 text-sm text-foreground hover:bg-accent active:bg-accent focus:outline-2 focus:outline-offset-2 focus:outline-ring selected:bg-primary selected:text-primary-foreground disabled:opacity-50"
      renderItem={(item: PaginationItemState) => itemView(item)}
      onChange={(e) => props.page.set(e.page)}
    />
  );
}

function itemView(item: PaginationItemState): JSX.Element {
  if (item.kind === "previous" || item.kind === "next") {
    return <Image src={svgUri(item.kind === "previous" ? CHEVRON_LEFT : CHEVRON_RIGHT)} style={{ width: 14, height: 14, tintColor: token("foreground") }} />;
  }
  return (
    <Text class="text-sm" style={{ fontWeight: item.current ? 600 : 500, color: token("foreground") }}>
      {item.kind === "ellipsis" ? "…" : String(item.page)}
    </Text>
  );
}
