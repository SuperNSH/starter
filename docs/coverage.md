# Coverage

Which NSH 0.11 exports the TSX app imports, from the import statements in `App.tsx`, `src/` and `packages/remote-screen`, against the declarations in `.nsh/types/nsh/` (`nsh check` regenerates them). Type-only exports are not listed. `If` and `Each` are globals used throughout. Up to three files are named per export.

An import is not a test: see `docs/STATUS.md` for what was verified.

## nsh

| Export | Used in |
|---|---|
| `announce` | `src/showcase/tutorial/state.ts` |
| `Clipboard` | `src/pages/diagnostics/health.tsx`, `src/shell/Commands.ts`, `src/showcase/ai_chat/render.tsx` and 6 more |
| `Keyboard` | `src/shell/SettingsWindow.tsx`, `src/showcase/platform/keyboard.tsx` |
| `Notifications` | `src/pages/diagnostics/health.tsx`, `src/showcase/platform/notifications.tsx` |
| `Picker` | `src/pages/settings/themes.tsx`, `src/showcase/audio/clip.tsx`, `src/showcase/image_editor/queries.ts` and 3 more |
| `Storage` | `src/shell/FirstRun.tsx`, `src/showcase/floating/state.ts`, `src/showcase/floating/view.tsx` and 7 more |
| `UrlScheme` | `src/shell/DeepLink.ts` |
| `AudioPlayer` | `src/showcase/audio/speaker.ts`, `src/showcase/music/state.ts` |
| `Sound` | `src/showcase/audio/speaker.ts` |
| `safeArea` | `src/ui/Layout.tsx`, `src/ui/TabBar.tsx`, `src/ui/Toast.tsx` and 7 more |
| `keyboardFrame` | `src/showcase/platform/keyboard.tsx`, `src/showcase/platform/view.tsx` |
| `safeAreaInsets` | `src/showcase/platform/device.tsx`, `src/showcase/platform/safe_area.tsx` |
| `token` | `src/ui/AppIcon.tsx`, `src/ui/Art.tsx`, `src/ui/Avatar.tsx` and 163 more |
| `setTheme` | `src/store/appearance/themes.ts` |
| `appInfo` | `App.tsx`, `src/services/manifest.ts`, `src/shell/ExitPrompt.tsx` and 1 more |
| `signal` | `src/ui/Pickers.tsx`, `src/ui/SystemSelect.tsx`, `src/ui/Toast.tsx` and 166 more |
| `computed` | `src/shell/ErrorBanner.tsx`, `src/showcase/analytics/state.ts`, `src/showcase/audio/clip.tsx` and 24 more |
| `linkedSignal` | `src/ui/ColorField.tsx`, `src/ui/DateTime/Month.tsx`, `src/shell/Shell.tsx` |
| `effect` | `src/ui/ActionSheet.tsx`, `src/ui/Alert.tsx`, `src/ui/Focus.ts` and 41 more |
| `batch` | `src/showcase/canvas/bezier.tsx`, `src/showcase/canvas/collab.tsx`, `src/showcase/canvas/graph.tsx` and 7 more |
| `untracked` | `src/ui/Focus.ts`, `src/ui/Toast.tsx`, `src/pages/settings/view.tsx` and 22 more |
| `cleanup` | `src/ui/SystemSelect.tsx`, `src/ui/Toast.tsx`, `src/pages/settings/theme/view.tsx` and 15 more |
| `context` | `src/ui/Glass.tsx`, `src/ui/Layout.tsx`, `src/ui/Motion.ts` and 2 more |
| `mount` | `App.tsx`, `packages/remote-screen/App.tsx` |
| `split` | `src/ui/Avatar.tsx`, `src/ui/Button.tsx`, `src/ui/ButtonGroup.tsx` and 29 more |
| `ErrorBoundary` | `src/shell/PageBoundary.tsx`, `src/showcase/errors/boundary.tsx`, `src/showcase/errors/render.tsx` |
| `View` | `src/ui/ActionSheet.tsx`, `src/ui/Alert.tsx`, `src/ui/AppIcon.tsx` and 259 more |
| `Text` | `src/ui/ActionSheet.tsx`, `src/ui/Alert.tsx`, `src/ui/Button.tsx` and 148 more |
| `Scroll` | `src/ui/DateTime/Wheel.tsx`, `src/ui/Layout.tsx`, `packages/remote-screen/App.tsx` and 9 more |
| `Shader` | `src/ui/LiquidGlass.tsx`, `src/showcase/canvas/shader.tsx`, `src/showcase/shaders/lab.tsx` |
| `Image` | `src/ui/AppIcon.tsx`, `src/ui/Button.tsx`, `src/ui/Carousel.tsx` and 49 more |
| `List` | `src/ui/Layout.tsx`, `src/showcase/ai_chat/thread.tsx`, `src/showcase/lists/chat.tsx` |
| `Canvas` | `src/showcase/audio/clip.tsx`, `src/showcase/audio/live.tsx`, `src/showcase/canvas/bezier.tsx` and 18 more |
| `Path2D` | `src/showcase/canvas/svg.tsx` |
| `CanvasRenderingContext2D` | `src/showcase/audio/draw.ts`, `src/showcase/canvas/bezier.tsx`, `src/showcase/canvas/collab.tsx` and 17 more |
| `WebView` | `src/showcase/canvas/web.tsx` |
| `Video` | `src/showcase/canvas/media.tsx` |
| `windowSize` | `src/ui/Layout.tsx`, `src/pages/home/view.tsx`, `src/pages/settings/appearance/rows.tsx` and 4 more |
| `colorScheme` | `src/ui/Art.tsx`, `src/ui/Button.tsx`, `src/ui/Glass.tsx` and 10 more |
| `setColorScheme` | `src/shell/Commands.ts`, `src/store/appearance/index.ts`, `src/store/appearance/themes.ts` |
| `fontScale` | `src/showcase/platform/device.tsx` |
| `pixelRatio` | `src/showcase/platform/device.tsx` |
| `locale` | `src/ui/DateTime/dates.ts`, `src/showcase/platform/device.tsx` |
| `localeSettings` | `src/ui/DateTime/dates.ts` |
| `lifecycle` | `src/showcase/platform/device.tsx`, `src/store/lifecycle.ts` |
| `network` | `src/shell/Commands.ts`, `src/shell/StatusBar.tsx`, `src/store/connectivity.ts` |
| `platform` | `src/ui/Button.tsx`, `src/ui/ButtonGroup.tsx`, `src/ui/Design.ts` and 70 more |
| `shadersAvailable` | `src/ui/Glass.tsx`, `src/showcase/canvas/shader.tsx` |
| `reduceMotion` | `src/ui/Controls.tsx`, `src/ui/GlassButton.tsx`, `src/ui/Motion.ts` and 7 more |
| `screenReaderEnabled` | `src/showcase/platform/device.tsx` |
| `PanResponder` | `src/showcase/floating/palette.tsx` |
| `createAnimatedValue` | `src/showcase/motion/calm.tsx`, `src/showcase/motion/composite.tsx`, `src/showcase/motion/drag.tsx` and 4 more |
| `createMotion` | `src/showcase/motion/transitions.tsx` |
| `Animated` | `src/showcase/motion/composite.tsx` |
| `Easing` | `src/showcase/motion/composite.tsx`, `src/showcase/motion/springs.tsx` |
| `LayoutAnimation` | `src/shell/Pane.ts`, `src/showcase/motion/drag.tsx`, `src/showcase/motion/reorder.tsx` and 1 more |
| `host` | `packages/remote-screen/src/HostPing.tsx` |
| `keymap` | `src/ui/SystemSelect.tsx`, `src/shell/CommandBar.tsx`, `src/shell/install.ts` and 3 more |

Not imported: `setAccessibilityFocus`, `openUrl`, `registerFont`, `setFpsEnabled`, `setFpsMode`, `MediaSession`, `setSnapToWindowMargin`, `resource`, `Loading`, `Overlay`, `ShaderEffect`, `ShaderTransition`, `ScreenEffect`, `ScreenTransition`, `OffscreenCanvas`, `CanvasGradient`, `horizontalSizeClass`, `verticalSizeClass`, `reservedRegions`, `accentColor`, `fpsEnabled`, `perfStats`, `inputModality`, `setFontScale`, `wakeCount`, `nativeComponent`, `gpuView`, `nativeModule`, `AnimatedNode`, `AnimatedValue`, `motions`.

## nsh/base

| Export | Used in |
|---|---|
| `Accordion` | `src/ui/Collapse.tsx` |
| `AccordionHeader` | `src/ui/Collapse.tsx` |
| `AccordionItem` | `src/ui/Collapse.tsx` |
| `AccordionPanel` | `src/ui/Collapse.tsx` |
| `AccordionTrigger` | `src/ui/Collapse.tsx` |
| `Avatar` | `src/ui/Avatar.tsx` |
| `AvatarGroup` | `src/ui/Avatar.tsx` |
| `Button` | `src/ui/Button.tsx`, `src/ui/ButtonGroup.tsx`, `src/ui/Field.tsx` and 12 more |
| `Calendar` | `src/showcase/lists/calendar.tsx` |
| `Carousel` | `src/ui/Carousel.tsx` |
| `CarouselContent` | `src/ui/Carousel.tsx` |
| `CarouselItem` | `src/ui/Carousel.tsx` |
| `CarouselNext` | `src/ui/Carousel.tsx` |
| `CarouselPagination` | `src/ui/Carousel.tsx` |
| `CarouselPaginationItem` | `src/ui/Carousel.tsx` |
| `CarouselPrevious` | `src/ui/Carousel.tsx` |
| `Checkbox` | `src/ui/Controls.tsx` |
| `Collapsible` | `src/ui/Collapse.tsx` |
| `ColorArea` | `src/ui/Color.tsx` |
| `ColorField` | `src/ui/Color.tsx` |
| `ColorPicker` | `src/ui/Color.tsx` |
| `ColorSlider` | `src/ui/Color.tsx` |
| `Combobox` | `src/ui/Select.tsx` |
| `Command` | `src/ui/Command.tsx`, `src/shell/Palette.tsx` |
| `ContextMenu` | `src/ui/Popups.tsx`, `src/showcase/overlays/view/menus.tsx` |
| `DataTable` | `src/ui/Table.tsx` |
| `DiffView` | `src/ui/Editor.tsx`, `src/showcase/overlays/view/code.tsx` |
| `DockArea` | `src/ui/Dock.tsx`, `src/showcase/overlays/view/dock.tsx` |
| `Editor` | `src/ui/Editor.tsx`, `src/showcase/overlays/view/code.tsx` |
| `HoverCard` | `src/ui/Popups.tsx`, `src/showcase/gallery/view/alerts.tsx`, `src/showcase/overlays/view/hovering.tsx` |
| `Link` | `src/ui/Link.tsx` |
| `Menu` | `src/ui/Popups.tsx`, `src/shell/AccountMenu.tsx`, `src/showcase/overlays/view/menus.tsx` |
| `MenuButton` | `src/ui/SystemSelect.tsx` |
| `MenuItem` | `src/ui/Popups.tsx`, `src/showcase/overlays/view/menus.tsx` |
| `MenuSeparator` | `src/ui/Popups.tsx` |
| `NumberInput` | `src/ui/Number.tsx` |
| `OtpInput` | `src/ui/Number.tsx` |
| `Pagination` | `src/ui/Pagination.tsx` |
| `Popover` | `src/ui/DateTime/Pill.tsx`, `src/ui/Popups.tsx`, `src/showcase/overlays/view/menus.tsx` |
| `Progress` | `src/ui/Controls.tsx` |
| `Radio` | `src/ui/Controls.tsx` |
| `RadioGroup` | `src/ui/Controls.tsx` |
| `ResizablePanel` | `src/ui/Resizable.tsx`, `src/showcase/overlays/view/panels.tsx` |
| `ResizablePanelGroup` | `src/ui/Resizable.tsx`, `src/showcase/overlays/view/panels.tsx` |
| `RichEditor` | `src/ui/Editor.tsx` |
| `Scrollbar` | `src/ui/Scrollbar.tsx` |
| `Select` | `src/ui/Select.tsx` |
| `Sheet` | `src/ui/Sheet.tsx`, `src/showcase/overlays/view/sheet.tsx` |
| `Slider` | `src/ui/RangeSlider.tsx`, `src/ui/Slider.tsx` |
| `Submenu` | `src/ui/Popups.tsx`, `src/showcase/overlays/view/menus.tsx` |
| `Switch` | `src/ui/Controls.tsx` |
| `Tab` | `src/ui/Segmented.tsx` |
| `Table` | `src/ui/Table.tsx` |
| `TableBody` | `src/ui/Table.tsx` |
| `TableCell` | `src/ui/Table.tsx` |
| `TableHead` | `src/ui/Table.tsx` |
| `TableHeader` | `src/ui/Table.tsx` |
| `TableRow` | `src/ui/Table.tsx` |
| `Tabs` | `src/ui/Segmented.tsx` |
| `TextView` | `src/ui/Editor.tsx`, `src/showcase/gallery/view/markdown.tsx`, `src/showcase/overlays/view/code.tsx` |
| `Toast` | `src/ui/Toast.tsx`, `src/showcase/overlays/view/toasts.tsx` |
| `ToastStack` | `src/ui/Toast.tsx`, `src/showcase/overlays/view/toasts.tsx` |
| `Toggle` | `src/ui/Tabs.tsx` |
| `ToggleGroup` | `src/ui/Tabs.tsx` |
| `Toolbar` | `src/ui/Tabs.tsx` |
| `ToolbarGroup` | `src/ui/Tabs.tsx` |
| `ToolbarSeparator` | `src/ui/Tabs.tsx` |
| `Tooltip` | `src/ui/Popups.tsx`, `src/showcase/overlays/view/hovering.tsx` |
| `Tree` | `src/ui/Tree.tsx` |
| `AlertDialog` | `src/ui/ActionSheet.tsx`, `src/ui/Alert.tsx`, `src/ui/Dialog.tsx` and 3 more |
| `ToastManager` | `src/ui/Toast.tsx`, `src/showcase/overlays/view/toasts.tsx` |
| `Input` | `src/ui/Field.tsx`, `src/ui/Form.tsx`, `packages/remote-screen/src/ui.tsx` and 1 more |
| `createNavStack` | `src/showcase/forms/view.tsx`, `src/store/nav.ts` |
| `NavStack` | `src/shell/Shell.tsx`, `src/showcase/forms/view.tsx` |
| `NavPage` | `src/shell/FirstRun.tsx`, `src/shell/PageScreen.tsx`, `src/showcase/forms/settings.tsx` and 1 more |
| `Dialog` | `src/ui/ActionSheet.tsx`, `src/ui/Alert.tsx`, `src/ui/Dialog.tsx` and 4 more |

Not imported: `ColorEyeDropper`, `ColorSwatch`, `DatePicker`, `EmojiPicker`, `MenuBar`, `ShortcutInput`, `SplitView`, `TableCaption`, `TableFooter`, `Terminal`, `TimeField`, `TitleBar`, and the rich editor's commands, plugins and extensions (`src/ui/Editor.tsx` uses `RichEditor` alone).

## nsh/desktop

| Export | Used in |
|---|---|
| `Application` | `src/shell/Back.ts`, `src/shell/Commands.ts`, `src/shell/DeepLink.ts` and 3 more |
| `openPath` | `src/pages/diagnostics/health.tsx`, `src/shell/Commands.ts` |
| `FileDialog` | `src/showcase/image_editor/queries.ts`, `src/showcase/platform/files.tsx` |
| `Window` | `App.tsx`, `src/shell/Chrome.ts`, `src/shell/Palette.tsx` and 3 more |
| `currentWindow` | `src/ui/WindowButtons.tsx`, `src/shell/Palette.tsx`, `src/showcase/platform/desktop.tsx` |
| `titleBar` | `src/ui/WindowButtons.tsx`, `src/shell/PageScreen.tsx` |
| `Menu` | `src/ui/SystemSelect.tsx`, `src/pages/settings/themes.tsx`, `src/shell/Chrome.ts` and 1 more |
| `Tray` | `src/shell/Tray.ts` |
| `GlobalShortcut` | `src/shell/Tray.ts` |

Not imported: `revealPath`, `moveToTrash`, `isAvailable`, `displays`, `windows`, `focusedWindow`, `windowState`.

## nsh/mobile

| Export | Used in |
|---|---|
| `BackHandler` | `src/shell/Back.ts` |

Not imported: `TabBar`, `AppSettings`, `Haptics`, `isAvailable`, `Icon`, `InputAccessoryView`.

## nsh/updater

| Export | Used in |
|---|---|
| `checkForUpdate` | `src/services/updater.ts` |
| `downloadUpdate` | `src/services/updater.ts` |
| `installAndRestart` | `src/services/updater.ts` |

Not imported: `installOnQuit`, `promptForUpdate`, `checkForPackage`, `downloadPackage`, `restartToPackage`, `runningPackage`, `checkForExtension`, `downloadExtension`, `installedExtensions`, `shellInfo`.
