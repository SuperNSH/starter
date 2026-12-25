import { Image, signal, Text, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button, IconSvgButton } from "../../../ui/Button";
import { SearchField } from "../../../ui/Field";
import { ARROW_UP, CHECK, CLOSE, GEAR, HEART, HEART_FILLED, lucide, PLUS, SEARCH, STAR, svgUri, TRASH } from "../../../ui/Icons";
import { withAlpha } from "../../../ui/Tokens";
import { Section, Stage } from "../../../ui/Layout";
import { Body, Caption, Label, Muted } from "../../../ui/Text";
import * as design from "../../../ui/Design";

const BELL = lucide('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>');
const CALENDAR = lucide('<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>');
const MAIL = lucide('<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>');

const CATALOG = [
  ["search", SEARCH],
  ["heart", HEART],
  ["star", STAR],
  ["bell", BELL],
  ["check", CHECK],
  ["x", CLOSE],
  ["plus", PLUS],
  ["trash", TRASH],
  ["settings", GEAR],
  ["arrow-up", ARROW_UP],
  ["calendar", CALENDAR],
  ["mail", MAIL],
] as const;

export function highlight(text: string, query: string): [string, boolean][] {
  const fold = (c: string) => c.toLowerCase();
  const hay = Array.from(text);
  const needle = Array.from(query).map(fold);
  const runs: [string, boolean][] = [];
  const push = (s: string, hit: boolean) => {
    const last = runs[runs.length - 1];
    if (last !== undefined && last[1] === hit) last[0] += s;
    else if (s !== "") runs.push([s, hit]);
  };
  let at = 0;
  while (at < hay.length) {
    const hit =
      needle.length > 0 &&
      at + needle.length <= hay.length &&
      needle.every((n, k) => fold(hay[at + k]) === n);
    if (hit) {
      push(hay.slice(at, at + needle.length).join(""), true);
      at += needle.length;
    } else {
      push(hay[at], false);
      at += 1;
    }
  }
  return runs;
}

function Icon(props: { svg: string; size: number; color: string }): JSX.Element {
  return (
    <Image
      src={svgUri(props.svg)}
      style={{ width: props.size, height: props.size, tintColor: props.color, flexShrink: 0 }}
    />
  );
}

function Highlighted(props: { label: string; query: () => string }): JSX.Element {
  return (
    <Text class="text-sm" style={{ color: token("foreground") }}>
      {highlight(props.label, props.query().trim()).map(([run, hit]) =>
        hit ? (
          <Text style={{ backgroundColor: withAlpha(token("primary"), design.alpha.tint) }}>{run}</Text>
        ) : (
          <Text>{run}</Text>
        ),
      )}
    </Text>
  );
}

export function IconsLabelsSection(): JSX.Element {
  const liked = signal(false);
  const query = signal("doc");
  const masked = signal(true);
  const colors = [
    { key: "gallery.icons_labels.muted", color: () => token("muted-foreground") },
    { key: "gallery.icons_labels.primary", color: () => token("primary") },
    { key: "gallery.icons_labels.danger", color: () => token("destructive") },
    { key: "gallery.icons_labels.success", color: () => token("success") },
  ] as const;
  return (
    <Section title={t("gallery.icons_labels.title")}>
      <View class="flex-col gap-4">
        <Label>{t("gallery.icons_labels.icons")}</Label>
        <View class="flex-row flex-wrap gap-2">
          {CATALOG.map(([name, svg]) => (
            <Stage class="w-[84px] items-center gap-2 px-1 py-3">
              <Icon svg={svg} size={design.icon.large} color={token("foreground")} />
              <Caption numberOfLines={1}>{name}</Caption>
            </Stage>
          ))}
        </View>
        <View class="flex-row items-end gap-3">
          {[12, 16, 20, 24, 32].map((size) => (
            <View class="items-center gap-1">
              <Icon svg={BELL} size={size} color={token("foreground")} />
              <Caption>{`${size} pt`}</Caption>
            </View>
          ))}
        </View>
        <View class="flex-row flex-wrap gap-3">
          {colors.map((entry) => (
            <View class="flex-row items-center gap-1">
              <Icon svg={CHECK} size={design.icon.medium} color={entry.color()} />
              <Muted>{t(entry.key)}</Muted>
            </View>
          ))}
        </View>
        <View class="flex-row items-center gap-2">
          <IconSvgButton
            svg={liked() ? HEART_FILLED : HEART}
            name="Like"
            selected={liked()}
            onPress={() => liked.update((on) => !on)}
          />
          <Muted>{t(liked() ? "gallery.icons_labels.liked" : "gallery.icons_labels.not_liked")}</Muted>
        </View>
        <View class="flex-col gap-2">
          <Label>{t("gallery.icons_labels.highlighting")}</Label>
          <SearchField
            value={query()}
            onChange={(next) => query.set(next)}
            placeholder={t("gallery.icons_labels.search")}
            testID="label-search"
          />
        </View>
        <Highlighted label="Design system documentation" query={() => query()} />
        <Highlighted label="Document history · Shared docs" query={() => query()} />
        <Highlighted label="AAA中文BB" query={() => query()} />
        <View class="flex-row items-center gap-2">
          <Muted>{t("gallery.icons_labels.balance")}</Muted>
          <Body>{masked() ? "••••••" : "$9,182.10"}</Body>
          <Button
            variant="ghost"
            size="small"
            name="Show or hide the balance"
            onPress={() => masked.update((on) => !on)}
          >
            {t(masked() ? "gallery.icons_labels.show" : "gallery.icons_labels.hide")}
          </Button>
        </View>
      </View>
    </Section>
  );
}
