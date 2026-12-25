const BASE_IMPORT = /import\s+(type\s+)?\{([^}]*)\}\s+from\s+"nsh\/base"/g;
const LAYOUT = new Set(["NavPage", "NavStack", "createNavStack"]);
const NATIVE_FORCED = /\bnative(?:=\{(?:true|false)\}|(?=\s*(?:\/?>|[a-zA-Z]+=)))/g;
const KIT_IMPORT = /import\s+(type\s+)?\{([^}]*)\}\s+from\s+"starter-native"/g;
const KIT_CONTROL = /^Native[A-Z]\w*$/;
const CHOSEN_IN_MIX = ["AlertDialog", "ColorPicker", "Radio", "RadioGroup", "Select", "Slider", "Switch"];
const SYSTEM_PIECE = /\bMenu\.popup\(|\b(?:MobileTabBar|ThemedTabBar)\b/g;
const COMPARES = "src/showcase/native_vs_app/";
const OWN_FRAMES = {
  "src/shell/SettingsWindow.tsx": new Set(["Dialog"]),
  "src/shell/Palette.tsx": new Set(["Command", "Dialog"]),
};

const lineAt = (text, at) => text.slice(0, at).split("\n").length;

export function baseControls(text) {
  return [...text.matchAll(BASE_IMPORT)].flatMap((found) => {
    if (found[1]) return [];
    const names = found[2].split(",").map((name) => name.trim()).filter((name) => name && !name.startsWith("type "));
    return names.map((name) => name.split(/\s+as\s+/)[0]).filter((name) => !LAYOUT.has(name)).map((name) => ({ name, line: lineAt(text, found.index) }));
  });
}

export function nativeForced(text) {
  return [...text.matchAll(NATIVE_FORCED)].map((found) => lineAt(text, found.index));
}

export function kitControls(text) {
  return [...text.matchAll(KIT_IMPORT)].flatMap((found) => {
    if (found[1]) return [];
    return found[2].split(",").map((name) => name.trim().split(/\s+as\s+/)[0]).filter((name) => KIT_CONTROL.test(name)).map((name) => ({ name, line: lineAt(text, found.index) }));
  });
}

export function systemPieces(text) {
  return [...text.matchAll(SYSTEM_PIECE)].map((found) => ({ name: found[0].replace("(", ""), line: lineAt(text, found.index) }));
}

export function drawnWithoutMix(text) {
  if (/\bnativeFor\(/.test(text)) return [];
  return baseControls(text).filter((control) => CHOSEN_IN_MIX.includes(control.name));
}

export function controlReaders(expect) {
  const source = 'import { NavPage, Slider, Button as Raw, type SelectItem } from "nsh/base";\nimport type { DockTab } from "nsh/base";\n<SliderControl native={false} />';
  expect("controls imported from nsh/base", baseControls(source).map((c) => c.name), ["Slider", "Button"]);
  expect("native controls forced on or off", nativeForced(source), [3]);
  expect("native controls forced by a bare prop", nativeForced('<SelectField native name="Plan" />\nconst native = 1;'), [1]);
  expect("system controls taken raw", kitControls('import { Native, NativeSwitch, System } from "starter-native";').map((c) => c.name), ["NativeSwitch"]);
  expect("system menus and the shell's tab bar inside a screen", systemPieces("void Menu.popup(items);\n<MobileTabBar items={tabs} />\nMenu.setApplicationMenu(menus);").map((c) => c.name), ["Menu.popup", "MobileTabBar"]);
  expect("controls drawn without asking Mix.ts", drawnWithoutMix('import { Slider, Input } from "nsh/base";').map((c) => c.name), ["Slider"]);
  expect("controls drawn after asking Mix.ts", drawnWithoutMix('import { Slider } from "nsh/base";\nnativeFor("slider");'), []);
}

export function controlRules({ files, report }) {
  const screens = files.filter(({ name }) => /^src\/(?:pages|showcase|shell)\//.test(name));
  return [
    report(
      "every screen takes its controls from `ui`, never from `nsh/base`",
      "use the component in src/ui, or add the prop or component it lacks there, so every style, theme and native control reaches the screen.",
      screens.flatMap(({ name, text }) => baseControls(text).filter((c) => !OWN_FRAMES[name]?.has(c.name)).map((c) => `${name}:${c.line}: \`${c.name}\``)),
    ),
    report(
      "only native_vs_app shows raw system controls or forces one on or off",
      "use the component in src/ui; src/ui/Mix.ts decides which controls are the system's on which system.",
      screens.filter(({ name }) => !name.startsWith(COMPARES)).flatMap(({ name, text }) => [
        ...nativeForced(text).map((line) => `${name}:${line}: \`native\``),
        ...kitControls(text).map((c) => `${name}:${c.line}: \`${c.name}\``),
      ]),
    ),
    report(
      "no screen opens a raw system menu or shows a second tab bar",
      "use DropdownMenu or ContextMenuOf from src/ui; the phone's tab bar belongs to src/shell/Shell.tsx.",
      screens.filter(({ name }) => !name.startsWith("src/shell/")).flatMap(({ name, text }) => systemPieces(text).map((c) => `${name}:${c.line}: \`${c.name}\``)),
    ),
    report(
      "a control `Mix.ts` chooses for is never drawn without asking it",
      "draw it in the one component that calls nativeFor(), and give that component the prop or shape it lacks.",
      files.filter(({ name }) => name.startsWith("src/ui/")).flatMap(({ name, text }) => drawnWithoutMix(text).map((c) => `${name}:${c.line}: \`${c.name}\``)),
    ),
  ];
}
