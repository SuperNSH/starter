import type { Page } from "../../app/pages";
import { ImageEditorPage } from "./view";

export const PAGE: Page = {
  key: "image_editor",
  titleKey: "image_editor.page_title",
  summaryKey: "image_editor.summary",
  icon: `<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>`,
  symbol: "photo",
  frame: "scrolls",
  content: { kind: "plain", component: ImageEditorPage },
};

export { ImageEditorPage };
