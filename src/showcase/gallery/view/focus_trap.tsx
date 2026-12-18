import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Section } from "../../../ui/Layout";
import { Muted } from "../../../ui/Text";

export const FIELDS = ["Name", "Email", "Role"] as const;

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
        <Button variant="outline" size="small" name="Open the trapped dialog" onPress={() => open.set(true)}>
          {t("gallery.focus_trap.open")}
        </Button>
        <If when={open()}>
          <View class="gap-2 rounded-lg border border-border p-4">
            {FIELDS.map((name, index) => (
              <Button variant="ghost" size="small" name={name} onPress={() => at.set(index)}>
                {name}
              </Button>
            ))}
            <Muted>{t("gallery.focus_trap.focus", { field: FIELDS[at()] })}</Muted>
            <Button variant="primary" size="small" name="Next field" onPress={() => at.set(nextFocus(at(), FIELDS.length, false))}>
              {t("gallery.focus_trap.next")}
            </Button>
            <Button variant="outline" size="small" name="Close the trap" onPress={() => open.set(false)}>
              {t("gallery.focus_trap.close")}
            </Button>
          </View>
        </If>
      </View>
    </Section>
  );
}
