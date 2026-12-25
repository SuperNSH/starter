import { mount, signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { PaneArt, SchemeArt, StyleArt } from "../src/ui/Art";
import { ColorField } from "../src/ui/ColorField";
import { ShellRoot } from "../src/ui/Glass";
import { Segmented } from "../src/ui/Segmented";
import { Swatches } from "../src/ui/Swatches";
import { Tile, TileGroup } from "../src/ui/Tile";

function App(): JSX.Element {
  const scheme = signal("auto");
  const style = signal("classic");
  const pane = signal("comfortable");
  const tint = signal(true);
  const blank = signal("");
  return (
    <ShellRoot pace={() => 0} material={() => "glass"} tint={tint} testID="shell-root" class="flex-1 gap-4 p-4">
      <TileGroup accessibilityLabel="Color scheme" testID="scheme-group">
        <Tile testID="settings-scheme-auto" label="Auto" selected={scheme() === "auto"} onPress={() => scheme.set("auto")}>
          <SchemeArt scheme="auto" testID="art-auto" />
        </Tile>
        <Tile testID="settings-scheme-light" label="Light" selected={scheme() === "light"} onPress={() => scheme.set("light")}>
          <SchemeArt scheme="light" />
        </Tile>
        <Tile testID="settings-scheme-dark" label="Dark" selected={scheme() === "dark"} onPress={() => scheme.set("dark")}>
          <SchemeArt scheme="dark" />
        </Tile>
      </TileGroup>
      <TileGroup accessibilityLabel="Interface style">
        <Tile testID="settings-style-classic" label="Classic" selected={style() === "classic"} onPress={() => style.set("classic")}>
          <StyleArt style="classic" />
        </Tile>
        <Tile testID="settings-style-glass" label="Glass" selected={style() === "glass"} disabled onPress={() => style.set("glass")}>
          <StyleArt style="glass" />
        </Tile>
      </TileGroup>
      <Text>{`scheme ${scheme()}`}</Text>
      <Text>{`style ${style()}`}</Text>
      <View testID="settings-tint" role="button" accessibilityLabel="Tint with theme" onPress={() => tint.set(!tint())}>
        <Text>{`tint ${tint() ? "on" : "off"}`}</Text>
      </View>
      <Segmented
        accessibilityLabel="Pane style"
        options={[
          { value: "comfortable", label: "Comfortable", testID: "settings-pane-comfortable" },
          { value: "compact", label: "Compact", testID: "settings-pane-compact" },
        ]}
        selected={() => pane()}
        onSelect={(value) => pane.set(value)}
      />
      <Text>{`pane ${pane()}`}</Text>
      <Tile label="Pane" selected={false} onPress={() => {}}>
        <PaneArt pane="compact" testID="art-pane" />
      </Tile>
      <Swatches testID="swatches" colours={["#1e90ff", "#ff8800", "#22aa55"]} />
      <ColorField testID="hex-blank" label="Hex" value={() => blank()} onChange={(hex) => blank.set(hex)} />
      <Text>{`blank ${blank()}`}</Text>
    </ShellRoot>
  );
}

mount(App);
