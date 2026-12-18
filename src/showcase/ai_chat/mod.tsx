import type { Page } from "../../app/pages";
import { AiChatPage } from "./view";

export const PAGE: Page = {
  key: "ai_chat",
  titleKey: "ai_chat.page_title",
  summaryKey: "ai_chat.page_summary",
  icon: `<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>`,
  symbol: "bubble.left.and.bubble.right",
  frame: "fixed",
  content: { kind: "plain", component: AiChatPage },
};

export { AiChatPage };
