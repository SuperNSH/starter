import { token, View } from "nsh";
import type { JSX } from "nsh";
import { withAlpha } from "./Tokens";
import type { ViewStyle } from "nsh";

export type Scheme = "auto" | "light" | "dark";
export type InterfaceStyle = "classic" | "glass";
export type PaneLayout = "comfortable" | "compact";

export interface ArtProps {
  testID?: string;
}

function frame(): ViewStyle {
  return { width: "100%", height: 64, flexDirection: "row", overflow: "hidden", borderRadius: 8, borderWidth: 1, borderColor: token("border") };
}

function Panel(props: { inverse: boolean }): JSX.Element {
  return (
    <View style={{ flex: 1, padding: 6, gap: 4, backgroundColor: props.inverse ? token("foreground") : token("background") }}>
      <View style={{ height: 4, width: "70%", borderRadius: 2, backgroundColor: props.inverse ? token("background") : token("primary") }} />
      <View style={{ height: 4, width: "45%", borderRadius: 2, backgroundColor: props.inverse ? token("muted-foreground") : token("muted-foreground") }} />
    </View>
  );
}

/** A window in the light, the dark, or both halves; drawn from the active theme's tokens only. */
export function SchemeArt(props: ArtProps & { scheme: Scheme }): JSX.Element {
  if (props.scheme === "auto") {
    return (
      <View testID={props.testID} style={frame()}>
        <Panel inverse={false} />
        <Panel inverse={true} />
      </View>
    );
  }
  return (
    <View testID={props.testID} style={frame()}>
      <Panel inverse={props.scheme === "dark"} />
    </View>
  );
}

/** A window drawn plain (classic) or as a translucent glass pane over a colour. */
export function StyleArt(props: ArtProps & { style: InterfaceStyle }): JSX.Element {
  if (props.style === "classic") {
    return (
      <View testID={props.testID} style={{ ...frame(), backgroundColor: token("muted") }}>
        <View style={{ flex: 1, margin: 6, borderRadius: 6, borderWidth: 1, borderColor: token("border"), backgroundColor: token("card") }} />
      </View>
    );
  }
  return (
    <View testID={props.testID} style={{ ...frame(), backgroundColor: token("primary") }}>
      <View style={{ flex: 1, margin: 6, borderRadius: 6, borderWidth: 1, borderColor: token("glass-selected-edge"), backgroundColor: withAlpha(token("card"), 0.5) }} />
    </View>
  );
}

/** The pane layout: comfortable panes over the ground, or compact edge to edge with a hairline. */
export function PaneArt(props: ArtProps & { pane: PaneLayout }): JSX.Element {
  if (props.pane === "comfortable") {
    return (
      <View testID={props.testID} style={{ ...frame(), backgroundColor: token("background") }}>
        <View style={{ flex: 1, margin: 6, borderRadius: 6, borderWidth: 1, borderColor: token("border"), backgroundColor: token("card") }} />
      </View>
    );
  }
  return (
    <View testID={props.testID} style={{ ...frame(), backgroundColor: token("card") }}>
      <View style={{ width: 20, backgroundColor: token("muted") }} />
      <View style={{ width: 1, backgroundColor: token("pane-edge") }} />
    </View>
  );
}
