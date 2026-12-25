import { platform, reduceMotion, Scroll, signal, View } from "nsh";
import type { JSX, ScrollEvent, ViewRef } from "nsh";
import { t } from "nsh/i18n";
import { Button, ChoiceButton } from "../../../ui/Button";
import { SearchField } from "../../../ui/Field";
import { Columns, Stack } from "../../../ui/Columns";
import { Card, PageBody, PageScroll } from "../../../ui/Layout";
import { EmptyState } from "../../../ui/States";
import { PageIntro } from "../../../ui/Text";
import { matches, slug } from "./format";
import type { Block } from "./groups";
import { SECTION_KEYS } from "./section_keys";
import * as design from "../../../ui/Design";

export interface Entry {
  title: string;
  words: string;
  build: () => JSX.Element;
}

export function entry(title: string, words: string, build: () => JSX.Element): Entry {
  return { title, words, build };
}

export function sectionTitle(title: string): string {
  return t(SECTION_KEYS[title]);
}

const READING_LINE = 1 / 3;
const JUMP_SETTLES_MS = 800;

export function Navigated(props: { intro: string; entries: Entry[]; blocks: readonly Block[] }): JSX.Element {
  const query = signal("");
  const reached = signal(0);
  const nodes: (ViewRef | null)[] = props.entries.map(() => null);
  let jumping: number | null = null;
  const shown = (item: Entry | undefined) => item !== undefined && matches(query(), item.title, `${sectionTitle(item.title)} ${item.words}`);
  const noneMatch = () => !props.entries.some(shown);
  const current = () => (shown(props.entries[reached()]) ? reached() : props.entries.findIndex(shown));
  const jump = (to: number) => {
    if (jumping !== null) clearTimeout(jumping);
    jumping = setTimeout(() => (jumping = null), JUMP_SETTLES_MS);
    reached.set(to);
    nodes[to]?.reveal({ vertical: "start", animated: !reduceMotion() });
  };
  const follow = async (e: ScrollEvent) => {
    if (jumping !== null) return;
    const atEnd = e.offset.y + e.size.height >= e.contentSize.height - 1;
    const line = e.offset.y <= 0 ? 0 : e.size.height * READING_LINE;
    const places = await Promise.all(nodes.map((node) => node?.measure() ?? null));
    let lowest = { at: 0, y: -Infinity };
    places.forEach((place, at) => {
      if (place !== null && (atEnd || place.pagePosition.y <= line) && place.pagePosition.y > lowest.y) lowest = { at, y: place.pagePosition.y };
    });
    if (jumping === null) reached.set(lowest.at);
  };
  const chips = () =>
    props.entries.map((item, at) => (
      <If when={shown(item)}>
        <ChoiceButton name={sectionTitle(item.title)} selected={current() === at} onPress={() => jump(at)}>
          {sectionTitle(item.title)}
        </ChoiceButton>
      </If>
    ));
  const section = (title: string) => {
    const at = props.entries.findIndex((item) => item.title === title);
    const item = props.entries[at];
    return (
      <If when={shown(item)}>
        <View
          class="w-full flex-col"
          testID={`gallery-section-${slug(title)}`}
          ref={(node: ViewRef) => {
            nodes[at] = node;
          }}
        >
          {item.build()}
        </View>
      </If>
    );
  };
  const column = (titles: readonly string[]) => (
    <If when={titles.some((title) => shown(props.entries.find((item) => item.title === title)))}>
      {() => <Stack class="gap-8">{titles.map(section)}</Stack>}
    </If>
  );
  const laid = () =>
    props.blocks.map((block) =>
      typeof block === "string" ? (
        section(block)
      ) : (
        <Columns>
          {column(block[0])}
          {column(block[1])}
        </Columns>
      ),
    );
  return (
    <PageScroll top={0} testID="gallery-scroll" onScroll={(e) => void follow(e)}>
      <PageBody>
        <PageIntro summary={props.intro} />
        <View class="flex-col gap-6">
          <View class="flex-col gap-3">
            <View class="w-full" style={{ maxWidth: design.layout.textMax }}>
              <SearchField
                value={query()}
                onChange={(text) => query.set(text)}
                placeholder={t("gallery.nav.search.label")}
                testID="gallery-search"
              />
            </View>
            {platform.desktop ? (
              <View class="flex-row flex-wrap gap-2 py-1" testID="gallery-chips">
                {chips()}
              </View>
            ) : (
              <Scroll horizontal scrollbar={false} style={{ marginHorizontal: -design.space.page.touch }} testID="gallery-chips">
                <View class="flex-row gap-2 px-4 py-1">{chips()}</View>
              </Scroll>
            )}
            <If when={noneMatch()}>
              <Card>
                <EmptyState
                  title={t("gallery.nav.search.none")}
                  message={t("gallery.nav.search.none_hint")}
                  action={
                    <Button variant="outline" size="small" onPress={() => query.set("")}>
                      {t("gallery.nav.search.clear")}
                    </Button>
                  }
                />
              </Card>
            </If>
          </View>
          <View class="flex-col gap-8">{laid()}</View>
        </View>
      </PageBody>
    </PageScroll>
  );
}
