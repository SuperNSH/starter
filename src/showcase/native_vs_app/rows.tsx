import { platform, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Native, NativeButton, NativeCheckbox, NativeGlassBar, NativeGlassButton, NativePopup, NativeRadioGroup, NativeSegmented, NativeSwitch, NativeTabs } from "starter-native";
import { Button } from "../../ui/Button";
import { GlassBar, GlassButton } from "../../ui/GlassButton";
import { BOLD, ITALIC, LINK, SHARE, UNDERLINE } from "../../ui/Icons";
import { CheckboxRow, RadioGroupControl, SwitchRow } from "../../ui/Controls";
import { rippleRoom } from "../../ui/RippleRoom";
import { SelectField, choice } from "../../ui/Select";
import { Segmented } from "../../ui/Segmented";
import { TabBar } from "../../ui/Tabs";
import { Body } from "../../ui/Text";
import { Compare, OverPhoto } from "./compare";

const SHARE_SYMBOL = "square.and.arrow.up";
const BAR_SYMBOLS = ["bold", "italic", "underline", "link"];

function barLabels(): string[] {
  return [t("native_vs_app.bar.bold"), t("native_vs_app.bar.italic"), t("native_vs_app.bar.underline"), t("native_vs_app.bar.link")];
}

function sizeLabels(): string[] {
  return [t("native_vs_app.size.small"), t("native_vs_app.size.medium"), t("native_vs_app.size.large")];
}

function viewLabels(): string[] {
  return [t("native_vs_app.view.list"), t("native_vs_app.view.grid"), t("native_vs_app.view.board")];
}

function paneLabels(): string[] {
  return [t("native_vs_app.pane.general"), t("native_vs_app.pane.privacy"), t("native_vs_app.pane.advanced")];
}

function paneBodies(): string[] {
  return [t("native_vs_app.pane.general_body"), t("native_vs_app.pane.privacy_body"), t("native_vs_app.pane.advanced_body")];
}

function planLabels(): string[] {
  return [t("native_vs_app.plan.free"), t("native_vs_app.plan.pro"), t("native_vs_app.plan.team")];
}

export function GlassCompare(): JSX.Element {
  const last = signal(t("native_vs_app.none"));
  const press = (name: string) => () => last.set(name);
  const tool = (at: number) => last.set(barLabels()[at] ?? "?");
  const bar = () => [BOLD, ITALIC, UNDERLINE, LINK].map((svg, at) => ({ svg, name: barLabels()[at] ?? "" }));
  const app = (
    <OverPhoto>
      <View class="flex-col gap-3">
        <View class="flex-row gap-2">
          <GlassButton label={t("native_vs_app.share")} svg={SHARE} prominent onPress={press(t("native_vs_app.share"))} />
          <GlassButton label={t("native_vs_app.edit")} onPress={press(t("native_vs_app.edit"))} />
        </View>
        <GlassBar items={bar()} onPress={tool} />
        <GlassBar items={bar()} material="clear" onPress={tool} />
      </View>
    </OverPhoto>
  );
  const native = () => (
    <OverPhoto>
      <View class="flex-col gap-3">
        <View class="flex-row gap-2">
          <NativeGlassButton tint={token("primary")} title={t("native_vs_app.share")} symbol={SHARE_SYMBOL} prominent={true} onPress={press(t("native_vs_app.share"))} />
          <NativeGlassButton tint={token("primary")} title={t("native_vs_app.edit")} symbol="" prominent={false} onPress={press(t("native_vs_app.edit"))} />
        </View>
        <NativeGlassBar symbols={BAR_SYMBOLS} labels={barLabels()} clear={false} onChange={(e) => tool(e.index)} />
        <NativeGlassBar symbols={BAR_SYMBOLS} labels={barLabels()} clear={true} onChange={(e) => tool(e.index)} />
      </View>
    </OverPhoto>
  );
  return (
    <Compare
      starter="app"
      id="glass"
      title={t("native_vs_app.liquid_glass.title")}
      advice={t("native_vs_app.liquid_glass.advice")}
      app={app}
      native={native}
      readout={() => t("native_vs_app.last_pressed", { name: last() })}
    />
  );
}

export function ButtonCompare(): JSX.Element {
  const last = signal(t("native_vs_app.none"));
  const press = (name: string) => () => last.set(name);
  const phone = platform.os === "ios" || platform.os === "android";
  const size = phone ? "small" : "medium";
  const app = (
    <View class="flex-row flex-wrap gap-2">
      <Button variant="primary" size={size} onPress={press(t("native_vs_app.continue"))}>
        {t("native_vs_app.continue")}
      </Button>
      <Button variant="secondary" size={size} onPress={press(t("native_vs_app.send"))}>
        {t("native_vs_app.send")}
      </Button>
      <Button variant="outline" size={size} onPress={press(t("native_vs_app.later"))}>
        {t("native_vs_app.later")}
      </Button>
      <Button variant="ghost" size={size} onPress={press(t("native_vs_app.details"))}>
        {t("native_vs_app.details")}
      </Button>
    </View>
  );
  const native = () => (
    <View class="flex-row flex-wrap gap-2">
      <NativeButton tint={token("primary")} title={t("native_vs_app.continue")} variant="filled" onPress={press(t("native_vs_app.continue"))} />
      <NativeButton tint={token("primary")} title={t("native_vs_app.send")} variant="tinted" symbol={SHARE_SYMBOL} onPress={press(t("native_vs_app.send"))} />
      <NativeButton tint={token("primary")} title={t("native_vs_app.later")} variant="gray" onPress={press(t("native_vs_app.later"))} />
      <NativeButton tint={token("primary")} title={t("native_vs_app.details")} variant="plain" symbol="info.circle" onPress={press(t("native_vs_app.details"))} />
    </View>
  );
  return (
    <Compare
      starter="app"
      id="buttons"
      title={t("native_vs_app.buttons.title")}
      android
      advice={t("native_vs_app.buttons.advice")}
      app={app}
      native={native}
      readout={() => t("native_vs_app.last_pressed", { name: last() })}
    />
  );
}

export function SwitchCompare(): JSX.Element {
  const on = signal(true);
  return (
    <Compare
      starter="switch"
      id="switch"
      title={t("native_vs_app.switch.title")}
      android
      advice={t("native_vs_app.switch.advice")}
      app={<SwitchRow label={t("native_vs_app.wifi")} checked={on} native={false} testID="switch-app-wifi" />}
      native={() => <NativeSwitch style={rippleRoom("switch")} tint={token("primary")} on={on()} accessibilityLabel={t("native_vs_app.wifi")} role="switch" accessibilityState={{ checked: on() }} testID="native-switch-wifi" onChange={(e) => on.set(e.on)} />}
      readout={() => t("native_vs_app.readout.on", { value: String(on()) })}
    />
  );
}

export function CheckboxCompare(): JSX.Element {
  const on = signal(false);
  return (
    <Compare
      starter="checkbox"
      id="checkbox"
      title={t("native_vs_app.checkbox.title")}
      advice={t("native_vs_app.checkbox.advice")}
      app={<CheckboxRow label={t("native_vs_app.show_hidden")} checked={on} />}
      android
      native={() => <NativeCheckbox style={rippleRoom("checkbox")} tint={token("primary")} title={t("native_vs_app.show_hidden")} on={on()} onChange={(e) => on.set(e.on)} />}
      readout={() => t("native_vs_app.readout.checked", { value: String(on()) })}
    />
  );
}

export function RadioCompare(): JSX.Element {
  const sizes = sizeLabels();
  const size = signal(sizes[1]);
  return (
    <Compare
      starter="radio"
      id="radio"
      title={t("native_vs_app.radio_group.title")}
      advice={t("native_vs_app.radio_group.advice")}
      app={<RadioGroupControl native={false} options={sizes} value={size} />}
      systemHere={Native.onMacOs() || platform.os === "android"}
      native={() => <NativeRadioGroup style={rippleRoom("radio")} tint={token("primary")} items={sizes} selected={sizes.indexOf(size())} onChange={(e) => size.set(sizes[e.index])} />}
      readout={() => t("native_vs_app.readout.size", { value: size() })}
    />
  );
}

export function SegmentedCompare(): JSX.Element {
  const views = viewLabels();
  const at = signal(0);
  return (
    <Compare
      starter="segmented"
      id="segmented"
      title={t("native_vs_app.segmented_control.title")}
      advice={t("native_vs_app.segmented_control.advice")}
      app={<Segmented native={false} options={views.map((view) => ({ value: view, label: view }))} selected={() => views[at()]} onSelect={(view) => at.set(views.indexOf(view))} />}
      native={() => <NativeSegmented tint={token("primary")} items={views} selected={at()} onChange={(e) => at.set(e.index)} />}
      readout={() => t("native_vs_app.readout.view", { value: views[at()] ?? t("native_vs_app.none") })}
    />
  );
}

export function TabsCompare(): JSX.Element {
  const panes = paneLabels();
  const bodies = paneBodies();
  const at = signal(0);
  const app = (
    <View class="flex-col gap-2">
      <TabBar selected={at} labels={panes} onSelect={(next) => at.set(next)} />
      <View class="p-3">
        <Body>{bodies[at()] ?? ""}</Body>
      </View>
    </View>
  );
  return (
    <Compare
      starter="app"
      id="tabs"
      title={t("native_vs_app.tabs.title")}
      advice={t("native_vs_app.tabs.advice")}
      app={app}
      systemHere={Native.onMacOs()}
      native={() => <NativeTabs items={panes} bodies={bodies} selected={at()} onChange={(e) => at.set(e.index)} />}
      readout={() => t("native_vs_app.readout.pane", { value: panes[at()] ?? t("native_vs_app.none") })}
    />
  );
}

export function PopupCompare(): JSX.Element {
  const plans = planLabels();
  const plan = signal<string | null>(plans[1]);
  return (
    <Compare
      starter="select"
      id="select"
      title={t("native_vs_app.pop_up_select.title")}
      android
      advice={t("native_vs_app.pop_up_select.advice")}
      app={
        <SelectField
          native={false}
          name={t("native_vs_app.plan.label")}
          items={plans.map((p) => choice(p, p))}
          value={plan}
          onChange={(next) => plan.set(next)}
          placeholder={t("native_vs_app.plan.choose")}
        />
      }
      native={() => (
        <NativePopup tint={token("primary")}
          items={plans}
          selected={plans.indexOf(plan() ?? "")}
          accessibilityLabel={t("native_vs_app.plan.label")}
          onChange={(e) => plan.set(plans[e.index])}
        />
      )}
      readout={() => t("native_vs_app.readout.plan", { value: plan() ?? "" })}
    />
  );
}
