import { computed, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { PaginationOf } from "../../ui/Pagination";
import { Card } from "../../ui/Layout";
import { Muted, SectionTitle, Body } from "../../ui/Text";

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
    <View class="flex-1 gap-3">
      <SectionTitle>{t("lists.pager.title")}</SectionTitle>
      <Muted>{t("lists.pager.note", { items: ITEMS, per_page: PER_PAGE })}</Muted>
      <Muted testID="pager-caption">{t("lists.pager.caption", { page: page(), pages: PAGES })}</Muted>
      <Card class="gap-1 p-3">
        {() => rows().map((row) => <Body>{row}</Body>)}
      </Card>
      <PaginationOf page={page} totalPages={PAGES} testID="pager" />
    </View>
  );
}
