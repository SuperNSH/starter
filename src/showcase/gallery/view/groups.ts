import type { TranslationKey } from "nsh/i18n";

export interface GalleryGroup {
  id: number;
  titleKey: TranslationKey;
  sections: readonly string[];
}

export const GROUPS: readonly GalleryGroup[] = [
  { id: 1, titleKey: "gallery.group.controls", sections: ["Buttons", "Native controls", "Controls", "Selection and toggles", "Button menus and groups", "Rating and sliders", "Toolbar", "Keys and tags"] },
  { id: 2, titleKey: "gallery.group.inputs", sections: ["Fields", "Choices from a list", "Pickers", "More pickers", "Input groups and steps", "Token input", "Focus trap"] },
  { id: 3, titleKey: "gallery.group.overlays", sections: ["Overlays", "Alerts and hover cards"] },
  { id: 4, titleKey: "gallery.group.data", sections: ["Data views", "Trees and tables", "Sectioned list", "Charts", "Navigation rows"] },
  { id: 5, titleKey: "gallery.group.layout", sections: ["Surfaces", "Layout", "Tab styles and carousels", "Link and scroll bar", "Empty states"] },
  { id: 6, titleKey: "gallery.group.feedback", sections: ["Loading", "Progress and spinners", "Shimmer"] },
  { id: 7, titleKey: "gallery.group.content", sections: ["Text and marks", "Descriptions and markers", "Icons and labels", "Media", "Messaging", "Markdown", "Streaming markdown", "Code editor"] },
  { id: 8, titleKey: "gallery.group.theme", sections: ["Theme", "Theme colors"] },
];

export function groupOf(id: number): GalleryGroup | null {
  return GROUPS.find((group) => group.id === id) ?? null;
}
