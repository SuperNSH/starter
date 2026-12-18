import { Pagination } from "nsh/base";
import type { PaginationItemState } from "nsh/base";
import { Text, token } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";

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
      itemClass="min-w-9 min-h-9 items-center justify-center rounded-md px-2 text-sm text-foreground hover:bg-accent active:bg-accent focus:outline-2 focus:outline-ring selected:bg-primary selected:text-primary-foreground disabled:opacity-50"
      renderItem={(item: PaginationItemState) => (
        <Text class="text-sm" style={{ fontWeight: item.current ? 600 : 500, color: token("foreground") }}>
          {itemLabel(item)}
        </Text>
      )}
      onChange={(e) => props.page.set(e.page)}
    />
  );
}

function itemLabel(item: PaginationItemState): string {
  switch (item.kind) {
    case "previous":
      return "‹";
    case "next":
      return "›";
    case "ellipsis":
      return "…";
    default:
      return String(item.page);
  }
}
