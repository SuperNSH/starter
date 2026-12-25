import { reduceMotion, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { dark } from "../../store/appearance";
import { FieldGrid } from "../../ui/Columns";
import { ProgressControl, SwitchRow } from "../../ui/Controls";
import { Badge, Card, Divider } from "../../ui/Layout";
import { SliderControl } from "../../ui/Slider";
import { Caption, Muted } from "../../ui/Text";
import { BluetoothRow, FocusRow } from "./gated";
import { onOff, Row } from "./row";
import { batteryLine, SUPPORTED, volumeLine, words, type Control, type Op, type SystemState } from "./source";
import type { SystemModel } from "./state";
import * as design from "../../ui/Design";

function LevelSlider(props: { name: string; value: number; onChange: (value: number) => void }): JSX.Element {
  return <SliderControl name={props.name} value={() => props.value} onChange={props.onChange} min={0} max={100} />;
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
        <Muted>{t("system.controls.source")}</Muted>
        <Badge tone={sourceTone}>{sourceWords(sys.source.name())}</Badge>
      </View>
      <FieldGrid>
        <Row
          title="system.controls.battery"
          capability={batteryCapability}
          readoutId="system-battery"
          readout={() => batteryLine(sys.state())}
        >
          <View class="flex-col gap-2">
            <View class="w-full" style={{ maxWidth: design.layout.fieldMax }}>
            <ProgressControl testID="system-battery-bar" value={sys.state().battery} />
          </View>
            {batteryCapability.kind === "simulated" ? (
              <SwitchRow
                label={t("system.controls.plugged_in")}
                checked={() => sys.state().charging}
                onChange={(on) => sys.apply({ kind: "charging", on })}
              />
            ) : (
              <Caption>{t("system.controls.adapter_note")}</Caption>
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
              name={t("system.controls.volume")}
              value={sys.state().volume}
              onChange={(level) => sys.apply({ kind: "volume", level })}
            />
            <SwitchRow
              label={t("system.controls.mute")}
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
              name={t("system.controls.brightness")}
              value={sys.state().brightness}
              onChange={(level) => sys.apply({ kind: "brightness", level })}
            />
            {brightnessHint === null ? null : <Caption>{words(brightnessHint)}</Caption>}
          </View>
        </Row>
      </FieldGrid>
      <Divider />
      <FieldGrid>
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
      </FieldGrid>
      <Divider />
      <FieldGrid>
        <Row
          title="system.controls.low_power"
          capability={sys.source.capability("lowPower")}
          readoutId="system-low-power"
          readout={() => onOff(sys.state().lowPower)}
        >
          <Caption>{t("system.controls.low_power_note")}</Caption>
        </Row>
        <Row
          title="system.controls.appearance"
          capability={SUPPORTED}
          readoutId="system-appearance"
          readout={() => (dark() ? t("system.controls.dark") : t("system.controls.light"))}
        />
        <Row
          title="system.controls.reduce_motion"
          capability={SUPPORTED}
          readoutId="system-reduce-motion"
          readout={() => onOff(reduceMotion())}
        />
      </FieldGrid>
    </Card>
  );
}
