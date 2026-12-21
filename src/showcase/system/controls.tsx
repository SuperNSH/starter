import { reduceMotion, Text, View } from "nsh";
import type { JSX } from "nsh";
import { Slider } from "nsh/base";
import { t } from "nsh/i18n";
import { dark } from "../../store/appearance";
import { ProgressControl, SwitchRow } from "../../ui/Controls";
import { Badge, Card, Divider } from "../../ui/Layout";
import { Muted } from "../../ui/Text";
import { CapabilityBadge } from "./badge";
import { BluetoothRow, FocusRow } from "./gated";
import { onOff, Row } from "./row";
import { batteryLine, SUPPORTED, volumeLine, words, type Control, type Op, type SystemState } from "./source";
import type { SystemModel } from "./state";

function LevelSlider(props: { name: string; value: number; onChange: (value: number) => void }): JSX.Element {
  return (
    <Slider
      value={props.value}
      onChange={(e) => props.onChange(typeof e.value === "number" ? e.value : e.value[0])}
      min={0}
      max={100}
      step={1}
      accessibilityLabel={props.name}
      class="rounded-full"
      trackClass="h-6 justify-center"
      indicatorClass="h-1.5 rounded-full bg-foreground/15"
      rangeClass="h-1.5 rounded-full bg-primary"
      thumbClass="rounded-full bg-background border-2 border-primary shadow-sm"
      thumbStyle={{ width: 18, height: 18 }}
    />
  );
}

interface ToggleRowProps {
  sys: SystemModel;
  title: string;
  control: Control;
  readoutId: string;
  read: (s: SystemState) => boolean;
  op: (on: boolean) => Op;
}

function ToggleRow(props: ToggleRowProps): JSX.Element {
  return (
    <Row
      title={props.title}
      capability={props.sys.source.capability(props.control)}
      readoutId={props.readoutId}
      readout={() => onOff(props.read(props.sys.state()))}
    >
      <SwitchRow
        label={props.title}
        name={props.title}
        checked={() => props.read(props.sys.state())}
        onChange={(on) => props.sys.apply(props.op(on))}
      />
    </Row>
  );
}

function sourceWords(name: string): string {
  return name === "Simulated" ? t("system.capability.simulated") : name;
}

export function ControlsPanel(props: { sys: SystemModel }): JSX.Element {
  const sys = props.sys;
  const batteryCapability = sys.source.capability("battery");
  const brightnessHint = sys.source.hint("brightness");
  const sourceTone = sys.source.name() === "Simulated" ? "warning" : "success";
  return (
    <Card>
      <View class="flex-row items-center gap-2">
        <Text class="text-sm text-muted-foreground">{t("system.controls.source")}</Text>
        <Badge tone={sourceTone}>{sourceWords(sys.source.name())}</Badge>
      </View>
      <Row
        title="system.controls.battery"
        capability={batteryCapability}
        readoutId="system-battery"
        readout={() => batteryLine(sys.state())}
      >
        <View class="flex-col gap-2">
          <ProgressControl testID="system-battery-bar" value={sys.state().battery} />
          {batteryCapability.kind === "simulated" ? (
            <SwitchRow
              label={t("system.controls.plugged_in")}
              name="Plugged in"
              checked={() => sys.state().charging}
              onChange={(on) => sys.apply({ kind: "charging", on })}
            />
          ) : (
            <Muted>{t("system.controls.adapter_note")}</Muted>
          )}
        </View>
      </Row>
      <Row
        title="system.controls.volume"
        capability={sys.source.capability("volume")}
        readoutId="system-volume"
        readout={() => volumeLine(sys.state())}
      >
        <View class="flex-col gap-2">
          <LevelSlider
            name="Volume"
            value={sys.state().volume}
            onChange={(level) => sys.apply({ kind: "volume", level })}
          />
          <SwitchRow
            label={t("system.controls.mute")}
            name="Mute"
            checked={() => sys.state().muted}
            onChange={(on) => sys.apply({ kind: "muted", on })}
          />
        </View>
      </Row>
      <Row
        title="system.controls.brightness"
        capability={sys.source.capability("brightness")}
        flag={brightnessHint === null ? null : "system.controls.private_api"}
        readoutId="system-brightness"
        readout={() => `${Math.round(sys.state().brightness)}%`}
      >
        <View class="flex-col gap-2">
          <LevelSlider
            name="Brightness"
            value={sys.state().brightness}
            onChange={(level) => sys.apply({ kind: "brightness", level })}
          />
          {brightnessHint === null ? null : <Muted>{words(brightnessHint)}</Muted>}
        </View>
      </Row>
      <Divider />
      <ToggleRow
        sys={sys}
        title="Wi-Fi"
        control="wifi"
        readoutId="system-wifi"
        read={(s) => s.wifi}
        op={(on) => ({ kind: "wifi", on })}
      />
      <BluetoothRow sys={sys} />
      <FocusRow sys={sys} />
      <Divider />
      <Row
        title="system.controls.low_power"
        capability={sys.source.capability("lowPower")}
        readoutId="system-low-power"
        readout={() => onOff(sys.state().lowPower)}
      >
        <Muted>{t("system.controls.low_power_note")}</Muted>
      </Row>
      <Row
        title="system.controls.appearance"
        capability={SUPPORTED}
        readoutId="system-appearance"
        readout={() => (dark() ? t("system.controls.dark") : t("system.controls.light"))}
      >
        <Muted>{t("system.controls.appearance_note")}</Muted>
      </Row>
      <Row
        title="system.controls.reduce_motion"
        capability={SUPPORTED}
        readoutId="system-reduce-motion"
        readout={() => onOff(reduceMotion())}
      >
        <Muted>{t("system.controls.reduce_motion_note")}</Muted>
      </Row>
    </Card>
  );
}
