import type { App } from "nsh/test";

export async function pressClear(app: App, scroller: string, target: string): Promise<void> {
  const view = app.layout(scroller);
  const at = app.layout(target);
  if (view !== null && at !== null) await app.scroll(scroller, Math.round(at.y - view.y - view.height / 2));
  await app.press(target);
}
