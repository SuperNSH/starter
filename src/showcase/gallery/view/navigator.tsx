import { platform, reduceMotion, Scroll, signal, View } from "nsh";
import type { JSX, ViewRef } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Field, TextField } from "../../../ui/Field";
import { Muted, SectionTitle } from "../../../ui/Text";
import { matches, slug } from "./format";
import { SECTION_KEYS } from "./section_keys";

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

export function Navigated(props: { entries: Entry[] }): JSX.Element {
  const query = signal("");
  const nodes: (ViewRef | null)[] = props.entries.map(() => null);
  const shown = (item: Entry) => matches(query(), item.title, `${sectionTitle(item.title)} ${item.words}`);
  const noneMatch = () => !props.entries.some(shown);
  const chips = () =>
    props.entries.map((item, at) => (
      <If when={shown(item)}>
        <Button
          variant="outline"
          size="small"
          style={{ paddingHorizontal: 8 }}
          onPress={() => nodes[at]?.reveal({ vertical: "start", animated: !reduceMotion() })}
        >
          {sectionTitle(item.title)}
        </Button>
      </If>
    ));
  return (
    <View class="flex-col gap-6">
      <View class="flex-col gap-3">
        <Field label={t("gallery.nav.search.label")}>
          <TextField
            value={query()}
            onChange={(text: string) => query.set(text)}
            placeholder={t("gallery.nav.search.placeholder")}
            testID="gallery-search"
          />
        </Field>
        {platform.desktop ? (
          <View class="flex-row flex-wrap gap-2 py-1" testID="gallery-chips">
            {chips()}
          </View>
        ) : (
          <Scroll horizontal scrollbar={false} style={{ marginHorizontal: -16 }} testID="gallery-chips">
            <View class="flex-row gap-2 px-4 py-1">{chips()}</View>
          </Scroll>
        )}
        <If when={noneMatch()}>
          <View class="items-center gap-2 rounded-(--radius-card) border border-border py-8">
            <SectionTitle>{t("gallery.nav.search.none")}</SectionTitle>
            <Muted>{t("gallery.nav.search.none_hint")}</Muted>
            <Button variant="outline" size="small" onPress={() => query.set("")}>
              {t("gallery.nav.search.clear")}
            </Button>
          </View>
        </If>
      </View>
      <View class="flex-col gap-8">
        {props.entries.map((item, at) => (
          <If when={shown(item)}>
            <View
              class={at === 0 ? "flex-col" : "flex-col border-t border-border pt-6"}
              testID={`gallery-section-${slug(item.title)}`}
              ref={(node: ViewRef) => {
                nodes[at] = node;
              }}
            >
              {item.build()}
            </View>
          </If>
        ))}
      </View>
    </View>
  );
}
