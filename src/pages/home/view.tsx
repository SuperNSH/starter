import { Image, Text, View, token, windowSize } from "nsh";
import { t } from "nsh/i18n";
import { homeRows, page, pageSummary, pageTitle, sidebar, sidebarSections } from "../../app/pages";
import { HOME, type Route } from "../../app/routes";
import * as nav from "../../store/nav";
import { lucide, svgUri } from "../../ui/Icons";
import { Chevron, NavRow, NavTile } from "../../ui/Nav";
import { PageScroll, pageBottom, pageTop } from "../../ui/Layout";
import { Muted } from "../../ui/Text";

const GAP = 12;
const WIDE = 1100;
const MEDIUM = 640;
const MARK = 44;
const MARK_GLYPH =
  '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/>' +
  '<path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>';

function sectionId(key: string | null): string {
  return key === null ? "" : key.slice(key.lastIndexOf(".") + 1);
}

function pageCount(): number {
  return sidebar().filter((route) => route !== HOME).length;
}

function Hero() {
  return (
    <View class="flex-row items-start gap-4">
      <View class="items-center justify-center" style={{ width: MARK, height: MARK, borderRadius: 11, backgroundColor: token("primary") }}>
        <Image src={svgUri(lucide(MARK_GLYPH))} style={{ width: 22, height: 22, tintColor: token("primary-foreground") }} />
      </View>
      <View class="flex-1 min-w-0" style={{ gap: 2 }}>
        <Text class="text-xl font-semibold text-foreground">{t("home.hero.title")}</Text>
        <Muted>{t("home.intro")}</Muted>
        <Text class="text-xs text-muted-foreground" style={{ numberOfLines: 2 }}>
          {t("home.hero.facts", { count: pageCount() })}
        </Text>
      </View>
    </View>
  );
}

function SectionLabel(props: { text: string; testID?: string }) {
  return (
    <Text testID={props.testID} class="px-1 text-xs font-medium text-muted-foreground">
      {props.text}
    </Text>
  );
}

function columns(): number {
  const width = windowSize().width;
  return width >= WIDE ? 3 : width >= MEDIUM ? 2 : 1;
}

function rowsOf(routes: Route[], size: number): (Route | null)[][] {
  const rows: (Route | null)[][] = [];
  for (let start = 0; start < routes.length; start += size) {
    const row: (Route | null)[] = routes.slice(start, start + size);
    while (row.length < size) row.push(null);
    rows.push(row);
  }
  return rows;
}

function Tile(props: { route: Route }) {
  const found = page(props.route);
  return (
    <NavTile
      testID={`page-${found.key}`}
      title={pageTitle(found)}
      summary={pageSummary(found)}
      icon={lucide(found.icon)}
      class="flex-1"
      style={{ flexBasis: 0 }}
      onPress={() => nav.open(props.route)}
    />
  );
}

function TileGrid(props: { routes: Route[] }) {
  return (
    <View class="flex-col" style={{ gap: GAP }}>
      {() =>
        rowsOf(props.routes, columns()).map((row) => (
          <View class="flex-row" style={{ gap: GAP }}>
            {row.map((route) => (route === null ? <View class="flex-1" style={{ flexBasis: 0 }} /> : <Tile route={route} />))}
          </View>
        ))
      }
    </View>
  );
}

function PushedRows() {
  const rows = homeRows();
  return (
    <View class="border bg-card" style={{ borderRadius: 10, borderColor: token("border"), overflow: "hidden" }}>
      {rows.map((row, index) => (
        <View style={index > 0 ? { borderTopWidth: 1, borderColor: token("border") } : undefined}>
          <NavRow
            testID={row.testId}
            label={t(row.labelKey)}
            trailing={<Chevron />}
            style={{ borderRadius: 0 }}
            onPress={() => (row.nav === "push" ? nav.push(row.route) : nav.open(row.route))}
          />
        </View>
      ))}
    </View>
  );
}

export function HomePage() {
  const sections = sidebarSections().filter((section) => section.titleKey !== null);
  return (
    <PageScroll top={0} testID="home-scroll">
      <View class="flex-col gap-8 px-6" style={{ paddingTop: pageTop() + 20, paddingBottom: pageBottom(24) }}>
        <Hero />
        {sections.map((section) => (
          <View class="flex-col gap-2">
            <SectionLabel text={section.titleKey === null ? "" : t(section.titleKey)} testID={`home-section-${sectionId(section.titleKey)}`} />
            <TileGrid routes={section.routes} />
          </View>
        ))}
        <View class="flex-col gap-2">
          <SectionLabel text={t("home.pushed")} />
          <PushedRows />
        </View>
      </View>
    </PageScroll>
  );
}
