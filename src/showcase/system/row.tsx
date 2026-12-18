import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Badge } from "../../ui/Layout";
import { Muted } from "../../ui/Text";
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
  children: JSX.Element;
}

export function Row(props: RowProps): JSX.Element {
  return (
    <View class="flex-col gap-2">
      <View class="flex-row items-center gap-2">
        <Text class="text-sm font-medium text-foreground">{words(props.title)}</Text>
        <CapabilityBadge capability={props.capability} />
        {props.flag ? <Badge tone="warning">{words(props.flag)}</Badge> : null}
        <View class="flex-1" />
        <View testID={props.readoutId}>
          <Text class="text-sm tabular-nums text-muted-foreground">
            {props.capability.kind === "unavailable" ? "–" : props.readout()}
          </Text>
        </View>
      </View>
      {props.capability.kind === "unavailable" ? <Muted>{words(props.capability.reason)}</Muted> : props.children}
    </View>
  );
}
