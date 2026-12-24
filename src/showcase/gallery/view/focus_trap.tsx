import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Section } from "../../../ui/Layout";
import { Muted } from "../../../ui/Text";

export const FIELDS = [
  { name: "Name", key: "gallery.focus_trap.name" },
  { name: "Email", key: "gallery.focus_trap.email" },
  { name: "Role", key: "gallery.focus_trap.role" },
] as const;

export function nextFocus(current: number, count: number, backward: boolean): number {
  if (count === 0) return 0;
  return backward ? (current - 1 + count) % count : (current + 1) % count;
}

export function FocusTrapSection(): JSX.Element {
  const open = signal(false);
  const at = signal(0);
  return (
    <Section title={t("gallery.focus_trap.title")}>
      <View class="flex-col gap-3">
        <Button variant="outline" size="small" class="self-start" name="Open the trapped dialog" onPress={() => open.set(true)}>
          {t("gallery.focus_trap.open")}
        </Button>
        <If when={open()}>
          <View class="gap-2 rounded-(--radius-card) border border-border bg-card p-4">
            <View class="flex-row flex-wrap gap-2">
              {FIELDS.map((field, index) => (
                <Button variant="ghost" size="small" name={field.name} onPress={() => at.set(index)}>
                  {t(field.key)}
                </Button>
              ))}
            </View>
            <Muted>{t("gallery.focus_trap.focus", { field: t(FIELDS[at()].key) })}</Muted>
            <View class="flex-row flex-wrap gap-2">
              <Button variant="primary" size="small" name="Next field" onPress={() => at.set(nextFocus(at(), FIELDS.length, false))}>
                {t("gallery.focus_trap.next")}
              </Button>
              <Button variant="outline" size="small" name="Close the trap" onPress={() => open.set(false)}>
                {t("gallery.focus_trap.close")}
              </Button>
            </View>
          </View>
        </If>
      </View>
    </Section>
  );
}
