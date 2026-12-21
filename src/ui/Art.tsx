import { colorScheme, token, View } from "nsh";
import type { JSX, ViewStyle } from "nsh";
import { withAlpha } from "./Tokens";

export type Scheme = "auto" | "light" | "dark";
export type InterfaceStyle = "classic" | "glass";
export type PaneLayout = "comfortable" | "compact";

export interface ArtProps {
  testID?: string;
}

function frame(): ViewStyle {
  return { width: "100%", height: 64, flexDirection: "row", overflow: "hidden", borderRadius: 8, borderWidth: 1, borderColor: token("border") };
}

function MiniWindow(props: { inverse: boolean }): JSX.Element {
  const bg = () => (props.inverse ? token("foreground") : token("background"));
  const chrome = () => (props.inverse ? withAlpha(token("background"), 0.14) : token("muted"));
  const bar = () => (props.inverse ? token("background") : token("primary"));
  const sub = () => withAlpha(props.inverse ? token("background") : token("foreground"), 0.28);
  const dot = () => withAlpha(props.inverse ? token("background") : token("foreground"), 0.3);
  return (
    <View style={{ flex: 1, flexDirection: "row", backgroundColor: bg() }}>
      <View style={{ width: 20, padding: 5, gap: 3, backgroundColor: chrome(), borderRightWidth: 1, borderColor: withAlpha(props.inverse ? token("background") : token("foreground"), 0.08) }}>
        <View style={{ flexDirection: "row", gap: 2, marginBottom: 2 }}>
          <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: dot() }} />
          <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: dot() }} />
          <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: dot() }} />
        </View>
        <View style={{ height: 3, width: "100%", borderRadius: 2, backgroundColor: bar() }} />
        <View style={{ height: 3, width: "75%", borderRadius: 2, backgroundColor: sub() }} />
      </View>
      <View style={{ flex: 1, padding: 7, gap: 4 }}>
        <View style={{ height: 4, width: "68%", borderRadius: 2, backgroundColor: bar() }} />
        <View style={{ height: 4, width: "44%", borderRadius: 2, backgroundColor: sub() }} />
        <View style={{ flex: 1, marginTop: 2, borderRadius: 4, backgroundColor: withAlpha(props.inverse ? token("background") : token("muted"), props.inverse ? 0.1 : 0.7) }} />
      </View>
    </View>
  );
}

function MiniScheme(props: { dark: boolean }): JSX.Element {
  return <MiniWindow inverse={props.dark !== (colorScheme() === "dark")} />;
}

export function SchemeArt(props: ArtProps & { scheme: Scheme }): JSX.Element {
  if (props.scheme === "auto") {
    return (
      <View testID={props.testID} style={frame()}>
        <MiniScheme dark={false} />
        <MiniScheme dark={true} />
      </View>
    );
  }
  return (
    <View testID={props.testID} style={frame()}>
      <MiniScheme dark={props.scheme === "dark"} />
    </View>
  );
}

export function StyleArt(props: ArtProps & { style: InterfaceStyle }): JSX.Element {
  if (props.style === "classic") {
    return (
      <View testID={props.testID} style={{ ...frame(), backgroundColor: token("muted") }}>
        <View style={{ flex: 1, margin: 6, borderRadius: 6, borderWidth: 1, borderColor: token("border"), backgroundColor: token("card"), alignItems: "center", justifyContent: "center" }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: token("border"), backgroundColor: token("muted") }} />
        </View>
      </View>
    );
  }
  return (
    <View testID={props.testID} style={{ ...frame(), backgroundColor: token("primary") }}>
      <View style={{ flex: 1, margin: 6, borderRadius: 6, borderWidth: 1, borderColor: token("glass-selected-edge"), backgroundColor: withAlpha(token("card"), 0.5), alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: token("glass-selected-edge"), backgroundColor: withAlpha(token("card"), 0.65) }} />
      </View>
    </View>
  );
}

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
