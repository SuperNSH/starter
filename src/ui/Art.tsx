import { colorScheme, token, View } from "nsh";
import type { JSX, ViewStyle } from "nsh";
import type { Material } from "./Glass";
import { glassSurface } from "./GlassButton";
import { artWallpaper, artWallpaperHi, artWallpaperMid, glassHighlight, withAlpha } from "./Tokens";
import { LiquidGlass } from "./LiquidGlass";

export type Scheme = "auto" | "light" | "dark";
export type PaneLayout = "comfortable" | "compact";

export interface ArtProps {
  testID?: string;
}

function wallpaper(): ViewStyle {
  const deep = artWallpaper();
  const mid = artWallpaperMid();
  const hi = artWallpaperHi();
  return {
    backgroundColor: deep,
    backgroundImage: [
      `linear-gradient(122deg, transparent 0%, transparent 44%, ${withAlpha(hi, 0.55)} 44%, ${mid} 68%, transparent 68%)`,
      `linear-gradient(64deg, transparent 0%, transparent 28%, ${mid} 28%, ${deep} 58%, transparent 58%)`,
      `linear-gradient(160deg, ${mid} 0%, ${deep} 100%)`,
    ].join(", "),
  };
}

function TrafficDots(): JSX.Element {
  return (
    <View class="flex-row" style={{ gap: 1 }}>
      <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: token("destructive") }} />
      <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: token("warning") }} />
      <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: token("success") }} />
    </View>
  );
}

function MiniWindow(props: { dark: boolean }): JSX.Element {
  const inverse = () => props.dark !== (colorScheme() === "dark");
  const bg = () => (inverse() ? token("foreground") : token("background"));
  const chrome = () => (inverse() ? withAlpha(token("background"), 0.14) : token("sidebar"));
  const pane = () => (inverse() ? withAlpha(token("background"), 0.08) : token("card"));
  const edge = () => (inverse() ? withAlpha(token("background"), 0.2) : token("border"));
  const bar = () => token("primary");
  const sub = () => withAlpha(inverse() ? token("background") : token("foreground"), 0.24);
  return (
    <View
      style={{
        width: 50,
        height: 40,
        borderRadius: 6,
        overflow: "hidden",
        flexDirection: "row",
        backgroundColor: bg(),
        borderWidth: 1,
        borderColor: edge(),
      }}
    >
      <View style={{ width: 17, padding: 3, gap: 2.5, backgroundColor: chrome(), borderRightWidth: 1, borderColor: edge() }}>
        <TrafficDots />
        <View style={{ height: 2.5, width: "100%", borderRadius: 1, backgroundColor: bar() }} />
        <View style={{ height: 2.5, width: "70%", borderRadius: 1, backgroundColor: sub() }} />
      </View>
      <View style={{ flex: 1, padding: 4, gap: 3 }}>
        <View style={{ height: 3, width: "68%", borderRadius: 1.5, backgroundColor: bar() }} />
        <View style={{ height: 2.5, width: "44%", borderRadius: 1.5, backgroundColor: sub() }} />
        <View style={{ flex: 1, borderRadius: 3, borderWidth: 1, borderColor: edge(), backgroundColor: pane() }} />
      </View>
    </View>
  );
}

export function SchemeArt(props: ArtProps & { scheme: Scheme }): JSX.Element {
  return (
    <View testID={props.testID} class="w-full items-center justify-center" style={[wallpaper(), { flex: 1 }]}>
      <If
        when={props.scheme === "auto"}
        else={<MiniWindow dark={props.scheme === "dark"} />}
      >
        {() => (
          <View style={{ width: 50, height: 40 }}>
            <MiniWindow dark />
            <View class="absolute left-0 top-0 bottom-0 overflow-hidden" style={{ width: 25 }}>
              <MiniWindow dark={false} />
            </View>
          </View>
        )}
      </If>
    </View>
  );
}

function orb(style: Material): ViewStyle {
  const rim = withAlpha(token("icon-glyph"), 0.32);
  switch (style) {
    case "glass":
      return { ...glassSurface(true, "regular", null), borderColor: glassHighlight() };
    case "classic":
      return { backgroundColor: withAlpha(artWallpaper(), 0.62), backdropFilter: "blur(6px) saturate(1.4)", borderColor: rim };
    case "transparent":
      return { backgroundColor: withAlpha(artWallpaper(), 0.36), borderColor: rim };
    case "solid":
      return { backgroundColor: artWallpaper(), borderColor: rim };
  }
}

export function StyleArt(props: ArtProps & { style: Material }): JSX.Element {
  return (
    <View testID={props.testID} class="w-full items-center justify-center" style={[wallpaper(), { flex: 1 }]}>
      <View style={[{ borderWidth: 1 }, orb(props.style), { width: 38, height: 38, borderRadius: 19 }]}>
        <If when={props.style === "glass"}>
          <LiquidGlass inPage always radius={19} />
        </If>
      </View>
    </View>
  );
}

export function PaneArt(props: ArtProps & { pane: PaneLayout }): JSX.Element {
  const compact = () => props.pane === "compact";
  return (
    <View testID={props.testID} class="w-full" style={{ flex: 1, backgroundColor: token("muted"), padding: 6 }}>
      <View
        class="flex-1 overflow-hidden flex-row"
        style={{
          borderRadius: 5,
          backgroundColor: token("sidebar"),
          borderWidth: 1,
          borderColor: token("border"),
        }}
      >
        <View style={{ width: 20, padding: 4, gap: 2.5 }}>
          <TrafficDots />
          <View style={{ height: 2.5, width: "90%", borderRadius: 1, backgroundColor: token("primary") }} />
          <View style={{ height: 2.5, width: "65%", borderRadius: 1, backgroundColor: withAlpha(token("foreground"), 0.22) }} />
        </View>
        <View
          class="flex-1"
          style={
            compact()
              ? { backgroundColor: token("background"), borderLeftWidth: 1, borderColor: token("border") }
              : {
                  margin: 4,
                  borderRadius: 4,
                  borderWidth: 1,
                  borderColor: token("border"),
                  backgroundColor: token("background"),
                }
          }
        />
      </View>
    </View>
  );
}
