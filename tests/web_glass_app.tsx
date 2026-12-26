import { signal, View, mount } from "nsh";
import { GlassButton } from "../src/ui/GlassButton";
import { Button } from "../src/ui/Button";
import { ShellRoot } from "../src/ui/Glass";
import { GlassPanel } from "../src/ui/LiquidGlass";
import { choice, SelectField } from "../src/ui/Select";
import type { Material } from "../src/ui/Glass";

function App() {
  const material = signal<Material>("glass");
  return (
    <ShellRoot material={() => material()} pace={() => 0}>
      <View class="flex-row gap-3 p-4">
        <GlassButton testID="plain" label="Plain" onPress={() => {}} />
        <GlassButton testID="clear" label="Clear" material="clear" onPress={() => {}} />
        <GlassButton testID="prominent" label="Prominent" prominent onPress={() => {}} />
        <Button testID="in-page" onPress={() => {}}>In page</Button>
        <Button testID="solid" onPress={() => material.set("solid")}>Solid</Button>
        <SelectField testID="region" name="Region" native={false} items={[choice("eu", "Europe")]} value={signal<string | null>(null)} />
        <View testID="panel" class="w-20 h-20">
          <GlassPanel surface="popover" />
        </View>
      </View>
    </ShellRoot>
  );
}

mount(App);
