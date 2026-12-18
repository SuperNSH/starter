import { Text, View, platform, token } from "nsh";
import { t } from "nsh/i18n";
import { Button, ChoiceButton } from "../../ui/Button";
import { swatchColor } from "./paint";
import { LAYER_KEY, SWATCH_KEY, TOOL_KEY } from "./keys";
import { LAYERS, SWATCHES, TOOLS, TOOL_NAME, countOn } from "./state";
import type { Floating, PaletteId, Paint } from "./state";

function ToolsBody(props: { f: Floating }) {
  const { f } = props;
  return (
    <View class="flex-col gap-2">
      <View class="flex-row flex-wrap gap-1.5">
        {TOOLS.map((tool) => (
          <ChoiceButton
            name={TOOL_NAME[tool]}
            selected={f.paint().tool === tool}
            onPress={() => f.paint.set({ ...f.paint(), tool })}
          >
            {t(TOOL_KEY[tool])}
          </ChoiceButton>
        ))}
      </View>
      <Button
        variant="ghost"
        size="small"
        class="self-start"
        disabled={f.paint().marks.length === 0}
        onPress={() => f.paint.set({ ...f.paint(), marks: [] })}
      >
        {t("floating.clear")}
      </Button>
    </View>
  );
}

function SwatchChip(props: { f: Floating; index: number }) {
  const { f, index } = props;
  const selected = () => f.paint().swatch === index;
  const side = platform.desktop ? 28 : 44;
  return (
    <View
      role="button"
      accessibilityLabel={SWATCHES[index]}
      accessibilityState={{ selected: selected() }}
      onPress={() => f.paint.set({ ...f.paint(), swatch: index })}
      activeStyle={{ opacity: 0.7 }}
      class="items-center justify-center rounded-full"
      style={{
        width: side,
        height: side,
        borderWidth: selected() ? 2 : 1,
        borderColor: selected() ? token("foreground") : token("border"),
      }}
    >
      <View class="rounded-full" style={{ width: 18, height: 18, backgroundColor: swatchColor(index) }} />
    </View>
  );
}

function ColorsBody(props: { f: Floating }) {
  const { f } = props;
  return (
    <View class="flex-col gap-2">
      <View class="flex-row flex-wrap gap-1.5">
        {SWATCHES.map((_, index) => (
          <SwatchChip f={f} index={index} />
        ))}
      </View>
      <Text testID="floating-color" class="text-xs text-muted-foreground">
        {t("floating.color", { v: t(SWATCH_KEY[f.paint().swatch]) })}
      </Text>
    </View>
  );
}

function setVisible(f: Floating, layer: number, on: boolean): void {
  const p: Paint = f.paint();
  const visible = [...p.visible] as Paint["visible"];
  visible[layer] = on;
  f.paint.set({ ...p, visible });
}

function LayerRow(props: { f: Floating; layer: number }) {
  const { f, layer } = props;
  const active = () => f.paint().layer === layer;
  const shown = () => f.paint().visible[layer];
  return (
    <View class="flex-row items-center gap-1">
      <View
        role="button"
        accessibilityLabel={`Show ${LAYERS[layer]}`}
        accessibilityState={{ selected: shown() }}
        onPress={() => setVisible(f, layer, !shown())}
        class="items-center justify-center rounded-sm border border-border"
        style={{ width: 24, height: 24, backgroundColor: shown() ? token("accent") : "transparent" }}
      >
        <Text class="text-xs text-foreground">{shown() ? "●" : "○"}</Text>
      </View>
      <View
        role="button"
        accessibilityLabel={LAYERS[layer]}
        accessibilityState={{ selected: active() }}
        onPress={() => f.paint.set({ ...f.paint(), layer })}
        class="flex-1 flex-row items-center justify-between rounded-sm px-2"
        style={{ minHeight: 28, backgroundColor: active() ? token("accent") : "transparent" }}
      >
        <Text class="text-sm font-medium text-foreground">{t(LAYER_KEY[layer])}</Text>
        <Text class="text-xs text-muted-foreground">{countOn(f.paint(), layer)}</Text>
      </View>
    </View>
  );
}

function LayersBody(props: { f: Floating }) {
  const { f } = props;
  return (
    <View class="flex-col gap-1">
      {[2, 1, 0].map((layer) => (
        <LayerRow f={f} layer={layer} />
      ))}
      <Text testID="floating-layer" class="text-xs text-muted-foreground">
        {t("floating.drawing_on", { v: t(LAYER_KEY[f.paint().layer]) })}
      </Text>
    </View>
  );
}

export function PaletteBody(props: { f: Floating; id: PaletteId }) {
  if (props.id === "Tools") return <ToolsBody f={props.f} />;
  if (props.id === "Colors") return <ColorsBody f={props.f} />;
  return <LayersBody f={props.f} />;
}
