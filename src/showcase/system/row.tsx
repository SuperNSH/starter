import { View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Badge } from "../../ui/Layout";
import { Caption, Muted, RowLabel } from "../../ui/Text";
import { CapabilityBadge } from "./badge";
import { words, type Capability } from "./source";

export function onOff(on: boolean): string {
  return on ? t("system.on") : t("system.off");
}

export interface RowProps {
  title: string;
  capability: Capability;
  readoutId: string;
  readout: () => string;
  flag?: string | null;
  children?: JSX.Element;
}

export function Row(props: RowProps): JSX.Element {
  return (
    <View class="flex-col gap-2">
      <View class="flex-row items-center gap-2">
        <RowLabel>{words(props.title)}</RowLabel>
        <CapabilityBadge capability={props.capability} />
        {props.flag ? <Badge tone="warning">{words(props.flag)}</Badge> : null}
        <View class="flex-1" />
        <View testID={props.readoutId}>
          <Muted class="tabular-nums">{props.capability.kind === "unavailable" ? "–" : props.readout()}</Muted>
        </View>
      </View>
      {props.capability.kind === "unavailable" ? <Caption>{words(props.capability.reason)}</Caption> : props.children}
    </View>
  );
}
