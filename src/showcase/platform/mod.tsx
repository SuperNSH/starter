import type { Page } from "../../app/pages";
import { PlatformPage } from "./view";
import { PlatformDevicePage } from "./device";

export const PAGE: Page = {
  key: "platform",
  titleKey: "platform.page_title",
  summaryKey: "platform.page_summary",
  icon: `<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>`,
  symbol: "desktopcomputer",
  frame: "scrolls",
  content: { kind: "plain", component: PlatformPage },
};

export const DEVICE: Page = {
  key: "platform_device",
  titleKey: "platform_device.page_title",
  summaryKey: "platform_device.page_summary",
  icon: `<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>`,
  symbol: "iphone",
  frame: "scrolls",
  content: { kind: "plain", component: PlatformDevicePage },
};

export { PlatformPage, PlatformDevicePage };
