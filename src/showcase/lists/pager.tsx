import { computed, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Columns } from "../../ui/Columns";
import { GroupCard, GroupRow } from "../../ui/GroupCard";
import { PaginationOf } from "../../ui/Pagination";
import { Muted, SectionTitle } from "../../ui/Text";

const PER_PAGE = 10;
const ITEMS = 500;
const PAGES = ITEMS / PER_PAGE;

export function PagerView(): JSX.Element {
  const page = signal(1);
  const rows = computed(() => {
    const first = (page() - 1) * PER_PAGE + 1;
    return Array.from({ length: PER_PAGE }, (_, i) => `Archive ${first + i}`);
  });
  return (
    <View class="gap-3">
      <SectionTitle>{t("lists.pager.title")}</SectionTitle>
      <Muted testID="pager-caption">{t("lists.pager.caption", { page: page(), pages: PAGES })}</Muted>
      <Columns>
        {[0, 1].map((side) => (
          <GroupCard>
            {() =>
              rows()
                .slice((side * PER_PAGE) / 2, ((side + 1) * PER_PAGE) / 2)
                .map((row, at) => <GroupRow first={at === 0} label={row} />)
            }
          </GroupCard>
        ))}
      </Columns>
      <PaginationOf page={page} totalPages={PAGES} onSelect={(to) => page.set(to)} testID="pager" />
    </View>
  );
}
