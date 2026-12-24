import { Image, signal, Text, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { IconSvgButton } from "../../../ui/Button";
import { TextField } from "../../../ui/Field";
import { lucide, svgUri } from "../../../ui/Icons";
import { withAlpha } from "../../../ui/Tokens";
import { Section } from "../../../ui/Layout";
import { Body, Label, Muted } from "../../../ui/Text";
import { Button } from "../../../ui/Button";
import * as design from "../../../ui/Design";

const HEART = "<path d=\"M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z\"/>";

const CATALOG = [
  ["search", '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'],
  ["heart", HEART],
  ["star", '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>'],
  ["bell", '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'],
  ["check", '<path d="M20 6 9 17l-5-5"/>'],
  ["x", '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'],
  ["plus", '<path d="M5 12h14"/><path d="M12 5v14"/>'],
  ["trash", '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'],
  ["settings", '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'],
  ["arrow-up", '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>'],
  ["calendar", '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>'],
  ["mail", '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>'],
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

function Icon(props: { body: string; size: number; color: string }): JSX.Element {
  return (
    <Image
      src={svgUri(lucide(props.body))}
      style={{ width: props.size, height: props.size, tintColor: props.color, flexShrink: 0 }}
    />
  );
}

function Highlighted(props: { label: string; query: () => string }): JSX.Element {
  return (
    <Text class="text-sm" style={{ color: token("foreground") }}>
      {highlight(props.label, props.query().trim()).map(([run, hit]) =>
        hit ? (
          <Text style={{ backgroundColor: withAlpha(token("primary"), 0.2), fontWeight: "600" }}>{run}</Text>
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
          {CATALOG.map(([name, body]) => (
            <View class="w-[84px] items-center gap-2 rounded-(--radius-control) border border-border bg-card py-3 px-1">
              <Icon body={body} size={design.showcase.icon.large} color={token("foreground")} />
              <Muted class="text-xs" numberOfLines={1}>{name}</Muted>
            </View>
          ))}
        </View>
        <View class="flex-row items-end gap-3">
          {[12, 16, 20, 24, 32].map((size) => (
            <View class="items-center gap-1">
              <Icon body={CATALOG[3][1]} size={size} color={token("foreground")} />
              <Muted>{`${size} pt`}</Muted>
            </View>
          ))}
        </View>
        <View class="flex-row flex-wrap gap-3">
          {colors.map((entry) => (
            <View class="flex-row items-center gap-1">
              <Icon body={CATALOG[4][1]} size={design.showcase.icon.regular} color={entry.color()} />
              <Muted>{t(entry.key)}</Muted>
            </View>
          ))}
        </View>
        <View class="flex-row items-center gap-2">
          <IconSvgButton
            svg={lucide(HEART)}
            name="Like"
            selected={liked()}
            onPress={() => liked.update((on) => !on)}
          />
          <Muted>{t(liked() ? "gallery.icons_labels.liked" : "gallery.icons_labels.not_liked")}</Muted>
        </View>
        <View class="flex-col gap-2">
          <Label>{t("gallery.icons_labels.highlighting")}</Label>
          <TextField
            value={query()}
            onChange={(next: string) => query.set(next)}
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
