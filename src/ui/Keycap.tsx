import { Text, token, View, type JSX } from "nsh";
import { withAlpha } from "./Tokens";

const MAC_MODIFIERS = "⌃⌥⇧⌘";

export function keyParts(label: string): string[] {
  if (!label) return [];
  if (label.includes("+")) {
    const out: string[] = [];
    const tokens = label.split("+");
    for (let i = 0; i < tokens.length; i += 1) {
      const part = tokens[i];
      if (part === "" && i + 1 < tokens.length && tokens[i + 1] === "") {
        out.push("+");
        i += 1;
      } else if (part !== "") {
        out.push(part);
      }
    }
    return out;
  }
  const out: string[] = [];
  let rest = label;
  while (rest.length > 0 && MAC_MODIFIERS.includes(rest[0])) {
    out.push(rest[0]);
    rest = rest.slice(1);
  }
  if (rest.length > 0) out.push(rest);
  return out;
}

export interface KeycapProps {
  label: string;
  muted?: boolean;
}

export function Keycap(props: KeycapProps): JSX.Element {
  return (
    <View
      class="items-center justify-center rounded-[5px]"
      style={{
        minWidth: 20,
        height: 20,
        paddingHorizontal: 5,
        borderWidth: 1,
        borderColor: withAlpha(token("foreground"), 0.14),
        backgroundColor: props.muted ? withAlpha(token("foreground"), 0.04) : withAlpha(token("foreground"), 0.08),
      }}
    >
      <Text
        class="text-[11px] font-medium"
        style={{
          color: props.muted ? token("muted-foreground") : token("foreground"),
          numberOfLines: 1,
        }}
      >
        {props.label}
      </Text>
    </View>
  );
}

export interface KeyComboProps {
  label: string;
  muted?: boolean;
}

export function KeyCombo(props: KeyComboProps): JSX.Element {
  return (
    <View class="flex-row items-center gap-1">
      <Each of={keyParts(props.label)} key="index">
        {(part) => <Keycap label={part()} muted={props.muted} />}
      </Each>
    </View>
  );
}
