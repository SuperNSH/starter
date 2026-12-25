import type { TranslationKey } from "nsh/i18n";
import { FILE_TEXT, LAYERS, LAYOUT_GRID, LOADER, PALETTE, SLIDERS, TABLE_ICON, TEXT_INPUT } from "../../../ui/Icons";

export interface GalleryGroup {
  id: number;
  titleKey: TranslationKey;
  summaryKey: TranslationKey;
  icon: string;
  blocks: readonly Block[];
  sections: readonly string[];
}

export type Block = string | readonly [readonly string[], readonly string[]];

export function sectionsOf(blocks: readonly Block[]): string[] {
  return blocks.flatMap((block) => (typeof block === "string" ? [block] : block.flat()));
}

function group(id: number, titleKey: TranslationKey, summaryKey: TranslationKey, icon: string, blocks: readonly Block[]): GalleryGroup {
  return { id, titleKey, summaryKey, icon, blocks, sections: sectionsOf(blocks) };
}

export const GROUPS: readonly GalleryGroup[] = [
  group(1, "gallery.group.controls", "gallery.group.controls_summary", SLIDERS, [[["Buttons", "Controls", "Selection and toggles", "Toolbar"], ["Button menus and groups", "Rating and sliders", "Keys and tags"]]]),
  group(2, "gallery.group.inputs", "gallery.group.inputs_summary", TEXT_INPUT, [[["Fields", "Choices from a list", "Input groups and steps"], ["Pickers", "More pickers", "Token input", "Focus trap"]]]),
  group(3, "gallery.group.overlays", "gallery.group.overlays_summary", LAYERS, [[["Overlays", "Bottom sheet"], ["Alerts and hover cards"]]]),
  group(4, "gallery.group.data", "gallery.group.data_summary", TABLE_ICON, [[["Data views"], ["Trees and tables"]], "Charts", [["Sectioned list"], ["Navigation rows"]]]),
  group(5, "gallery.group.layout", "gallery.group.layout_summary", LAYOUT_GRID, [[["Surfaces"], ["Layout", "Tab styles and carousels", "Link and scroll bar"]], "Empty states", "Shared element"]),
  group(6, "gallery.group.feedback", "gallery.group.feedback_summary", LOADER, [[["Loading"], ["Progress and spinners", "Shimmer"]]]),
  group(7, "gallery.group.content", "gallery.group.content_summary", FILE_TEXT, [[["Text and marks", "Descriptions and markers", "Media"], ["Icons and labels", "Messaging", "Streaming markdown"]], "Markdown", "Code editor"]),
  group(8, "gallery.group.theme", "gallery.group.theme_summary", PALETTE, ["Theme", "Theme colors"]),
];

export function groupOf(id: number): GalleryGroup | null {
  return GROUPS.find((group) => group.id === id) ?? null;
}
