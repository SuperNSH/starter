import { View } from "nsh";
import { t } from "nsh/i18n";
import { Button, ChoiceButton, IconSvgButton } from "../../ui/Button";
import { NavRow } from "../../ui/Nav";
import { SwatchButton } from "../../ui/Swatches";
import { Caption } from "../../ui/Text";
import { lucide } from "../../ui/Icons";
import { swatchColor } from "./paint";
import { LAYER_KEY, SWATCH_KEY, TOOL_KEY } from "./keys";
import { LAYERS, TOOLS, TOOL_NAME, countOn } from "./state";
import type { Floating, PaletteId, Paint } from "./state";

const EYE = lucide('<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>');
const EYE_OFF = lucide('<path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c4.75 0 8.8 3.1 10.5 7.5a10.75 10.75 0 0 1-1.37 2.38"/><path d="M14.08 14.16a3 3 0 0 1-4.24-4.24"/><path d="M17.48 17.5A10.75 10.75 0 0 1 12 19c-4.75 0-8.8-3.1-10.5-7.5a10.75 10.75 0 0 1 3.1-4.45"/><path d="m2 2 20 20"/>');

function ToolsBody(props: { f: Floating }) {
  const { f } = props;
  return (
    <View class="flex-col gap-2">
      <View class="flex-row flex-wrap gap-2">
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

function ColorsBody(props: { f: Floating }) {
  const { f } = props;
  return (
    <View class="flex-col gap-2">
      <View class="flex-row flex-wrap gap-2">
        {SWATCH_KEY.map((key, index) => (
          <SwatchButton
            color={swatchColor(index)}
            name={t(key)}
            selected={f.paint().swatch === index}
            onPress={() => f.paint.set({ ...f.paint(), swatch: index })}
          />
        ))}
      </View>
      <Caption testID="floating-color">{t("floating.color", { v: t(SWATCH_KEY[f.paint().swatch]) })}</Caption>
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
      <IconSvgButton
        quiet
        svg={shown() ? EYE : EYE_OFF}
        name={`Show ${LAYERS[layer]}`}
        accessibilityState={{ pressed: shown() }}
        onPress={() => setVisible(f, layer, !shown())}
      />
      <View class="flex-1 px-2">
        <NavRow
          label={t(LAYER_KEY[layer])}
          selected={active()}
          onPress={() => f.paint.set({ ...f.paint(), layer })}
          trailing={<Caption>{countOn(f.paint(), layer)}</Caption>}
        />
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
      <Caption testID="floating-layer">{t("floating.drawing_on", { v: t(LAYER_KEY[f.paint().layer]) })}</Caption>
    </View>
  );
}

export function PaletteBody(props: { f: Floating; id: PaletteId }) {
  if (props.id === "Tools") return <ToolsBody f={props.f} />;
  if (props.id === "Colors") return <ColorsBody f={props.f} />;
  return <LayersBody f={props.f} />;
}
