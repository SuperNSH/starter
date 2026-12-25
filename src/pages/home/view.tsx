import { View, windowSize } from "nsh";
import { t } from "nsh/i18n";
import { homeRows, page, pageSummary, pageTitle, sidebarSections } from "../../app/pages";
import type { Route } from "../../app/routes";
import * as nav from "../../store/nav";
import { BrandMark } from "../../ui/BrandMark";
import { GroupCard, GroupSection } from "../../ui/GroupCard";
import { lucide } from "../../ui/Icons";
import { Chevron, NavRow, NavTile } from "../../ui/Nav";
import { Divider, PageScroll, PageBody } from "../../ui/Layout";
import { Caption, Title } from "../../ui/Text";
import * as design from "../../ui/Design";

function sectionId(key: string | null): string {
  return key === null ? "" : key.slice(key.lastIndexOf(".") + 1);
}

function Hero() {
  return (
    <View class="flex-row items-center gap-4">
      <BrandMark size={design.height.bar} />
      <View class="flex-1 min-w-0 gap-1">
        <Title>{t("home.hero.title")}</Title>
        <Caption>{t("home.intro")}</Caption>
      </View>
    </View>
  );
}

function columns(): number {
  const width = windowSize().width;
  return width >= design.layout.threeColumns ? 3 : width >= design.layout.wideContent ? 2 : 1;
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
    <View class="flex-col" style={{ gap: design.space.md }}>
      {() =>
        rowsOf(props.routes, columns()).map((row) => (
          <View class="flex-row" style={{ gap: design.space.md }}>
            {row.map((route) => (route === null ? <View class="flex-1" style={{ flexBasis: 0, borderWidth: design.border.hairline, borderColor: "transparent" }} /> : <Tile route={route} />))}
          </View>
        ))
      }
    </View>
  );
}

function MoreRows() {
  const rows = homeRows();
  return (
    <GroupCard class="py-1">
      {rows.map((row, index) => (
        <View class="w-full flex-col">
          {index > 0 ? <Divider /> : null}
          <NavRow
            testID={row.testId}
            label={t(row.labelKey)}
            trailing={<Chevron />}
            onPress={() => (row.nav === "push" ? nav.push(row.route) : nav.open(row.route))}
          />
        </View>
      ))}
    </GroupCard>
  );
}

export function HomePage() {
  const sections = sidebarSections().filter((section) => section.titleKey !== null);
  return (
    <PageScroll top={0} testID="home-scroll">
      <PageBody>
        <Hero />
        {sections.map((section) => (
          <GroupSection title={section.titleKey === null ? "" : t(section.titleKey)} testID={`home-section-${sectionId(section.titleKey)}`}>
            <TileGrid routes={section.routes} />
          </GroupSection>
        ))}
        <GroupSection title={t("home.more")}>
          <MoreRows />
        </GroupSection>
      </PageBody>
    </PageScroll>
  );
}
