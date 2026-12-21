import { platform, signal, token, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { Native, NativeButton, NativeSegmented, NativeSwitch } from "starter-native";
import { t } from "nsh/i18n";
import { Button, IconSvgButton } from "../../../ui/Button";
import { ELLIPSIS, PLUS } from "../../../ui/Icons";
import { Field } from "../../../ui/Field";
import { ComboboxField, SelectField, choice } from "../../../ui/Select";
import { SwitchRow } from "../../../ui/Controls";
import { Badge, Divider, Section, Skeleton, SkeletonOf } from "../../../ui/Layout";
import { Body, Code, Label, Muted, SectionTitle, Title } from "../../../ui/Text";
import { TabBar } from "../../../ui/Tabs";
import { rippleRoom } from "../../../ui/RippleRoom";

const RANGES = ["gallery.native.day", "gallery.native.week", "gallery.native.month"] as const;

export function ChoicesSection(): JSX.Element {
  const fruit = signal<string | null>(null);
  const tags = signal<string[]>([]);
  return (
    <Section title={t("gallery.choices.title")}>
      <View class="flex-col gap-4">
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
        <Muted>
          {t("gallery.choices.summary", { fruit: fruit() ?? t("gallery.pickers.none"), tags: tags().join(", ") || t("gallery.pickers.none") })}
        </Muted>
      </View>
    </Section>
  );
}

type NativeProps = {
  press: () => void;
  airplane: Signal<boolean>;
  range: Signal<number>;
};

function NativeControls(props: NativeProps): JSX.Element {
  return (
    <View class="flex-col gap-3">
      <View class="flex-row flex-wrap items-center gap-2">
        <NativeButton tint={token("primary")} title={t("gallery.native.continue")} variant="filled" onPress={props.press} />
        <NativeButton tint={token("primary")} title={t("gallery.native.send")} variant="tinted" onPress={props.press} />
        <NativeButton tint={token("primary")} title={t("gallery.native.later")} variant="gray" onPress={props.press} />
        <NativeButton tint={token("primary")} title={t("gallery.native.glass")} variant="glass" onPress={props.press} />
        <NativeButton tint={token("primary")} title={t("gallery.native.details")} variant="plain" onPress={props.press} />
      </View>
      <View class="flex-row items-center gap-3">
        <Body>{t("gallery.native.airplane")}</Body>
        <NativeSwitch style={rippleRoom("switch")} tint={token("primary")} on={props.airplane()} onChange={(event) => props.airplane.set(event.on)} />
      </View>
      <NativeSegmented
        tint={token("primary")}
        items={RANGES.map((key) => t(key))}
        selected={props.range()}
        onChange={(event) => props.range.set(event.index)}
      />
    </View>
  );
}

function AppControls(props: NativeProps): JSX.Element {
  return (
    <View class="flex-col gap-3">
      <View class="flex-row flex-wrap gap-2">
        <Button variant="primary" name={t("gallery.native.continue")} onPress={props.press}>{t("gallery.native.continue")}</Button>
        <Button variant="secondary" name={t("gallery.native.send")} onPress={props.press}>{t("gallery.native.send")}</Button>
        <Button variant="secondary" name={t("gallery.native.later")} onPress={props.press}>{t("gallery.native.later")}</Button>
        <Button variant="outline" name={t("gallery.native.glass")} onPress={props.press}>{t("gallery.native.glass")}</Button>
        <Button variant="ghost" name={t("gallery.native.details")} onPress={props.press}>{t("gallery.native.details")}</Button>
      </View>
      <SwitchRow
        label={t("gallery.native.airplane")}
        name="Airplane mode"
        checked={props.airplane}
        onChange={(next: boolean) => props.airplane.set(next)}
      />
      <TabBar labels={RANGES.map((key) => t(key))} selected={props.range} onSelect={(at) => props.range.set(at)} />
    </View>
  );
}

export function NativeSection(): JSX.Element {
  const presses = signal(0);
  const airplane = signal(false);
  const range = signal(1);
  const press = () => presses.update((n) => n + 1);
  const native = (platform.os === "macos" && Native.onMacOs()) || (platform.os === "ios" && Native.onIos());
  const props: NativeProps = { press, airplane, range };
  return (
    <Section title={t("gallery.native.title")}>
      <View class="flex-col gap-4">
        <Muted>{t(native ? "gallery.native.note_system" : "gallery.native.note_app")}</Muted>
        {native ? <NativeControls {...props} /> : <AppControls {...props} />}
        <Muted>{t("gallery.native.presses", { count: presses() })}</Muted>
        <Muted>
          {t("gallery.native.status", {
            state: airplane() ? t("gallery.native.on") : t("gallery.native.off"),
            range: t(RANGES[range()]),
          })}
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
        <Button variant="primary" class="self-start" disabled onPress={noop}>{t("gallery.buttons.disabled")}</Button>
        <View class="flex-col gap-2">
          <Button variant="outline" size="small" class="self-start" onPress={() => disabled.set(false)}>
            {t("gallery.buttons.enable_delete")}
          </Button>
          <Button variant="danger" class="self-start" disabled={disabled()} onPress={noop}>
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
        <Label>{t("gallery.text.field_label")}</Label>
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
