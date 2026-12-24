import { signal, token, View, WebView } from "nsh";
import type { JSX, WebViewRef } from "nsh";
import { t } from "nsh/i18n";
import { Caption, Demo, ToolButton } from "./parts";
import * as design from "../../ui/Design";

export function pageHtml(): string {
  const inset = token("muted").toLowerCase();
  const text = token("foreground").toLowerCase();
  const muted = token("muted-foreground").toLowerCase();
  const border = token("border").toLowerCase();
  return [
    '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">',
    "<style>",
    "body { margin: 0; padding: 16px; background: " + inset + "; color: " + text + "; font-family: -apple-system, system-ui, sans-serif; font-size: 15px; line-height: 1.4; }",
    "h3 { margin: 0 0 4px; font-size: 16px; font-weight: 600; }",
    "p { margin: 0 0 12px; color: " + muted + "; font-size: 14px; }",
    "button { height: 44px; padding: 0 16px; border: 1px solid " + border + "; border-radius: 10px; background: transparent; color: " + text + "; font-family: inherit; font-size: 14px; }",
    "#got { margin-top: 12px; padding: 10px 12px; border-radius: 10px; border: 1px solid " + border + "; color: " + muted + "; font-size: 14px; }",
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
    <Demo title={t("canvas.web.title")} subtitle={t("canvas.web.subtitle")}>
      <WebView
        ref={(node) => (web = node)}
        html={pageHtml()}
        onMessage={(e) => message.set(e.data)}
        class="overflow-hidden rounded-lg border border-border bg-muted"
        style={{ height: design.demo.stage.canvas }}
      />
      <If when={() => message() !== "" || sent() > 0}>
        <View class="gap-1">
          <If when={() => message() !== ""}>
            <Caption testID="from-page" text={fromPage} />
          </If>
          <If when={() => sent() > 0}>
            <Caption testID="to-page" text={toPage} />
          </If>
        </View>
      </If>
      <ToolButton
        testID="post-to-page"
        label={() => t("canvas.web.post")}
        onPress={() => {
          const n = sent() + 1;
          sent.set(n);
          web?.postMessage("hi #" + n);
        }}
      />
    </Demo>
  );
}
