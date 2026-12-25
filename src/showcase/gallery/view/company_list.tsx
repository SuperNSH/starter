import { Scroll, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { SearchField } from "../../../ui/Field";
import { GroupRow } from "../../../ui/GroupCard";
import { Section, Stage } from "../../../ui/Layout";
import { EmptyState } from "../../../ui/States";
import { Body, Label, Muted } from "../../../ui/Text";

export const TOTAL = 120;
export const PAGE = 40;

export interface Company {
  id: number;
  name: string;
  industry: string;
}

const INDUSTRIES = ["Energy", "Finance", "Healthcare", "Software"] as const;
const INDUSTRY_KEYS = {
  Energy: "gallery.company_list.energy",
  Finance: "gallery.company_list.finance",
  Healthcare: "gallery.company_list.healthcare",
  Software: "gallery.company_list.software",
} as const;

const PREFIXES = ["Apex", "Beacon", "Cedar", "Dunhill", "Everline", "Fathom", "Granite", "Harbor", "Ironwood", "Juniper", "Kestrel", "Lakeshore"];
const SUFFIXES = ["Systems", "Labs", "Holdings", "Logistics", "Energy", "Robotics", "Foods", "Media", "Materials", "Analytics"];

export function makeCompanies(count: number): Company[] {
  return Array.from({ length: count }, (_, at) => ({
    id: at + 1,
    name: `${PREFIXES[at % PREFIXES.length]} ${SUFFIXES[Math.floor(at / PREFIXES.length) % SUFFIXES.length]}`,
    industry: INDUSTRIES[at % INDUSTRIES.length],
  }));
}

export type Row = { kind: "header"; industry: string } | { kind: "company"; company: Company };

export function rowsByIndustry(companies: Company[]): Row[] {
  const rows: Row[] = [];
  for (const industry of INDUSTRIES) {
    const group = companies.filter((company) => company.industry === industry);
    if (group.length === 0) continue;
    rows.push({ kind: "header", industry });
    for (const company of group) rows.push({ kind: "company", company });
  }
  return rows;
}

export function CompanyListSection(): JSX.Element {
  const query = signal("");
  const loaded = signal(PAGE);
  const loading = signal(false);
  const all = makeCompanies(TOTAL);
  const matching = () => all.filter((c) => c.name.toLowerCase().includes(query().trim().toLowerCase())).slice(0, loaded());
  const more = () => {
    if (loading()) return;
    loading.set(true);
    setTimeout(() => {
      loaded.update((n) => Math.min(TOTAL, n + PAGE));
      loading.set(false);
    }, 600);
  };
  return (
    <Section title={t("gallery.company_list.title")}>
      <View class="flex-col gap-3">
        <SearchField
          value={query()}
          onChange={(next: string) => query.set(next)}
          placeholder={t("gallery.company_list.search")}
          testID="company-search"
        />
        <Stage>
          <If when={matching().length > 0} else={<EmptyState title={t("gallery.company_list.none")} />}>
            <Scroll
              style={{ height: 320 }}
              testID="company-list"
              onScroll={(e) => {
                if (e.offset.y + e.size.height >= e.contentSize.height - 2) more();
              }}
            >
              <View class="px-4 pb-2">
                {rowsByIndustry(matching()).map((row, at, rows) =>
                  row.kind === "header" ? (
                    <Label class="pt-4 pb-1">{`${t(INDUSTRY_KEYS[row.industry as keyof typeof INDUSTRY_KEYS])} · ${matching().filter((c) => c.industry === row.industry).length}`}</Label>
                  ) : (
                    <GroupRow
                      first={rows[at - 1].kind === "header"}
                      testID={`company-${row.company.id}`}
                      label={row.company.name}
                      control={<Muted>{t(INDUSTRY_KEYS[row.company.industry as keyof typeof INDUSTRY_KEYS])}</Muted>}
                    />
                  ),
                )}
              </View>
            </Scroll>
          </If>
        </Stage>
        <Muted>
          {t("gallery.company_list.counts", { shown: matching().length, loaded: loaded(), total: TOTAL })}
          {loading() ? t("gallery.company_list.loading_more") : ""}
        </Muted>
        <If when={loaded() < TOTAL && query().trim() === ""}>
          <Button variant="outline" size="small" class="self-start" name="Load more companies" disabled={loading()} onPress={more}>
            {t(loading() ? "gallery.company_list.loading" : "gallery.company_list.load_more")}
          </Button>
        </If>
        <If when={loaded() >= TOTAL}>
          <Body>{t("gallery.company_list.all_loaded")}</Body>
        </If>
      </View>
    </Section>
  );
}
