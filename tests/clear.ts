import type { App } from "nsh/test";

export async function pressClear(app: App, scroller: string, target: string): Promise<void> {
  const view = app.layout(scroller);
  const at = app.layout(target);
  if (view !== null && at !== null) {
    const obscured = at.y < view.y + 80 || at.y + at.height > view.y + view.height - 96;
    if (obscured) {
      const delta = Math.round(at.y - view.y - view.height / 2);
      if (delta !== 0) await app.scroll(scroller, delta);
    }
  }
  await app.press(target);
}
