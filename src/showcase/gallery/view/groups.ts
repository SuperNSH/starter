import type { TranslationKey } from "nsh/i18n";
import { FILE_TEXT, LAYERS, LAYOUT_GRID, LOADER, PALETTE, SLIDERS, TABLE_ICON, TEXT_INPUT } from "../../../ui/Icons";

export interface GalleryGroup {
  id: number;
  titleKey: TranslationKey;
  icon: string;
  sections: readonly string[];
}

export const GROUPS: readonly GalleryGroup[] = [
  { id: 1, titleKey: "gallery.group.controls", icon: SLIDERS, sections: ["Buttons", "Native controls", "Controls", "Selection and toggles", "Button menus and groups", "Rating and sliders", "Toolbar", "Keys and tags"] },
  { id: 2, titleKey: "gallery.group.inputs", icon: TEXT_INPUT, sections: ["Fields", "Choices from a list", "Pickers", "More pickers", "Input groups and steps", "Token input", "Focus trap"] },
  { id: 3, titleKey: "gallery.group.overlays", icon: LAYERS, sections: ["Overlays", "Alerts and hover cards"] },
  { id: 4, titleKey: "gallery.group.data", icon: TABLE_ICON, sections: ["Data views", "Trees and tables", "Sectioned list", "Charts", "Navigation rows"] },
  { id: 5, titleKey: "gallery.group.layout", icon: LAYOUT_GRID, sections: ["Surfaces", "Layout", "Tab styles and carousels", "Link and scroll bar", "Empty states"] },
  { id: 6, titleKey: "gallery.group.feedback", icon: LOADER, sections: ["Loading", "Progress and spinners", "Shimmer"] },
  { id: 7, titleKey: "gallery.group.content", icon: FILE_TEXT, sections: ["Text and marks", "Descriptions and markers", "Icons and labels", "Media", "Messaging", "Markdown", "Streaming markdown", "Code editor"] },
  { id: 8, titleKey: "gallery.group.theme", icon: PALETTE, sections: ["Theme", "Theme colors"] },
];

export function groupOf(id: number): GalleryGroup | null {
  return GROUPS.find((group) => group.id === id) ?? null;
}
