import { View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { SwitchRow } from "../../ui/Controls";
import { Body, Caption } from "../../ui/Text";
import { onOff, Row } from "./row";
import { type Capability, type Device, type Op } from "./source";
import type { SystemModel } from "./state";

type Gate = "bluetooth" | "dnd";

function isOn(sys: SystemModel, gate: Gate): boolean {
  return gate === "bluetooth" ? sys.state().bluetooth : sys.state().dnd;
}

function opFor(gate: Gate, on: boolean): Op {
  return gate === "bluetooth" ? { kind: "bluetooth", on } : { kind: "dnd", on };
}

function gatedCapability(sys: SystemModel, gate: Gate): Capability {
  return gate === "bluetooth" ? sys.gated().bluetooth : sys.gated().dnd;
}

function GateBody(props: { sys: SystemModel; gate: Gate }): JSX.Element {
  const capability = (): Capability => gatedCapability(props.sys, props.gate);
  if (props.gate === "bluetooth") {
    return capability().kind === "ask" ? (
      <View class="flex-col items-start gap-2">
        <Button variant="outline" size="small" name={t("system.bluetooth.ask")} onPress={() => props.sys.allow("bluetooth")}>
          {t("system.bluetooth.ask")}
        </Button>
        <Caption>{t("system.bluetooth.why_ask")}</Caption>
      </View>
    ) : capability().kind === "simulated" ? (
      <SwitchRow
        label={t("system.bluetooth.title")}
        checked={() => isOn(props.sys, "bluetooth")}
        onChange={(on) => props.sys.apply(opFor("bluetooth", on))}
      />
    ) : (
      <Caption>{t("system.bluetooth.read_only")}</Caption>
    );
  }
  return capability().kind === "ask" ? (
    <View class="flex-col items-start gap-2">
      <Button variant="outline" size="small" name={t("system.dnd.ask")} onPress={() => props.sys.allow("dnd")}>
        {t("system.dnd.ask")}
      </Button>
      <Caption>{t("system.dnd.why_ask")}</Caption>
    </View>
  ) : capability().kind === "simulated" ? (
    <SwitchRow
      label={t("system.dnd.title")}
      checked={() => isOn(props.sys, "dnd")}
      onChange={(on) => props.sys.apply(opFor("dnd", on))}
    />
  ) : (
    <Caption>{t("system.dnd.read_only")}</Caption>
  );
}

function GateRow(props: { sys: SystemModel; gate: Gate }): JSX.Element {
  const capability = (): Capability => gatedCapability(props.sys, props.gate);
  const readout = (): string => {
    if (capability().kind === "ask") return t("system.not_read");
    return onOff(isOn(props.sys, props.gate));
  };
  return (
    <Row
      title={props.gate === "bluetooth" ? "system.bluetooth.title" : "system.dnd.title"}
      capability={capability()}
      readoutId={props.gate === "bluetooth" ? "system-bluetooth" : "system-dnd"}
      readout={readout}
    >
      <GateBody sys={props.sys} gate={props.gate} />
    </Row>
  );
}

function PairedList(props: { sys: SystemModel }): JSX.Element {
  const devices = (): readonly Device[] => props.sys.gated().paired;
  return (
    <View>
      {devices().length === 0 ? null : (
        <View testID="system-bluetooth-devices" class="flex-col gap-1 pl-3">
          {devices().map((device) => (
            <View class="flex-row items-center gap-2">
              <Body>{device.name}</Body>
              <View class="flex-1" />
              <Caption>{device.connected ? t("system.bluetooth.connected") : t("system.bluetooth.not_connected")}</Caption>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function BluetoothRow(props: { sys: SystemModel }): JSX.Element {
  return (
    <View class="flex-col gap-2">
      <GateRow sys={props.sys} gate="bluetooth" />
      <PairedList sys={props.sys} />
    </View>
  );
}

export function FocusRow(props: { sys: SystemModel }): JSX.Element {
  return <GateRow sys={props.sys} gate="dnd" />;
}

