import { platform, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Caption, Label } from "../../../ui/Text";
import { Badge, Section } from "../../../ui/Layout";
import { KeyCombo } from "../../../ui/Keycap";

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
  { tone: "neutral", key: "gallery.keys_tags.neutral" },
  { tone: "primary", key: "gallery.keys_tags.primary" },
  { tone: "success", key: "gallery.keys_tags.success" },
  { tone: "warning", key: "gallery.keys_tags.warning" },
  { tone: "info", key: "gallery.keys_tags.info" },
  { tone: "danger", key: "gallery.keys_tags.danger" },
] as const;

const KEYS = ["cmd-shift-p", "cmd-ctrl-t", "cmd--", "cmd-0", "escape", "backspace", "enter"] as const;
const MENU_KEYS = ["cmd-shift-p", "cmd-ctrl-t", "enter"] as const;

function Kbd(props: { keys: string; muted?: boolean }): JSX.Element {
  const apple = platform.os === "macos" || platform.os === "ios";
  return <KeyCombo label={kbdLabel(props.keys, apple)} muted={props.muted} />;
}

export function KeysTagsSection(): JSX.Element {
  return (
    <Section title={t("gallery.keys_tags.title")}>
      <View class="flex-col gap-4">
        <View class="gap-2">
          <Label>{t("gallery.keys_tags.kbd")}</Label>
          <View class="flex-row flex-wrap gap-3">
            {KEYS.map((keys) => (
              <Kbd keys={keys} />
            ))}
          </View>
        </View>
        <View class="gap-2">
          <View class="flex-row flex-wrap gap-3">
            {MENU_KEYS.map((keys) => (
              <Kbd keys={keys} muted />
            ))}
          </View>
          <Caption>{t("gallery.keys_tags.muted_note")}</Caption>
        </View>
        <View class="gap-2">
          <Label>{t("gallery.keys_tags.tags")}</Label>
          <View class="flex-row flex-wrap gap-2">
            {TONES.map(({ tone, key }) => (
              <Badge tone={tone}>{t(key)}</Badge>
            ))}
          </View>
        </View>
      </View>
    </Section>
  );
}
