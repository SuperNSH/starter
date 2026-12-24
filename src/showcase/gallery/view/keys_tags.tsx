import { platform, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Label, Muted } from "../../../ui/Text";
import { Section } from "../../../ui/Layout";
import { info, success, warning, withAlpha } from "../../../ui/Tokens";
import { token } from "nsh";
import { Keycap } from "../../../ui/Keycap";
import * as design from "../../../ui/Design";

const NAMED: Record<string, [string, string]> = {
  cmd: ["⌘", "Ctrl"],
  ctrl: ["⌃", "Ctrl"],
  shift: ["⇧", "Shift"],
  alt: ["⌥", "Alt"],
  escape: ["Esc", "Esc"],
  backspace: ["⌫", "Backspace"],
  enter: ["↩", "Enter"],
};

export function kbdLabel(keys: string, apple: boolean): string {
  const parts = keys.endsWith("--") ? [...keys.slice(0, -2).split("-"), "-"] : keys.split("-");
  const named = parts.map((part) => {
    const pair = NAMED[part.toLowerCase()];
    if (pair === undefined) return part.toUpperCase();
    return apple ? pair[0] : pair[1];
  });
  return apple ? named.join("") : named.join("+");
}

const TONES = [
  { key: "gallery.keys_tags.tag", color: () => token("primary") },
  { key: "gallery.keys_tags.secondary", color: () => token("muted-foreground") },
  { key: "gallery.keys_tags.danger", color: () => token("destructive") },
  { key: "gallery.keys_tags.success", color: () => success() },
  { key: "gallery.keys_tags.warning", color: () => warning() },
  { key: "gallery.keys_tags.info", color: () => info() },
] as const;

const COLOR_TAGS = [
  { key: "gallery.keys_tags.design", color: () => token("chart-1") },
  { key: "gallery.keys_tags.research", color: () => token("chart-2") },
  { key: "gallery.keys_tags.platform", color: () => token("chart-3") },
  { key: "gallery.keys_tags.growth", color: () => token("chart-4") },
  { key: "gallery.keys_tags.support", color: () => token("chart-5") },
] as const;

const KEYS = ["cmd-shift-p", "cmd-ctrl-t", "cmd--", "cmd-+", "escape", "backspace", "enter"] as const;

function Kbd(props: { keys: string; outlined: boolean }): JSX.Element {
  const apple = platform.os === "macos" || platform.os === "ios";
  return <Keycap label={kbdLabel(props.keys, apple)} muted={props.outlined} />;
}

function TagRow(props: { title: string; outline: boolean; corner: "default" | "rounded" | "square" }): JSX.Element {
  const radius = props.corner === "rounded" ? "rounded-full" : props.corner === "square" ? "rounded-none" : "rounded-(--radius-chip)";
  return (
    <View class="gap-2">
      <Label>{props.title}</Label>
      <View class="flex-row flex-wrap gap-2">
        {TONES.map((tone) => (
          <View
            class={`self-start border px-2 py-0.5 ${radius}`}
            style={{
              borderColor: withAlpha(tone.color(), props.outline ? 1 : design.alpha.badgeEdge),
              backgroundColor: props.outline ? undefined : withAlpha(tone.color(), design.alpha.badgeFill),
            }}
          >
            <Label style={{ color: tone.color() }}>{t(tone.key)}</Label>
          </View>
        ))}
      </View>
    </View>
  );
}

export function KeysTagsSection(): JSX.Element {
  return (
    <Section title={t("gallery.keys_tags.title")}>
      <View class="flex-col gap-4">
        <View class="gap-2">
          <Label>{t("gallery.keys_tags.kbd")}</Label>
          <View class="flex-row flex-wrap gap-2" testID="kbd-default">
            {KEYS.map((keys) => (
              <Kbd keys={keys} outlined={false} />
            ))}
          </View>
        </View>
        <View class="gap-2">
          <Muted>{t("gallery.keys_tags.outlined_note")}</Muted>
          <View class="flex-row flex-wrap gap-2" testID="kbd-outlined">
            {["cmd-shift-p", "cmd-ctrl-t", "enter"].map((keys) => (
              <Kbd keys={keys} outlined />
            ))}
          </View>
        </View>
        <TagRow title={t("gallery.keys_tags.tags")} outline={false} corner="default" />
        <TagRow title={t("gallery.keys_tags.outline")} outline corner="default" />
        <TagRow title={t("gallery.keys_tags.rounded")} outline={false} corner="rounded" />
        <TagRow title={t("gallery.keys_tags.square")} outline={false} corner="square" />
        <View class="gap-2">
          <Label>{t("gallery.keys_tags.colors")}</Label>
          <View class="flex-row flex-wrap gap-2">
            {COLOR_TAGS.map((tag) => (
              <View class="self-start rounded-(--radius-chip) px-2 py-0.5" style={{ backgroundColor: withAlpha(tag.color(), design.showcase.tintFill) }}>
                <Label style={{ color: tag.color() }}>{t(tag.key)}</Label>
              </View>
            ))}
          </View>
        </View>
      </View>
    </Section>
  );
}
