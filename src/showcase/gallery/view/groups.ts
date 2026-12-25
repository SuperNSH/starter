import type { TranslationKey } from "nsh/i18n";
import { FILE_TEXT, LAYERS, LAYOUT_GRID, LOADER, PALETTE, SLIDERS, TABLE_ICON, TEXT_INPUT } from "../../../ui/Icons";

export interface GalleryGroup {
  id: number;
  titleKey: TranslationKey;
  summaryKey: TranslationKey;
  icon: string;
  sections: readonly string[];
}

export const GROUPS: readonly GalleryGroup[] = [
  { id: 1, titleKey: "gallery.group.controls", summaryKey: "gallery.group.controls_summary", icon: SLIDERS, sections: ["Buttons", "Controls", "Selection and toggles", "Button menus and groups", "Rating and sliders", "Toolbar", "Keys and tags"] },
  { id: 2, titleKey: "gallery.group.inputs", summaryKey: "gallery.group.inputs_summary", icon: TEXT_INPUT, sections: ["Fields", "Choices from a list", "Pickers", "More pickers", "Input groups and steps", "Token input", "Focus trap"] },
  { id: 3, titleKey: "gallery.group.overlays", summaryKey: "gallery.group.overlays_summary", icon: LAYERS, sections: ["Overlays", "Alerts and hover cards"] },
  { id: 4, titleKey: "gallery.group.data", summaryKey: "gallery.group.data_summary", icon: TABLE_ICON, sections: ["Data views", "Trees and tables", "Sectioned list", "Charts", "Navigation rows"] },
  { id: 5, titleKey: "gallery.group.layout", summaryKey: "gallery.group.layout_summary", icon: LAYOUT_GRID, sections: ["Surfaces", "Layout", "Tab styles and carousels", "Link and scroll bar", "Empty states"] },
  { id: 6, titleKey: "gallery.group.feedback", summaryKey: "gallery.group.feedback_summary", icon: LOADER, sections: ["Loading", "Progress and spinners", "Shimmer"] },
  { id: 7, titleKey: "gallery.group.content", summaryKey: "gallery.group.content_summary", icon: FILE_TEXT, sections: ["Text and marks", "Descriptions and markers", "Icons and labels", "Media", "Messaging", "Markdown", "Streaming markdown", "Code editor"] },
  { id: 8, titleKey: "gallery.group.theme", summaryKey: "gallery.group.theme_summary", icon: PALETTE, sections: ["Theme", "Theme colors"] },
];

export function groupOf(id: number): GalleryGroup | null {
  return GROUPS.find((group) => group.id === id) ?? null;
}
