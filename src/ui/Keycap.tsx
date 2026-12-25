import { Text, token, View, type JSX } from "nsh";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

const MAC_MODIFIERS = "⌃⌥⇧⌘";

export function keyParts(label: string): string[] {
  if (!label) return [];
  if (label.includes("+") && !MAC_MODIFIERS.includes(label[0])) {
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
      class="items-center justify-center"
      style={{
        minWidth: design.height.keycap,
        height: design.height.keycap,
        paddingHorizontal: design.space.sm,
        borderRadius: design.radius.inner,
        borderWidth: design.border.hairline,
        borderColor: withAlpha(token("foreground"), design.alpha.line),
        backgroundColor: props.muted ? withAlpha(token("foreground"), design.alpha.hint) : withAlpha(token("foreground"), design.alpha.faint),
      }}
    >
      <Text
        class="font-sans text-xs font-medium"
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
