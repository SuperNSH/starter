# Coverage

Every `nsh_core` and `nsh_base` element export on NSH 0.4.0 (e626a8d), and where this app uses it. The app now builds on NSH 0.8.0; the exports 0.5.0 and 0.6.0 added are listed apart below, and nothing here lists what 0.7 or 0.8 added. The list comes from the generated declarations in `.nsh/types/nsh/` (regenerate them with `nsh check` at the repo root if `.nsh/` is missing) cross-checked against the 0.4.0 crate sources. The "Used in" column is a grep over `src/` and `packages/remote-screen/` for the Rust factory (`snake_case(`) or the TSX tag.

The Rust constructors are what screens call (`use nsh_core::prelude::*`; `nsh_base` exports the same components as lowercase factory functions — `button()`, `tree()`, `virtual_list()` — next to their PascalCase types); the TSX names are the `nsh` package's exports, which mirror the same crates. The tables use the export names from the generated declarations; both surfaces are listed because the app ships both (Rust root plus the TSX remote-screen package).

Status: a mid-build snapshot, partly refreshed. Rows marked *real* name files the grep found on the last refresh (December 2026, three per row at most). Rows still marked *planned* were not re-audited: their names are too common for a grep to settle (rich-editor commands, capability modules) or nothing in the app uses them yet. The rows changed on 2026-12-02 were checked at 4036af6 with `grep -rn -F '<symbol>' src`; the file:line for each is in the commit that changed this file.

## nsh_core elements

| Rust (prelude) | TSX (`nsh`) | Used in | Notes |
|---|---|---|---|
| `view()` | `<View>` | everywhere (every screen); TSX: the remote-screen package | The base layout element. |
| `text()` | `<Text>` | everywhere; TSX: the remote-screen package | The only way to render a string. |
| `image()` | `<Image>` | real: `src/showcase/canvas/media.rs`, `src/showcase/gallery/view/media.rs`, `src/showcase/image_editor/stage.rs` and more | `Image` also carries module members (cache/size helpers: `image_size`, `prefetch_image`). |
| `canvas()` | `<Canvas>` | real: `src/showcase/audio/view/clip.rs`, `src/showcase/audio/view/live.rs`, `src/showcase/canvas/bezier.rs` and more | Painter runs when signals it reads change. |
| `svg()` | — (Rust only) | real: `src/ui/button.rs`, `src/ui/tab_bar.rs`, `src/showcase/canvas/svg.rs` and more | |
| `video()` | `<Video>` | real: `src/showcase/canvas/media.rs` | `Video` is a component with a `VideoRef`. |
| `web_view()`, `web_view_html()` | `<WebView>` | real: `src/showcase/canvas/web.rs` | Needs the `webview` capability. |
| `scroll()` | `<Scroll>` | real: `src/ui/layout.rs`, `src/ui/scrollbar.rs`, `src/showcase/ai_chat/render.rs` and more | |
| `overlay()` | `<Overlay>` | real: `src/showcase/image_editor/stage.rs`, `src/showcase/overlays/toasts.rs`, `src/showcase/tutorial/overlay.rs` and more | |
| `virtual_list()` | `<List>` | real: `src/showcase/data/feed.rs` (feed rows), `src/showcase/lists/orders.rs` (infinite orders) | TSX `List` recycles rows; keep per-item state in the data. |
| `shader()` | `<Shader>` | real: `src/showcase/canvas/shader.rs`, `src/showcase/shaders/lab.rs` | Reading `nsh.time` animates it. |
| `shader_effect()` | `<ShaderEffect>` | planned: canvas (animated canvas) | Draws children through a WGSL `shade`. |
| `shader_transition()` | `<ShaderTransition>` | planned: motion (transition demo) | |
| `screen_effect()` | `<ScreenEffect>` | planned: platform (device page) | Blur/material behind children. |
| `screen_transition()` | `<ScreenTransition>` | planned: motion | |
| `input_accessory_view()` | `nsh/mobile` `InputAccessoryView` | planned: forms (keyboard flow) | See the `nsh/mobile` table below. |
| — | `<ErrorBoundary>` | planned: shell (root) | Rust side handles component errors with `catch_error`. |
| `each()` | `<Each>` (global) | real: throughout `src/` | A global in TSX — importing it is a type error. |
| — | `<If>` (global) | TSX: the remote-screen package; planned: overlays, data | Same: a global, never imported. |

Module and framework surfaces of `nsh_core` — not elements, but the rest of the `nsh` export list, which the same accounting covers. Rust screens call most of these through the prelude (lowercase names); the TSX names are the `nsh` package's exports.

| Surface | Exports | Used in |
|---|---|---|
| Animation values | `Animated`, `AnimatedNode`, `AnimatedValue`, `createAnimatedValue`, `createMotion`/`Motion`, `Easing` | planned: motion (springs, driven values) |
| Layout animation | `LayoutAnimation` | real: `src/showcase/music/view/playlist.rs:112`, `src/showcase/motion/drag_drop.rs:61` |
| Gestures | `PanResponder` | planned: motion (drag, pinch, rotate) |
| Motion settings | `reduceMotion`, `motions` | real: `reduce_motion()` in `src/ui/button.rs:114` and `src/showcase/infinite_canvas/state.rs:276`; `motions` planned: motion |
| Canvas types | `CanvasGradient`, `CanvasRenderingContext2D`, `Path2D` | planned: canvas (the drawing app's paint and paths) |
| Accessibility | `announce`, `setAccessibilityFocus`, `screen_reader` (TSX `screenReaderEnabled`) | planned: platform (accessibility page) |
| Native bridging | `nativeComponent`, `nativeModule`, `split` | planned: the TSX entry's import of the crate's `#[native_module]` export; `split` in the ui wrappers that pass props through |
| Capability modules | `Clipboard`, `Keyboard`, `Picker`, `Speech` (+ `SpeechSession`), `Storage`, `host`, `keymap`, `lifecycle`, `openUrl` | planned: platform (device page), foundation (tasks, file logging), shell (keymap, lifecycle), overlays (host surfaces) |
| Environment accessors | `safeArea`/`safeAreaInsets()`, `keyboardFrame`, `colorScheme`/`setColorScheme`, `locale`, `pixelRatio`, `fontScale`, `platform`, `windowSize`, `is_desktop`, `is_catalyst` | real: `font_scale()` (`src/showcase/platform/device.rs:94`), `pixel_ratio()` (`:97`), `set_color_scheme` (`src/store/appearance.rs:27`), `is_desktop()` (`src/ui/layout.rs:162`); the rest planned: platform (device page), shell (density and navigation adaptation) |
| Framework functions | `signal`, `computed`, `effect`, `batch`, `untracked`, `cleanup`, `resource`, `context`, `token`, `mount`, `spawn`, `timer`, and Rust's `native_module` macro | real: signals, effects and `each` throughout `src/`; `mount` real: the remote-screen package's `App.tsx`; the rest land with their feature pages |

The capability modules' per-target behavior is accounted by the platform area's `tests/platform.rs` (planned until that area lands it), and `docs/STATUS.md` records the per-target gaps.

## nsh_base elements

Grouped rows name every export of a family; parts with nothing to say of their own share the row.

| Export(s) | Used in |
|---|---|
| `Accordion`, `AccordionHeader`, `AccordionItem`, `AccordionPanel`, `AccordionTrigger` | real: `src/ui/collapse.rs` |
| `AlertDialog` | real: `src/ui/dialog.rs`, `src/showcase/overlays/dialog_section.rs`, `src/native/kit/surfaces.rs` |
| `Avatar`, `AvatarGroup` | real: `src/ui/avatar.rs`, `src/showcase/multiuser/view/panels.rs`, `src/showcase/overlays/hovering.rs` |
| `Button` | real: the `button()` factory in `src/showcase/data/feed.rs`, `src/showcase/lists/`, `src/shell/back.rs`; TSX: the remote-screen package wraps `nsh/base`'s `Button` in its own `ui.tsx` |
| `Calendar` | real: `src/ui/pickers.rs`, `src/showcase/lists/calendar_view.rs` |
| `Carousel`, `CarouselContent`, `CarouselItem`, `CarouselNext`, `CarouselPagination`, `CarouselPaginationItem`, `CarouselPrevious` | real: the lists page's carousel demo (`src/showcase/lists/`) |
| `Checkbox` | real: `src/ui/controls.rs`, `src/showcase/forms/sign_up/rows_inputs.rs` |
| `Collapsible` | real: `src/ui/collapse.rs` |
| `ColorArea`, `ColorEyeDropper`, `ColorField`, `ColorPicker`, `ColorSlider`, `ColorSwatch` | real: `src/ui/color.rs`, `src/showcase/canvas/sketch.rs`, `src/showcase/forms/sign_up/rows_inputs.rs` |
| `Combobox` | real: `src/ui/select.rs`, `src/showcase/forms/sign_up/rows_pickers.rs` |
| `Command` | real: `src/ui/command.rs:4` |
| `ContextMenu` | real: `src/ui/popups.rs`, `src/showcase/overlays/menus.rs`, `src/showcase/platform/desktop_card.rs` |
| `DataTable` | real: the quotes table (`src/showcase/lists/quotes.rs`) |
| `DatePicker` | real: `src/ui/pickers.rs` |
| `Dialog` | real: `src/ui/dialog.rs`, `src/showcase/overlays/dialog_section.rs`, `src/shell/back.rs` and more |
| `DiffView` | real: `src/ui/editor.rs`, `src/showcase/overlays/code_sections.rs` |
| `DockArea` | real: `src/ui/dock.rs`, `src/showcase/overlays/dock_section.rs` |
| `Editor` | real: `src/ui/editor.rs`, `src/showcase/infinite_canvas/view.rs`, `src/showcase/overlays/code_sections.rs` |
| `HoverCard` | real: `src/ui/popups.rs`, `src/showcase/overlays/hovering.rs` |
| `Input` | real: `src/ui/field.rs`, `src/ui/form.rs`, `src/showcase/ai_chat/composer.rs` and more |
| `Link` | planned: data (detail), platform |
| `Menu`, `MenuItem`, `MenuSeparator`, `Submenu` | real: `src/ui/desktop.rs`, `src/ui/popups.rs`, `src/showcase/overlays/menus.rs` and more |
| `NavStack`, `NavPage` (+ `createNavStack`) | real: `src/showcase/forms/settings.rs`, `src/showcase/forms/sign_up/mod.rs`, `src/showcase/forms/sign_up/screen.rs` and more |
| `NumberInput` | real: `src/ui/number.rs`, `src/showcase/forms/settings.rs`, `src/showcase/forms/sign_up/rows_inputs.rs` |
| `OtpInput` | real: `src/ui/number.rs`, `src/showcase/forms/sign_up/rows_inputs.rs` |
| `Pagination` | real: `src/ui/pagination.rs` |
| `Popover` | real: `src/ui/popups.rs`, `src/showcase/overlays/menus.rs` |
| `Progress` | real: `src/ui/controls.rs`, `src/showcase/gallery/view/inputs.rs`, `src/showcase/gallery/view/loading.rs` and more |
| `Radio`, `RadioGroup` | real: `src/ui/controls.rs`, `src/showcase/forms/settings.rs`, `src/showcase/forms/sign_up/rows_pickers.rs` |
| `ResizablePanel`, `ResizablePanelGroup` | real: `src/ui/resizable.rs`, `src/showcase/overlays/panels.rs` |
| `RichEditor` | real: `src/ui/editor.rs`, `src/showcase/forms/sign_up/rows_inputs.rs`, `src/showcase/forms/sign_up/screen.rs` |
| Rich editor session, schema and extension builders: `createRichEditor`, `defineSchema`, `starterSchema`, `defineExtension`, `richExtension` | planned: forms — the session the screen drives and the schema it edits with |
| Rich editor types: `RichEditorPlugin`, `RichEditorSession`, `RichImage`, `RichLink`, `RichSchema`, `RichTable`, `RichTableCell`, `RichTableHeader`, `RichTableRow`, `RichTextStyle` | planned: forms — the types the screen's session and schema are built from |
| Kits: `StarterKit`, `RichExtension`, `TableKit` | planned: forms — the kits the editor screen composes |
| StarterKit extension components: `Blockquote`, `Bold`, `BulletList`, `Code`, `CodeBlock`, `Document`, `HardBreak`, `Heading`, `Highlight`, `History`, `HorizontalRule`, `Italic`, `ListKeymap`, `OrderedList`, `Paragraph`, `Strike`, `Subscript`, `Superscript`, `TaskItem`, `TaskList`, `TextAlign`, `TrailingNode`, `Typography`, `Underline` | planned: forms — the marks, nodes and behaviors StarterKit brings; any the screen never exercises gets a reason at the final audit |
| Rich editor commands: `addColumnAfter`, `addColumnBefore`, `addRowAfter`, `addRowBefore`, `chain`, `characterCount`, `clearNodes`, `command`, `cut`, `deleteColumn`, `deleteCurrentNode`, `deleteNode`, `deleteRange`, `deleteRow`, `deleteTable`, `exitSuggestion`, `extendMarkRange`, `first`, `fixTables`, `focus`, `goToNextCell`, `goToPreviousCell`, `insertContent`, `insertContentAt`, `insertMention`, `insertTable`, `insertText`, `joinItemBackward`, `joinItemForward`, `lift`, `liftListItem`, `mergeCells`, `mergeOrSplit`, `moveTableColumn`, `moveTableRow`, `redo`, `replaceSuggestion`, `resetAttributes`, `scrollIntoView`, `selectAll`, `setBlockType`, `setCellAttribute`, `setCellSelection`, `setCharacterLimit`, `setColumnWidth`, `setLink`, `setMark`, `setMeta`, `setNode`, `setNodeAttribute`, `setNodeSelection`, `setRowHeight`, `setTextSelection`, `sinkListItem`, `splitCell`, `splitListItem`, `toggleHeaderCell`, `toggleHeaderColumn`, `toggleHeaderRow`, `toggleLink`, `toggleList`, `toggleMark`, `toggleNode`, `toggleWrap`, `undo`, `unsetAllMarks`, `unsetLink`, `unsetMark`, `updateAttributes`, `wrapIn`, `wrapInList` | planned: forms — the editor screen exercises these through its session; any command the screen never touches is listed here with a reason at the final audit |
| Rich editor plugins and input rules: `baseKeymap`, `history`, `inputRules`, `keymap`, `link`, `markRule`, `markdown`, `markdownRules`, `starterKeymap`, `starterKit`, `suggestion`, `textRule`, `textblockRule`, `typographyRules`, `wrappingRule`, `withMention` | planned: forms — the plugin set the editor screen composes; unused plugins get a reason at the final audit |
| `Scrollbar` | real: `src/ui/scrollbar.rs`, `src/showcase/gallery/view/surfaces.rs` |
| `Select` | real: `src/ui/select.rs:4` |
| `Sheet` | real: `src/ui/sheet.rs`, `src/showcase/floating/view.rs`, `src/showcase/overlays/sheet_section.rs` |
| `Slider` | real: `src/ui/controls.rs`, `src/showcase/audio/view/parts.rs`, `src/showcase/forms/settings.rs` and more |
| `Switch` | real: `src/ui/controls.rs`, `src/showcase/analytics/view.rs`, `src/showcase/data/devtools.rs` and more |
| `Tab`, `Tabs` | real: `src/ui/tabs.rs:5` |
| `Table`, `TableBody`, `TableCaption`, `TableCell`, `TableFooter`, `TableHead`, `TableHeader`, `TableRow` | real: `src/ui/table.rs`, `src/showcase/lists/orders.rs` |
| `TextView` | real: `src/ui/editor.rs`, `src/showcase/overlays/code_sections.rs` |
| `TimeField` | real: `src/ui/pickers.rs`, `src/showcase/forms/sign_up/rows_pickers.rs` |
| `Toast`, `ToastStack` | real: `src/ui/toast.rs`, `src/showcase/overlays/toasts.rs` |
| `ToastManager` | real: `src/ui/toast.rs:82` (the headless store the toast stack renders from) |
| `Toggle`, `ToggleGroup` | real: `src/ui/tabs.rs:5`, `:92` (`toggle_group()`) |
| `Toolbar`, `ToolbarGroup`, `ToolbarSeparator` | real: `src/ui/tabs.rs`, `src/showcase/floating/view.rs`, `src/showcase/image_editor/toolbar.rs` and more |
| `Tooltip` | real: `src/ui/popups.rs`, `src/showcase/gallery/view/surfaces.rs`, `src/showcase/overlays/hovering.rs` and more |
| `Tree` | real: the workspace tree demo (`src/showcase/lists/tree.rs`) |
| Plot family: `Arc`, `Area`, `Bar`, `Cell`, `Dot`, `Grid`, `Line`, `Pie`, `Plot`, `PlotAppearScope`, `PlotAxis`, `PlotLabel`, `RadialGrid`, `RadialLine`, `Rule`, `Sankey`, `Treemap` | real for `plot`, `area`, `line`, `bar`: `src/showcase/analytics/kpis.rs:4`, `src/showcase/analytics/detail.rs:4` (`nsh_base::plot`); the rest planned: canvas (Plot charts). Any chart type with no screen gets its reason at audit. |

## nsh/mobile

| Export | Used in |
|---|---|
| `TabBar` | real: `src/ui/tab_bar.rs:5` |
| `InputAccessoryView` | planned: forms (keyboard flow) |
| `BackHandler` | planned: shell (Android back order) |

## nsh/desktop

| Export | Used in |
|---|---|
| `Window` | planned: shell (window assembly). On 0.5.0 the Rust side drives the main window through `main_window()` (`WindowRef`): `src/ui/desktop.rs`, `src/shell/chrome.rs`, `src/showcase/platform/desktop_card.rs` |
| `Menu` | planned: shell (application menus) |
| `titleBar` | real: `title_bar()` in `src/ui/desktop.rs:50` |
| `isAvailable` | planned: shell, platform |

## Unused elements

No element is marked unused yet. Rows still marked planned have no hit in `src/` at 4036af6 for these names: `Link` (nsh_base), `shader_effect`, `PanResponder`, `BackHandler`, `input_accessory_view`, `announce`. The final audit moves anything the finished screens never touch into this section, each with its reason; an element is only "unused" here with a sentence saying why, never silently.

## New in 0.5.0, not yet used

The port to 0.5.0 adopted no new feature beyond what compiling required; since then the notifications card, URL-scheme deep links, the tray and global shortcut, the audio player, and app quit and second-instance handling use the rows marked below. These exports are new in 0.5.0 (a diff of the `pub use` lists in `crates/nsh-base/src/lib.rs` and `crates/nsh-core/src/lib.rs`, and of the `pub fn`/`struct`/`enum` names in `crates/nsh-core/src/element/`, between the v0.4.0 and v0.5.0 tags). They are follow-ups, not gaps in the port.

| Export | Crate | Note |
|---|---|---|
| `EmojiPicker`, `emoji_picker`, `EmojiPickerApi`/`Element`/`Event`/`Props`, `EmojiEntry`, `EmojiGroup`, `EmojiGroupId`, `EmojiGroupLabels`, `EmojiSkinTone`, `EmojiAnnotation`, `EMOJI_DATA` | nsh_base | searchable emoji selection |
| `Terminal`, `terminal`, `TerminalApi`/`Element`/`Event`/`Props`, `TerminalEmulator`, `TerminalEmulatorEvent`, `TerminalEmulatorFactory`, `TerminalColor`, `TerminalCursor`, `TerminalLine`, `TerminalModes`, `TerminalRun`, `TerminalSize`, `TerminalStyle`, `VtEmulator` | nsh_base | the `Terminal` component |
| `MenuList`, `menu_list`, `MenuListElement`, `MenuListEntry`, `MenuListProps`, `SubmenuEvent` | nsh_base | |
| `TextViewApi`, `TextViewSelectionEvent`, `TextSelectionFormat`, `TextSelectionOptions` | nsh_base | selection as plain text, Markdown, HTML |
| `window()`/`Window`, `open_window`, `OpenChange`, window kinds; `WindowRef` beyond the main window (`current_window`, `on_close_press`, `on_mode_change`, `on_bounds_change`, `set_placement`, `request_attention`, ...) | nsh_core | multi-window; the port uses only `main_window()` |
| `Tray`, `tray`, `set_tray`, `TrayClickEvent`, `register_global_shortcut`, `unregister_global_shortcut`, `unregister_all_global_shortcuts` | nsh_core | used on Windows and Linux: `set_tray` (`src/shell/tray.rs:44`), `register_global_shortcut` (`src/shell/tray.rs:55`); `TrayClickEvent` and the unregister functions not used. macOS uses the AppKit command bar instead (`docs/gpui-starter-parity.md`) |
| `show_notification`, `close_notification`, `next_notification_press`, `notification_permission`, `request_notification_permission`, `set_badge`, `mod notifications` | nsh_core | `notification_permission`, `request_notification_permission`, `show_notification` and `Notification` are used in `src/showcase/platform/notifications_card.rs`; the rest (`close_notification`, `next_notification_press`, `set_badge`) are not: the card sends one test notification and does not react to presses |
| `Sound`, `SoundSource`, `AudioPlayer`, `audio_player`, `audio_available`, `PlayerState`, `AudioFailure`, `mod audio` | nsh_core | used: `audio_player` in `src/showcase/music/output.rs:129` and `src/showcase/audio/speaker.rs:123`, `Sound` in `speaker.rs:68` |
| `Haptic`, `HapticImpact`, `HapticNotification`, `haptic` | nsh_core | |
| `url_scheme`, `url_schemes`, `next_url_scheme_open`, `app_url`, `set_app_url`, `next_app_url_change`, `mod url_scheme` | nsh_core | `next_url_scheme_open` is used in `src/shell/deep_link.rs` (`nsh.json` `schemes`); the app-address functions are web-only history and are not used |
| `on_app_quit`, `quit`, `restart`, `mod restart`, `mod single_instance`, `next_second_instance`, `next_open_files`, `mod file_type` | nsh_core | lifecycle, single instance, file associations. Used: `on_app_quit` (`src/shell/shutdown.rs:25`), `quit` (`src/shell/chrome.rs:105`), `next_second_instance` (`src/shell/deep_link.rs:60`); `restart`, `next_open_files` and `file_type` not used |
| `with_updater` | nsh_core | the updater |
| `pick_files`, `data_dir`, `register_font`, `set_locale`, `translations`, `mod i18n`, `run_on_main_thread`, `mod main_thread` | nsh_core | used: `pick_files` (`src/showcase/shaders/viewer.rs:221`), `data_dir` (`src/lib.rs:83`). `set_locale` in `src/store/locale.rs:35` is rust-i18n's, not this one; the rest not used |
| `focus_visible`, `tooltip`, `on_click`, `WheelEvent`, `WheelDelta`, `PointerType`, `FileDragEvent`, `reveal`, `RevealOptions`, `ScrollAlignment`, `ListAlignment`, `ListScrollPosition`, `initial_scroll_at_end`, `measure_scroll_position` | nsh_core | styling, events, scrolling |
| `MacOsBackdrop`, `MacOsBackdropBlending`, `MacOsBackdropMaterial`, `MacOsBackdropState`, `WebElement`, `WebLoad`, `evaluate`, `EvaluateOptions`, `Evaluation`, `web_view_available`, `web_evaluate_available`, `EditAction`, `open_edit_menu`, `close_edit_menu`, `insert_text` | nsh_core | |

Removed in 0.5.0, and ported: `close_window`, `set_frame`, `set_title`, `set_title_bar`, `toggle_maximize` (now `WindowRef` methods and `WindowAttributes`). Also removed, never used here: `order_front`, `set_level`, `set_menu_bar_visibility`, `toggle_full_screen`.

## New in 0.6.0, not yet used

A diff of the `pub use` lists in `crates/nsh-base/src/lib.rs` and `crates/nsh-core/src/lib.rs`, and of the `pub fn`/`struct`/`enum` names in `crates/nsh-core/src/element/`, between the v0.5.0 and v0.6.0 sources, checked against a grep of `src/` and `packages/` at 4036af6 (no hit for any row except where the row says otherwise). The plan covers what 0.4.0 shipped, so these are additions beyond it, not gaps.

| Export | Crate | Note |
|---|---|---|
| `MenuButton`, `menu_button`, `MenuButtonElement`/`Event`/`Item`/`Props` | nsh_base | a button that opens a menu |
| `SplitView`, `split_view`, `SplitViewElement`/`Event`/`Props`, `ColumnVisibility` | nsh_base | master-detail columns |
| `SheetDetent`, `AlertDialogAnswer`, `ContextMenuEvents`, `DataTableCellClass`, `DataTableColumnPress`, `TextViewTaskPressEvent` | nsh_base | detents, event types and DataTable hooks of existing components |
| `share`, `share_available`, `mod share`, the `share` capability | nsh_core | the system share sheet |
| `open_auth_session`, `close_auth_session`, `mod auth_session` | nsh_core | used: `open_auth_session` for OAuth sign-in in `src/store/session.rs:153`; `close_auth_session` not used |
| `launch_at_login`, `set_launch_at_login`, `on_quit_request`, `set_quit_request_options`, `cancel_quit_request` | nsh_core | desktop lifecycle |
| `ClipboardItem`, `set_clipboard_item`, `with_clipboard_images` | nsh_core | rich clipboard content; the clipboard card is text and image only |
| `HeaderItem`, `header_right_items`, `PinchEvent`, `KeyEvent`, `FpsMode`, `set_fps_mode`, `perf_stats`, `wake_count`, `log_file`, `mod list_diff` | nsh_core | header items, input events and monitors. `PinchEvent` used: `src/showcase/infinite_canvas/board.rs:156`, `src/showcase/shaders/viewer.rs:197`. `KeyEvent` has one grep hit, not checked. The rest: no hit |
