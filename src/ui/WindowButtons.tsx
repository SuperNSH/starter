import { Image, platform, token, View, type JSX } from "nsh";
import { currentWindow, titleBar, type TitleBarOptions, type WindowControl } from "nsh/desktop";
import { t } from "nsh/i18n";
import * as design from "./Design";
import { CLOSE, MAXIMIZE, MINUS, RESTORE, svgUri } from "./Icons";
import { withAlpha } from "./Tokens";

const DRAWN: readonly WindowControl[] = ["minimize", "maximize", "close"];
const DRAWN_WIDTH = DRAWN.length * design.height.mini + (DRAWN.length - 1) * design.space.sm;

function drawn(): boolean {
  return platform.os === "linux";
}

function around(bar: number, height: number): number {
  return (bar - height) / 2;
}

export function windowTitleBar(bar: number, inset: number): TitleBarOptions {
  if (platform.os === "windows") {
    const offset = inset + around(bar, design.height.strip);
    return { style: "hidden", height: bar + 2 * inset, controlsOffset: { x: offset, y: offset } };
  }
  if (drawn()) return { style: "hidden", height: bar + 2 * inset, controls: "app" };
  return { style: "hidden", height: bar };
}

export function windowButtonsRoom(bar: number, inset: number): number {
  return drawn() ? inset + around(bar, design.height.mini) + DRAWN_WIDTH : titleBar().right;
}

function WindowButton(props: { control: WindowControl; svg: string; label: string }): JSX.Element {
  return (
    <View
      testID={`window-${props.control}`}
      role="button"
      accessibilityLabel={props.label}
      class="items-center justify-center"
      style={{
        width: design.height.mini,
        height: design.height.mini,
        borderRadius: design.height.mini / 2,
        backgroundColor: withAlpha(token("foreground"), design.windowButtons.rest),
      }}
      hoverStyle={{ backgroundColor: withAlpha(token("foreground"), design.windowButtons.hover) }}
      activeStyle={{ backgroundColor: withAlpha(token("foreground"), design.windowButtons.press) }}
      desktop={{ windowControl: props.control }}
    >
      <Image src={svgUri(props.svg)} style={{ width: design.icon.tiny, height: design.icon.tiny, tintColor: token("foreground") }} />
    </View>
  );
}

function DrawnButtons(props: { bar: number; inset: number }): JSX.Element {
  const window = currentWindow();
  const mode = () => window.state()?.mode;
  const maximized = () => mode() === "maximized";
  const offset = () => props.inset + around(props.bar, design.height.mini);
  return (
    <If when={mode() !== "fullScreen"}>
      {() => (
        <View testID="window-buttons" class="absolute flex-row" style={{ top: offset(), right: offset(), gap: design.space.sm }}>
          <WindowButton control="minimize" svg={MINUS} label={t("ui.window.minimize")} />
          <WindowButton control="maximize" svg={maximized() ? RESTORE : MAXIMIZE} label={maximized() ? t("ui.window.restore") : t("ui.window.maximize")} />
          <WindowButton control="close" svg={CLOSE} label={t("ui.window.close")} />
        </View>
      )}
    </If>
  );
}

export function WindowButtons(props: { bar: number; inset: number }): JSX.Element {
  return <If when={drawn()}>{() => <DrawnButtons bar={props.bar} inset={props.inset} />}</If>;
}
