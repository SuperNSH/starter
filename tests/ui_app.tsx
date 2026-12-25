import { colorScheme, mount, platform, signal, Text, token, View } from "nsh";
import type { JSX } from "nsh";
import { DialogCard } from "../src/ui/Dialog";
import { Button, IconSvgButton } from "../src/ui/Button";
import { ground, paint, popoverGround, ShellRoot, useGlass, useMaterial } from "../src/ui/Glass";
import { SEARCH } from "../src/ui/Icons";
import { SheetOf } from "../src/ui/Sheet";
import { DropdownMenu, MenuEntry } from "../src/ui/Popups";
import { ToastHost, notify, notifyWithAction } from "../src/ui/Toast";

function Probe(): JSX.Element {
  const glass = useGlass();
  return <Text testID="probe">glass {glass() ? "on" : "off"}</Text>;
}

function App(): JSX.Element {
  const glass = signal(false);
  const saved = signal(0);
  const dialog = signal(false);
  const sheet = signal(false);
  const searched = signal(0);
  const chosen = signal(0);
  return (
    <ShellRoot pace={() => 0} material={() => (glass() ? "glass" : "solid")} testID="shell-root" class="flex-1 gap-4 p-4">
      <View testID="toggle" role="button" accessibilityLabel="Toggle glass" onPress={() => glass.set(!glass())} class="bg-card">
        <Text>Toggle</Text>
      </View>
      <View testID="dialog-toggle" role="button" accessibilityLabel="Open dialog" onPress={() => dialog.set(true)} class="bg-card">
        <Text>Dialog</Text>
      </View>
      <View testID="sheet-toggle" role="button" accessibilityLabel="Open sheet" onPress={() => sheet.set(true)} class="bg-card">
        <Text>Sheet</Text>
      </View>
      <View class="flex-row flex-wrap items-start gap-2">
        <Button testID="save" name="Save" onPress={() => saved.set(saved() + 1)}>
          {`Saved ${saved()} times`}
        </Button>
        <Button testID="no" name="No" disabled onPress={() => saved.set(-1)}>
          No
        </Button>
        <IconSvgButton testID="search" svg={SEARCH} name="Search" onPress={() => searched.set(searched() + 1)} />
        <Button testID="btn-secondary" variant="secondary" size="small" onPress={() => {}}>
          Secondary
        </Button>
        <Button testID="btn-outline" variant="outline" size="small" onPress={() => {}}>
          Outline
        </Button>
        <Button testID="btn-ghost" variant="ghost" size="large" onPress={() => {}}>
          Ghost
        </Button>
        <Button testID="btn-danger" variant="danger" onPress={() => {}}>
          Danger
        </Button>
      </View>
      <View class="flex-row gap-2">
        <View testID="swatch-primary" class="bg-primary w-2 h-2" />
        <View testID="swatch-destructive" class="bg-destructive w-2 h-2" />
        <View testID="swatch-background" class="bg-background w-2 h-2" />
        <Text testID="ink-foreground" class="text-foreground">ink</Text>
        <Text testID="ink-on-primary" class="text-primary-foreground">ink on primary</Text>
      </View>
      <Text testID="searched">searched {searched()}</Text>
      <View testID="toast" role="button" accessibilityLabel="Show toast" onPress={() => notify("Saved to disk")} class="bg-card">
        <Text>Toast</Text>
      </View>
      <View testID="toast-action" role="button" accessibilityLabel="Show toast with action" onPress={() => notifyWithAction("Undo available", "Undo", () => chosen.set(chosen() + 1))} class="bg-card">
        <Text>Toast action</Text>
      </View>
      <Text testID="chosen">chosen {chosen()}</Text>
      <DropdownMenu triggerLabel="Menu">
        <MenuEntry onSelect={() => chosen.set(1)}>First</MenuEntry>
        <MenuEntry onSelect={() => chosen.set(2)}>Second</MenuEntry>
      </DropdownMenu>
      <View testID="painted" class="h-4" style={paint(() => ground(token("card"), useMaterial()(), platform.os, 0, colorScheme() === "dark"))} />
      <View testID="popover" class="h-4" style={popoverGround()} />
      <Probe />
      <ToastHost />
      <DialogCard
        open={dialog}
        title="Delete?"
        onCancel={() => dialog.set(false)}
        body={<Text>Delete the item?</Text>}
        actions={<Button name="Confirm" onPress={() => dialog.set(false)}>Confirm</Button>}
      />
      <SheetOf open={sheet} title="Sheet">
        <Text>Sheet content</Text>
        <Button name="Close sheet" onPress={() => sheet.set(false)}>
          Close sheet
        </Button>
      </SheetOf>
    </ShellRoot>
  );
}

mount(App);
