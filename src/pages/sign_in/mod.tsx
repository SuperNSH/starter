import type { Page } from "../../app/pages";
import { SignInPage } from "./view";

export const PAGE: Page = {
  key: "sign_in",
  titleKey: "sign_in.page_title",
  summaryKey: "sign_in.page_summary",
  icon: `<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>`,
  symbol: "person.crop.circle",
  frame: "scrolls",
  content: { kind: "plain", component: SignInPage },
};

export { SignInPage };
