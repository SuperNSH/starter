import { Clipboard, Image, keymap, signal, token, View } from "nsh";
import type { InputStyle, JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button, focusRing } from "../../../ui/Button";
import { fieldSurface, TextFieldFrame } from "../../../ui/Field";
import type { TextFieldFrameProps } from "../../../ui/Field";
import { Label, Muted } from "../../../ui/Text";
import { KeyCombo } from "../../../ui/Keycap";
import { SEARCH, svgUri } from "../../../ui/Icons";
import { fitColumns } from "../../../ui/Columns";
import { Section } from "../../../ui/Layout";
import { stepper } from "./stepper";
import * as design from "../../../ui/Design";

const API_KEY = "nsh_live_3f9a";
const INSIDE: InputStyle = { flex: 1, maxWidth: "100%", backgroundColor: "transparent", borderWidth: 0, borderRadius: 0, boxShadow: [] };

function GroupInput(props: TextFieldFrameProps): JSX.Element {
  return <TextFieldFrame {...props} style={INSIDE} focusStyle={{ outlineWidth: 0 }} />;
}

function InputGroup(props: { prefix?: JSX.Element; children: JSX.Element; suffix?: JSX.Element }): JSX.Element {
  const addon = (content: JSX.Element, side: "prefix" | "suffix") => (
    <View class={side === "prefix" ? "self-stretch justify-center border-r border-border px-3" : "self-stretch justify-center border-l border-border px-3"}>
      {content}
    </View>
  );
  return (
    <View class="flex-row items-center" style={fieldSurface()} focusWithinStyle={focusRing()}>
      {props.prefix ? addon(props.prefix, "prefix") : null}
      {props.children}
      {props.suffix ? addon(props.suffix, "suffix") : null}
    </View>
  );
}

export function InputGroupsSection(): JSX.Element {
  const site = signal("nsh");
  const amount = signal("12.50");
  const query = signal("");
  const secret = signal("hunter2");
  const shown = signal(false);
  const copied = signal(0);
  const step = signal(1);
  const copy = () => {
    void Clipboard.writeText(API_KEY);
    copied.update((n) => n + 1);
  };
  return (
    <Section title={t("gallery.input_groups.title")}>
      <View class="flex-col gap-3">
        <View class="gap-2">
          <Label>{t("gallery.input_groups.input_group")}</Label>
          <View class="w-full" style={{ display: "grid", gridTemplateColumns: fitColumns(280), gap: design.space.md }}>
            <InputGroup prefix={<Muted>https://</Muted>} suffix={<Muted>.com</Muted>}>
              <GroupInput
                value={site()}
                onChange={(event) => site.set(event.value)}
                placeholder="example"
                testID="group-site"
              />
            </InputGroup>
            <InputGroup prefix={<Muted>$</Muted>} suffix={<Muted>USD</Muted>}>
              <GroupInput
                value={amount()}
                onChange={(event) => amount.set(event.value)}
                keyboardType="numeric"
                placeholder="0.00"
              />
            </InputGroup>
            <InputGroup prefix={<Image src={svgUri(SEARCH)} style={{ width: design.icon.medium, height: design.icon.medium, tintColor: token("muted-foreground") }} />} suffix={<KeyCombo label={keymap.label("mod+k")} muted />}>
              <GroupInput
                value={query()}
                onChange={(event) => query.set(event.value)}
                placeholder={t("gallery.input_groups.search")}
              />
            </InputGroup>
            <InputGroup
              suffix={
                <Button variant="ghost" size="small" name="Show or hide the password" onPress={() => shown.update((on) => !on)}>
                  {t(shown() ? "gallery.input_groups.hide" : "gallery.input_groups.show")}
                </Button>
              }
            >
              <GroupInput
                value={secret()}
                onChange={(event) => secret.set(event.value)}
                placeholder={t("gallery.input_groups.password")}
                masked={!shown()}
              />
            </InputGroup>
            <InputGroup
              prefix={<Muted>{t("gallery.input_groups.api_key")}</Muted>}
              suffix={
                <Button variant="ghost" size="small" name="Copy the key" onPress={copy}>
                  {t("gallery.input_groups.copy")}
                </Button>
              }
            >
              <GroupInput
                value={API_KEY}
                readonly
                placeholder={t("gallery.input_groups.key")}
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
          <View class="flex-row flex-wrap items-start gap-8">
            <View class="flex-1 min-w-[240px]">{stepper(step, false)}</View>
            <View class="flex-1 min-w-[240px]">{stepper(step, true)}</View>
          </View>
        </View>
      </View>
    </Section>
  );
}
