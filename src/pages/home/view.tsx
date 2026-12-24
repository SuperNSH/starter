import { Image, Text, View, token, windowSize } from "nsh";
import { t } from "nsh/i18n";
import { homeRows, page, pageSummary, pageTitle, sidebar, sidebarSections } from "../../app/pages";
import { HOME, type Route } from "../../app/routes";
import * as nav from "../../store/nav";
import { lucide, svgUri } from "../../ui/Icons";
import { Chevron, NavRow, NavTile } from "../../ui/Nav";
import { PageScroll, PageBody } from "../../ui/Layout";
import { Muted, SectionTitle } from "../../ui/Text";
import * as design from "../../ui/Design";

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
      <View class="items-center justify-center" style={{ width: design.height.brandMark, height: design.height.brandMark, borderRadius: design.radius.brandMark, backgroundColor: token("primary") }}>
        <Image src={svgUri(lucide(MARK_GLYPH))} style={{ width: design.icon.brandMark, height: design.icon.brandMark, tintColor: token("primary-foreground") }} />
      </View>
      <View class="flex-1 min-w-0" style={{ gap: design.space.home.hero }}>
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
    <View testID={props.testID}>
      <SectionTitle>{props.text}</SectionTitle>
    </View>
  );
}

function columns(): number {
  const width = windowSize().width;
  return width >= design.layout.homeColumns.three ? 3 : width >= design.layout.homeColumns.two ? 2 : 1;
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
    <View class="flex-col" style={{ gap: design.space.home.grid }}>
      {() =>
        rowsOf(props.routes, columns()).map((row) => (
          <View class="flex-row" style={{ gap: design.space.home.grid }}>
            {row.map((route) => (route === null ? <View class="flex-1" style={{ flexBasis: 0, borderWidth: design.border.hairline, borderColor: "transparent" }} /> : <Tile route={route} />))}
          </View>
        ))
      }
    </View>
  );
}

function PushedRows() {
  const rows = homeRows();
  return (
    <View class="overflow-hidden rounded-lg border border-border bg-card">
      {rows.map((row, index) => (
        <View style={index > 0 ? { borderTopWidth: design.border.hairline, borderColor: token("border") } : undefined}>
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
      <PageBody>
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
      </PageBody>
    </PageScroll>
  );
}
