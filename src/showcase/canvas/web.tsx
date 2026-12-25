import { platform, signal, token, View, WebView } from "nsh";
import type { JSX, WebViewRef } from "nsh";
import { t } from "nsh/i18n";
import { buttonFontSize, buttonHeight } from "../../ui/Button";
import { Stage } from "../../ui/Layout";
import { Caption, Demo, ToolButton } from "./parts";
import * as design from "../../ui/Design";

export function pageHtml(): string {
  const ground = token("background").toLowerCase();
  const text = token("foreground").toLowerCase();
  const muted = token("muted-foreground").toLowerCase();
  const border = token("border").toLowerCase();
  const height = platform.desktop ? buttonHeight("small") : design.height.bar;
  return [
    '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">',
    "<style>",
    "body { margin: 0; padding: 16px; background: " + ground + "; color: " + text + "; font-family: -apple-system, system-ui, sans-serif; font-size: 14px; }",
    "h3 { margin: 0 0 4px; font-size: 16px; font-weight: 600; }",
    "p { margin: 0 0 12px; color: " + muted + "; font-size: 14px; }",
    "button { height: " + height + "px; padding: 0 " + design.sized(design.space.button.small) + "px; border: 1px solid " + border + "; border-radius: " + design.radius.control + "px; background: transparent; color: " + text + "; font-family: inherit; font-size: " + buttonFontSize("small") + "px; font-weight: " + design.weight.medium + "; }",
    "#got { margin-top: 12px; padding: 12px; border-radius: " + design.radius.control + "px; border: 1px solid " + border + "; color: " + muted + "; font-size: 14px; }",
    "</style></head><body>",
    "<h3>An inline page</h3>",
    "<p>HTML from a string. It sends messages to the app and receives them.</p>",
    "<button onclick=\"window.nsh.postMessage('hello from the page')\">Post to the app</button>",
    '<div id="got">No message from the app yet.</div>',
    "<script>window.addEventListener('message', function (e) { document.getElementById('got').textContent = 'From the app: ' + e.data; });</script>",
    "</body></html>",
  ].join("");
}

export function Messaging(): JSX.Element {
  let web: WebViewRef | undefined;
  const message = signal("");
  const sent = signal(0);
  const fromPage = (): string => message();
  const toPage = (): string => "hi #" + sent();
  return (
    <Demo title={t("canvas.web.title")}>
      <Stage>
        <WebView
          ref={(node) => (web = node)}
          html={pageHtml()}
          onMessage={(e) => message.set(e.data)}
          style={{ height: design.showcase.canvas }}
        />
      </Stage>
      <If when={message() !== "" || sent() > 0}>
        <View class="gap-1">
          <If when={message() !== ""}>
            <Caption testID="from-page" text={fromPage} />
          </If>
          <If when={sent() > 0}>
            <Caption testID="to-page" text={toPage} />
          </If>
        </View>
      </If>
      <View class="flex-row">
        <ToolButton
          testID="post-to-page"
          label={() => t("canvas.web.post")}
          onPress={() => {
            const n = sent() + 1;
            sent.set(n);
            web?.postMessage("hi #" + n);
          }}
        />
      </View>
    </Demo>
  );
}
