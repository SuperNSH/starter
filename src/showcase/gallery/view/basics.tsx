import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button, IconSvgButton } from "../../../ui/Button";
import { GlassIconButton } from "../../../ui/GlassButton";
import { ELLIPSIS, PLUS } from "../../../ui/Icons";
import { Field } from "../../../ui/Field";
import { FieldGrid } from "../../../ui/Columns";
import { ComboboxField, SelectField, choice } from "../../../ui/Select";
import { Badge, Divider, Section, Skeleton, SkeletonOf } from "../../../ui/Layout";
import { Body, Caption, Code, HeaderTitle, Label, Muted, RowLabel, SectionTitle, Title } from "../../../ui/Text";

export function ChoicesSection(): JSX.Element {
  const fruit = signal<string | null>(null);
  const tags = signal<string[]>([]);
  return (
    <Section title={t("gallery.choices.title")}>
      <View class="flex-col gap-4">
        <FieldGrid>
        <Field label={t("gallery.choices.fruit")}>
          <SelectField
            name="Fruit"
            items={[
              choice("apple", t("gallery.choices.apple")),
              choice("kiwi", t("gallery.choices.kiwi")),
              choice("pear", t("gallery.choices.pear")),
            ]}
            value={fruit}
            onChange={(next: string | null) => fruit.set(next)}
            placeholder={t("gallery.choices.pick_fruit")}
          />
        </Field>
        <Field label={t("gallery.choices.tags")}>
          <ComboboxField
            name="Tags"
            items={[choice("rust", "Rust"), choice("swift", "Swift"), choice("kotlin", "Kotlin")]}
            value={tags}
            onChange={(next: string[]) => tags.set(next)}
            placeholder={t("gallery.choices.type_to_tag")}
          />
        </Field>
        </FieldGrid>
        <Muted>
          {t("gallery.choices.summary", { fruit: fruit() ?? t("gallery.pickers.none"), tags: tags().join(", ") || t("gallery.pickers.none") })}
        </Muted>
      </View>
    </Section>
  );
}

export function ButtonsSection(): JSX.Element {
  const pressed = signal(0);
  const disabled = signal(true);
  const noop = () => {};
  return (
    <Section title={t("gallery.buttons.title")}>
      <View class="flex-col gap-4">
        <View class="flex-row flex-wrap gap-2">
          <Button variant="primary" onPress={() => pressed.update((n) => n + 1)}>{t("gallery.buttons.primary")}</Button>
          <Button variant="secondary" onPress={noop}>{t("gallery.buttons.secondary")}</Button>
          <Button variant="outline" onPress={noop}>{t("gallery.buttons.outline")}</Button>
          <Button variant="ghost" onPress={noop}>{t("gallery.buttons.ghost")}</Button>
          <Button variant="danger" onPress={noop}>{t("gallery.buttons.danger")}</Button>
        </View>
        <View class="flex-row flex-wrap items-center gap-2">
          <Button variant="outline" size="small" onPress={noop}>{t("gallery.buttons.small")}</Button>
          <Button variant="primary" size="large" onPress={noop}>{t("gallery.buttons.large")}</Button>
          <IconSvgButton svg={PLUS} name="Add" onPress={noop} />
          <IconSvgButton svg={ELLIPSIS} name="More actions" onPress={noop} />
          <IconSvgButton svg={PLUS} name="Disabled add" disabled onPress={noop} />
        </View>
        <View class="flex-row flex-wrap items-center gap-2">
          <GlassIconButton svg={PLUS} name="New item" onPress={noop} />
          <GlassIconButton size="small" svg={PLUS} name="New item, small" onPress={noop} />
          <GlassIconButton size="small" svg={ELLIPSIS} name="Disabled, small" disabled onPress={noop} />
        </View>
        <View class="flex-row flex-wrap items-center gap-2" testID="gallery-button-states">
          <Button variant="primary" disabled onPress={noop}>{t("gallery.buttons.disabled")}</Button>
          <Button variant="outline" size="small" onPress={() => disabled.set(false)}>
            {t("gallery.buttons.enable_delete")}
          </Button>
          <Button variant="danger" disabled={disabled()} onPress={noop}>
            {t("gallery.buttons.delete_account")}
          </Button>
        </View>
        <Muted>{t("gallery.buttons.pressed", { count: pressed() })}</Muted>
      </View>
    </Section>
  );
}

export function TextSection(): JSX.Element {
  return (
    <Section title={t("gallery.text.title")}>
      <View class="flex-col gap-2">
        <Title>{t("gallery.text.sample_title")}</Title>
        <SectionTitle>{t("gallery.text.section_title")}</SectionTitle>
        <Body>{t("gallery.text.body")}</Body>
        <Muted>{t("gallery.text.secondary")}</Muted>
        <HeaderTitle>{t("gallery.text.header_title")}</HeaderTitle>
        <RowLabel>{t("gallery.text.row_label")}</RowLabel>
        <Label>{t("gallery.text.field_label")}</Label>
        <Caption>{t("gallery.text.caption")}</Caption>
        <View class="flex-row flex-wrap items-center gap-2">
          <Code>nsh_base::button</Code>
          <Badge tone="neutral">{t("gallery.text.badge_default")}</Badge>
          <Badge tone="success">{t("gallery.text.badge_new")}</Badge>
          <Badge tone="warning">{t("gallery.text.badge_beta")}</Badge>
          <Badge tone="info">{t("gallery.text.badge_info")}</Badge>
          <Badge tone="danger">{t("gallery.text.badge_broken")}</Badge>
        </View>
        <Divider />
        <Skeleton />
        <SkeletonOf height={56} />
      </View>
    </Section>
  );
}
