import { Image, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { NumericField, TextFieldFrame } from "../../../ui/Field";
import { Label, Muted } from "../../../ui/Text";
import { KeyCombo } from "../../../ui/Keycap";
import { SEARCH, svgUri } from "../../../ui/Icons";
import { Section } from "../../../ui/Layout";
import { Muted as MutedText } from "../../../ui/Text";
import { stepper } from "./stepper";
import * as design from "../../../ui/Design";

function InputGroup(props: { prefix?: JSX.Element; children: JSX.Element; suffix?: JSX.Element }): JSX.Element {
  const addon = (content: JSX.Element, side: "prefix" | "suffix") => (
    <View class={side === "prefix" ? "self-stretch justify-center border-r border-border bg-muted px-3" : "self-stretch justify-center border-l border-border bg-muted px-3"}>
      {content}
    </View>
  );
  return (
    <View class="flex-row items-center overflow-hidden rounded-(--radius-control) border border-input bg-background">
      {props.prefix ? addon(props.prefix, "prefix") : null}
      {props.children}
      {props.suffix ? addon(props.suffix, "suffix") : null}
    </View>
  );
}

export function InputGroupsSection(): JSX.Element {
  const site = signal("nsh.dev");
  const amount = signal("12.50");
  const query = signal("");
  const secret = signal("hunter2");
  const shown = signal(false);
  const copied = signal(0);
  const step = signal(1);
  return (
    <Section title={t("gallery.input_groups.title")}>
      <View class="flex-col gap-3">
        <View class="gap-2">
          <Label>{t("gallery.input_groups.input_group")}</Label>
          <View class="flex-col gap-3">
            <InputGroup prefix={<MutedText>https://</MutedText>} suffix={<MutedText>.com</MutedText>}>
              <TextFieldFrame
                value={site()}
                onChange={(event) => site.set(event.value)}
                placeholder="example.com"
                testID="group-site"
                style={{ flex: 1, borderWidth: 0, borderRadius: 0 }}
              />
            </InputGroup>
            <InputGroup prefix={<MutedText>$</MutedText>} suffix={<MutedText>USD</MutedText>}>
              <NumericField
                value={amount()}
                onChange={(next: string) => amount.set(next)}
                placeholder="0.00"
                style={{ flex: 1, borderWidth: 0, borderRadius: 0 }}
              />
            </InputGroup>
            <InputGroup prefix={<Image src={svgUri(SEARCH)} style={{ width: design.showcase.icon.regular, height: design.showcase.icon.regular, tintColor: token("muted-foreground") }} />} suffix={<KeyCombo label="⌘K" muted />}>
              <TextFieldFrame
                value={query()}
                onChange={(event) => query.set(event.value)}
                placeholder={t("gallery.input_groups.search")}
                style={{ flex: 1, borderWidth: 0, borderRadius: 0 }}
              />
            </InputGroup>
            <InputGroup
              suffix={
                <Button variant="ghost" size="small" name="Show or hide the password" onPress={() => shown.update((on) => !on)}>
                  {t(shown() ? "gallery.input_groups.hide" : "gallery.input_groups.show")}
                </Button>
              }
            >
              <TextFieldFrame
                value={secret()}
                onChange={(event) => secret.set(event.value)}
                placeholder={t("gallery.input_groups.password")}
                masked={!shown()}
                style={{ flex: 1, borderWidth: 0, borderRadius: 0 }}
              />
            </InputGroup>
            <InputGroup
              prefix={<MutedText>{t("gallery.input_groups.api_key")}</MutedText>}
              suffix={
                <Button variant="ghost" size="small" name="Copy the key" onPress={() => copied.update((n) => n + 1)}>
                  {t("gallery.input_groups.copy")}
                </Button>
              }
            >
              <TextFieldFrame
                value="nsh_live_3f9a"
                onChange={() => {}}
                readonly
                placeholder={t("gallery.input_groups.key")}
                style={{ flex: 1, borderWidth: 0, borderRadius: 0 }}
              />
            </InputGroup>
          </View>
        </View>
        <Muted>
          {t("gallery.input_groups.status", {
            site: site(),
            amount: amount(),
            copied: copied(),
            password: t(shown() ? "gallery.input_groups.shown" : "gallery.input_groups.hidden"),
          })}
        </Muted>
        <View class="gap-2">
          <Label>{t("gallery.input_groups.stepper")}</Label>
          <View class="flex-col gap-3">
            {stepper(step, false)}
            {stepper(step, true)}
          </View>
        </View>
      </View>
    </Section>
  );
}
