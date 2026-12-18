import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import type { SelectItem } from "nsh/base";
import { Field } from "../../../ui/Field";
import { ComboboxField, SelectField, choice } from "../../../ui/Select";
import { Section } from "../../../ui/Layout";
import { Muted } from "../../../ui/Text";
import { sectionTitle } from "./navigator";

const LIMIT = 3;

export function limited(next: string[], limit: number): string[] {
  return next.slice(0, limit);
}

function chosenLine(picked: string[]): string {
  const chosen = t("gallery.pickers.chosen", { n: picked.length, limit: LIMIT, picked: picked.join(", ") });
  return picked.length === LIMIT ? chosen + t("gallery.pickers.limit_reached") : chosen;
}

function grouped(value: string, title: string, group: string): SelectItem {
  return { ...choice(value, title), group };
}

export function PickersMoreSection(): JSX.Element {
  const frameworks = signal<string[]>(["astro"]);
  const food = signal<string | null>(null);
  return (
    <Section title={sectionTitle("More pickers")}>
      <View class="flex-col gap-4">
        <Field label={t("gallery.pickers.frameworks")}>
          <ComboboxField
            name="Frameworks" multiple
            items={[
              choice("next", "Next.js"),
              choice("svelte", "SvelteKit"),
              choice("nuxt", "Nuxt.js"),
              choice("remix", "Remix"),
              choice("astro", "Astro"),
            ]}
            value={frameworks}
            onChange={(next: string[]) => frameworks.set(limited(next, LIMIT))}
            placeholder={t("gallery.pickers.frameworks_placeholder")}
          />
        </Field>
        <Muted>{chosenLine(frameworks())}</Muted>
        <Field label={t("gallery.pickers.groceries")}>
          <SelectField
            name="Groceries"
            items={[
              grouped("apples", t("gallery.pickers.apples"), t("gallery.pickers.group.fruits")),
              grouped("bananas", t("gallery.pickers.bananas"), t("gallery.pickers.group.fruits")),
              grouped("cherries", t("gallery.pickers.cherries"), t("gallery.pickers.group.fruits")),
              grouped("carrots", t("gallery.pickers.carrots"), t("gallery.pickers.group.vegetables")),
              grouped("broccoli", t("gallery.pickers.broccoli"), t("gallery.pickers.group.vegetables")),
              grouped("tea", t("gallery.pickers.tea"), t("gallery.pickers.group.beverages")),
              grouped("coffee", t("gallery.pickers.coffee"), t("gallery.pickers.group.beverages")),
            ]}
            value={food}
            onChange={(next: string | null) => food.set(next)}
            placeholder={t("gallery.pickers.pick_one")}
          />
        </Field>
        <Muted>{t("gallery.pickers.groceries_picked", { picked: food() ?? t("gallery.pickers.none") })}</Muted>
      </View>
    </Section>
  );
}
