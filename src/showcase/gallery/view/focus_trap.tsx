import { signal, View } from "nsh";
import type { InputRef, JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { DialogCard } from "../../../ui/Dialog";
import { Field, TextField } from "../../../ui/Field";
import { Section } from "../../../ui/Layout";
import { Muted } from "../../../ui/Text";

export const FIELDS = [
  { name: "Name", key: "gallery.focus_trap.name" },
  { name: "Email", key: "gallery.focus_trap.email" },
  { name: "Role", key: "gallery.focus_trap.role" },
] as const;

type Stop = (typeof FIELDS)[number]["key"] | "gallery.focus_trap.close" | "gallery.focus_trap.next";

export function nextFocus(current: number, count: number, backward: boolean): number {
  if (count === 0) return 0;
  return backward ? (current - 1 + count) % count : (current + 1) % count;
}

export function FocusTrapSection(): JSX.Element {
  const open = signal(false);
  const stop = signal<Stop>(FIELDS[0].key);
  let at = 0;
  const texts = signal<string[]>(FIELDS.map(() => ""));
  const inputs: (InputRef | null)[] = FIELDS.map(() => null);
  const enter = (field: number) => {
    at = field;
    stop.set(FIELDS[field].key);
  };
  const show = () => {
    enter(0);
    open.set(true);
  };
  const advance = () => {
    enter(nextFocus(at, FIELDS.length, false));
    inputs[at]?.focus();
  };
  return (
    <Section title={t("gallery.focus_trap.title")}>
      <Button variant="outline" size="small" class="self-start" name="Open the trapped dialog" onPress={show}>
        {t("gallery.focus_trap.open")}
      </Button>
      <DialogCard
        open={open}
        title={t("gallery.focus_trap.title")}
        onCancel={() => open.set(false)}
        body={
          <View class="flex-col gap-4">
            {FIELDS.map((field, index) => (
              <Field label={t(field.key)}>
                <TextField
                  ref={(node: InputRef) => {
                    inputs[index] = node;
                  }}
                  accessibilityLabel={t(field.key)}
                  value={texts()[index]}
                  onChange={(text) => texts.update((all) => all.with(index, text))}
                  onFocus={() => enter(index)}
                />
              </Field>
            ))}
            <Muted>{t("gallery.focus_trap.focus", { field: t(stop()) })}</Muted>
          </View>
        }
        actions={
          <View class="flex-row justify-end gap-2">
            <Button variant="outline" size="small" name="Close the trap" onFocusIn={() => stop.set("gallery.focus_trap.close")} onPress={() => open.set(false)}>
              {t("gallery.focus_trap.close")}
            </Button>
            <Button variant="primary" size="small" name="Next field" onFocusIn={() => stop.set("gallery.focus_trap.next")} onPress={advance}>
              {t("gallery.focus_trap.next")}
            </Button>
          </View>
        }
      />
    </Section>
  );
}
