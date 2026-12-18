import type { JSX } from "nsh";
import { Badge } from "../../ui/Layout";
import { capabilityLabel, capabilityTone, type Capability } from "./source";

export function CapabilityBadge(props: { capability: Capability }): JSX.Element {
  return <Badge tone={capabilityTone(props.capability)}>{capabilityLabel(props.capability)}</Badge>;
}
