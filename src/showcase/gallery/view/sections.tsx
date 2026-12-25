import type { Signal } from "nsh";
import { entry, type Entry } from "./navigator";
import { ButtonsSection, ChoicesSection, TextSection } from "./basics";
import { ControlsSection, FieldsSection, NavRowsSection, PickersSection, SelectionSection } from "./inputs";
import { PickersMoreSection } from "./pickers_more";
import { OverlaysSection } from "./overlays";
import { DataSection, LinkSection, SurfacesSection } from "./surfaces";
import { LayoutSection } from "./layout_parts";
import { LoadingSection } from "./loading";
import { MessagingSection } from "./messaging";
import { MediaSection } from "./media";
import { MarkdownSection } from "./markdown";
import { ThemeSection } from "./theme_tokens";
import { ThemeColorsSection } from "./theme_colors";
import { KeysTagsSection } from "./keys_tags";
import { ButtonGroupsSection } from "./button_groups";
import { IconsLabelsSection } from "./icons_labels";
import { ToolbarSection } from "./toolbar";
import { RatingsSection } from "./ratings";
import { InputGroupsSection } from "./input_groups";
import { TokensSection } from "./tokens";
import { TextMoreSection } from "./text_more";
import { FocusTrapSection } from "./focus_trap";
import { CodeEditorSection } from "./code_editor";
import { StreamSection } from "./stream";
import { CompanyListSection } from "./company_list";
import { TablesMoreSection } from "./tables_more";
import { TabStylesSection } from "./tab_styles";
import { ChartsSection } from "./charts";
import { ShimmerSection } from "./shimmer";
import { EmptyStatesSection } from "./empty_states";
import { AlertsSection } from "./alerts";
import { RingsSection } from "./rings";
import { BottomSheetSection } from "./bottom_sheet";
import { SharedElementSection } from "./shared_element";

export interface OverlaySignals {
  openDialog: Signal<boolean>;
  openSheet: Signal<boolean>;
  openFormSheet: Signal<boolean>;
  openFullDialog: Signal<boolean>;
}

export function sectionEntries(overlays: OverlaySignals): Entry[] {
  return [
    entry("Buttons", "press variant size disabled", () => <ButtonsSection />),
    entry("Choices from a list", "select combobox fruit tags", () => <ChoicesSection />),
    entry("Text and marks", "title body badge skeleton code", () => <TextSection />),
    entry("Fields", "input text password multiline", () => <FieldsSection />),
    entry("Controls", "switch checkbox radio slider", () => <ControlsSection />),
    entry("Selection and toggles", "tabs toggle avatar", () => <SelectionSection />),
    entry("Navigation rows", "nav list row", () => <NavRowsSection />),
    entry("Pickers", "date calendar time number otp color", () => <PickersSection />),
    entry("Overlays", "menu popover tooltip dialog sheet toast command", () => <OverlaysSection {...overlays} />),
    entry("Data views", "table data tree pagination", () => <DataSection />),
    entry("Surfaces", "card accordion collapsible carousel resizable dock", () => <SurfacesSection />),
    entry("Link and scroll bar", "link url scrollbar", () => <LinkSection />),
    entry("Layout", "breadcrumb group stat split", () => <LayoutSection />),
    entry("Loading", "spinner progress skeleton empty", () => <LoadingSection />),
    entry("Messaging", "chat bubble reply", () => <MessagingSection />),
    entry("Media", "avatar image attachment", () => <MediaSection />),
    entry("Markdown", "markdown preview source", () => <MarkdownSection />),
    entry("Theme", "token color radius type spacing", () => <ThemeSection />),
    entry("Keys and tags", "kbd shortcut keyboard tag badge", () => <KeysTagsSection />),
    entry("Button menus and groups", "split dropdown menu group segmented selection", () => <ButtonGroupsSection />),
    entry("Icons and labels", "icon lucide size label highlight mask", () => <IconsLabelsSection />),
    entry("Toolbar", "toolbar mixed controls select search toggle", () => <ToolbarSection />),
    entry("Rating and sliders", "rating stars range slider vertical logarithmic", () => <RatingsSection />),
    entry("Input groups and steps", "input group prefix suffix addon stepper wizard steps", () => <InputGroupsSection />),
    entry("Token input", "token mention command composer reference", () => <TokensSection />),
    entry("More pickers", "combobox limit select group grouped", () => <PickersMoreSection />),
    entry("Descriptions and markers", "description list marker highlight clamp lines text view", () => <TextMoreSection />),
    entry("Focus trap", "focus trap tab keyboard", () => <FocusTrapSection />),
    entry("Code editor", "editor large text go to line soft wrap", () => <CodeEditorSection />),
    entry("Streaming markdown", "stream markdown fade copy block", () => <StreamSection />),
    entry("Sectioned list", "list section search lazy load more companies sticky", () => <CompanyListSection />),
    entry("Trees and tables", "tree keyboard table bordered caption footer invoices", () => <TablesMoreSection />),
    entry("Tab styles and carousels", "tabs underline pill outline segmented carousel vertical looping", () => <TabStylesSection />),
    entry("Charts", "chart candlestick radar stacked bar plot", () => <ChartsSection />),
    entry("Theme colors", "theme color browser tree category token swatch copy", () => <ThemeColorsSection />),
    entry("Shimmer", "shimmer loading highlight sweep", () => <ShimmerSection />),
    entry("Empty states", "empty state blank no results outline background avatar", () => <EmptyStatesSection />),
    entry("Alerts and hover cards", "alert banner alert dialog confirm permission hover card timing", () => <AlertsSection />),
    entry("Progress and spinners", "circular ring spinner loading button progress", () => <RingsSection />),
    entry("Bottom sheet", "bottom sheet drag detent expand swipe", () => <BottomSheetSection />),
    entry("Shared element", "shared element transition hero animate screen", () => <SharedElementSection />),
  ];
}
