# Glass surface audit

Date: 2026-12-26. nsh 0.11.0 (02c8f4f). Interface style: Glass. Scope: web, Linux and Windows, dark and light.

How it was checked:

- **Live web:** `agent-browser` on the dev server at `http://localhost:8830`, sessions `glassaudit` and `glassaudit-px` (the second only read screenshot pixels). Viewports were 1280×800 and 390×844. In the DOM, `backdrop-filter: url(#starter-lens-N)` means the surface bends what is behind it; `blur(...)` means it only blurs.
- **Headless:** a temporary `tests/zz_probe.test.tsx` opened the full app (`open("..")`) with `interface_style: "glass"` on `web`, `linux` and `windows`, in both dark and light. It opened each surface and counted the `web-lens`, `web-glass-face` and `liquid-glass` nodes in `app.layoutTree()`, and read the new views with `app.viewStyle("view:N")`. The output is in [glass-audit-probe.txt](glass-audit-probe.txt). The probe file has been deleted.
- **Linux and Windows:** I had no real machine for either. Every Linux and Windows result below is marked "headless only" or "from code". None of them says how anything actually looks on those systems.

> [!NOTE]
> The working tree already had uncommitted changes in `src/ui/LiquidGlass.tsx`, `src/ui/Popups.tsx`, `tests/web_glass.test.tsx` and `tests/web_glass_app.tsx` before this audit started. I audited the tree as it was and did not edit any of them.

## Findings

### 1. Phone tab bar is a solid white pill on web in light mode

- **Surface:** the bottom tab bar (`shell-tabbar`). To see it, open the web app in a narrow window (390×844) on any top-level page.
- **Affected:** web, light. Web dark is fine. Linux and Windows in light are solid on purpose (`materialOf` makes non-web light solid), so the bar matches the rest of the app there.
- **What's wrong:** in light mode the bar paints an opaque `card` fill with a 1 px border, but the lens is still mounted *inside* it. The lens ends up bending the bar's own white fill, so nothing behind the bar shows through. Every other glass surface on web light (popover, menus, dialog, sheet, palette) is translucent.
- **Should look like:** the same bar in web dark (`glass-audit-tabbar-dark.png`), where the page shows through and is bent. Or a popover in web light.
- **Cause:** [TabBar.tsx:72-81](../../../src/ui/TabBar.tsx#L72-L81). The `if (!dark)` branch returns the opaque card before the `glass && drawnGlass()` branch at [:82](../../../src/ui/TabBar.tsx#L82) can run. Meanwhile the `LiquidGlass` at [:126](../../../src/ui/TabBar.tsx#L126) still renders, because `useGlass()` stays true on web in light ([Glass.tsx:223](../../../src/ui/Glass.tsx#L223)).
- **Proof:**
  - DOM (light): bar `background-color: rgb(255, 255, 255)`; the lens child has `backdrop-filter: url("#starter-lens-5")`; the face is `rgba(255, 255, 255, 0.42)`.
  - Probe: `phone web light … lens=true face=true … "backgroundColor":"#ffffffff"`, against `phone web dark … lens=true`, no fill.
  - Screenshots: ![tab bar, light](glass-audit-tabbar-light.png) ![tab bar, dark](glass-audit-tabbar-dark.png)
- **Confidence:** seen live.

### 2. The pinned footer of a pulled bottom sheet has no background

- **Surface:** the footer row (with the Done button) of a `SheetOf` that has `detents` and a `footer`. To see it: UI gallery → Overlays and alerts → Bottom sheet → **Pull up to fill**.
- **Affected:**
  - Web dark: seen live.
  - Web light: from code (same path).
  - Linux and Windows dark: headless only.
  - Linux and Windows light: not affected, because the sheet is solid there.
- **What's wrong:** the footer takes `sheetGround()`, which becomes `transparent` with `borderWidth: 0` whenever glass is drawn, and the footer has no glass layer of its own. The list scrolls under it with nothing in between: "Stop 3" shows behind the footer and through the 92%-alpha Done button. The `border-t` hairline above the footer is removed as well.
- **Should look like:** a strip that covers the content, with its top hairline, in the same material as the sheet body. The body gets its glass from the `GlassPanel surface="dialog"` at [Sheet.tsx:101](../../../src/ui/Sheet.tsx#L101).
- **Cause:** [Sheet.tsx:107-111](../../../src/ui/Sheet.tsx#L107-L111) (`pinned`) uses `sheetGround()`, and nothing behind it holds glass. [Glass.tsx:273-275](../../../src/ui/Glass.tsx#L273-L275) returns `{ backgroundColor: "transparent", borderWidth: 0 }` whenever glass is drawn.
- **Proof:**
  - DOM: the footer and its ancestors up to the sheet are `rgba(0, 0, 0, 0)`, `border-top-width: 0px`.
  - Probe run 2, on web, Linux and Windows: the only glass frames are the whole sheet and the Done button's own face (`376,750 528x34`). Row 12 is laid out under the footer.
  - Screenshots: ![footer crop](glass-audit-pulled-sheet-footer-crop.png) Full view: [glass-audit-pulled-sheet-dark.png](glass-audit-pulled-sheet-dark.png)
- **Confidence:** seen live (web dark); headless only (Linux, Windows).

### 3. Menus in dark mode are hard to read over bright content

- **Surface:** dropdown menus, context menus and submenus (`MenuGlass`). Clearest example: Settings → Themes, dark scheme, right-click the light **Ayu** theme card.
- **Affected:**
  - Web dark: measured.
  - Linux and Windows dark: from code, not measured. They use the same 0.46 veil, plus the shader's own frosting.
  - Light mode, the reverse case: a menu over a black card measured 5.7:1, which passes.
- **What's wrong:** the menu's veil is `popover` at 0.46. Over white the menu turns mid-grey (about rgb 120–134) behind white text. Measured contrast was **3.7:1**, below WCAG AA's 4.5:1 for 14 px text. Popovers, dialogs and sheets use a 0.6 veil on web; menus use 0.46.
- **Should look like:** the Share popover's fill, `#17171799` (0.6), or stronger over bright backdrops.
- **Cause:** [Design.ts:145](../../../src/ui/Design.ts#L145) sets `material.menu: 0.46`. [Glass.tsx:268-271](../../../src/ui/Glass.tsx#L268-L271) (`panelVeil`) applies it, capped at `lens.dark.panel` 0.6 on web. It reaches menus through [LiquidGlass.tsx:301](../../../src/ui/LiquidGlass.tsx#L301).
- **Proof:**
  - Pixel readout of the screenshot: text `250,250,250`; menu fill behind the letters `118,133,119` → 3.73, `122,133,124` → 3.68, `134,127,128` → 3.75. Light case: text `2,2,2` on `141,132,128` → 5.68.
  - Probe: menu face `#17171775`, popover face `#17171799`.
  - Screenshots: ![dark menu over white card](glass-audit-theme-menu-dark-crop.png) ![light menu over black card](glass-audit-theme-menu-light-crop.png)
- **Confidence:** seen live (web dark). The Linux and Windows readings are from code only.

### 4. On Linux and Windows the command palette opens in its own window, where its glass has nothing behind it

- **Surface:** the command palette (`palette-card`). To see it: desktop app, Glass, dark, then the sidebar's **Command palette** button or its shortcut.
- **Affected:** Linux dark and Windows dark. On web it is an in-app dialog and bends correctly. In light mode on Linux and Windows it is solid on purpose.
- **What's wrong:**
  - `opensWindows()` is true on desktop outside the web ([Desktop.ts:21-23](../../../src/ui/Desktop.ts#L21-L23)). So the palette renders inside a separate `<Window transparent backdrop="none">` ([Palette.tsx:90-110](../../../src/shell/Palette.tsx#L90-L110)).
  - Its `GlassPanel` ([Palette.tsx:140](../../../src/shell/Palette.tsx#L140)) is the read-behind shader, with no `blurredBehind`. In a window of its own there is no app behind it to sample.
  - With nothing seen, the shader draws the veil at `unseen = overNothing = 0.96` ([LiquidGlass.tsx:260](../../../src/ui/LiquidGlass.tsx#L260), [Design.ts:190](../../../src/ui/Design.ts#L190)). The result should be an almost opaque flat panel with no bend and no blur.
  - On Windows, popups are handled for exactly this case: `PopupGlass` passes `blurredBehind` ([LiquidGlass.tsx:291-292](../../../src/ui/LiquidGlass.tsx#L291-L292)) and the popup window gets a blur backdrop from `popupWindowsProps()` ([Glass.tsx:209](../../../src/ui/Glass.tsx#L209)). The palette window gets neither.
- **Should look like:** the Linux and Windows popovers and menus, which draw in the main window and bend it. Or, at minimum, the Windows popup treatment.
- **Proof:** probe run 2: `linux palette window open=true bounds={"origin":{"x":360,"y":140},"size":{"width":560,"height":520}}` and `palette-card shader=true shader style="#171717c2"`. Windows gives the same result.
- **Confidence:** headless only (the separate window and the shader are confirmed). What it draws is from code; I could not see it.

### 5. Floating panels and bars are frosted, not glass

- **Surfaces:**
  - Floating UI: the Tools, Colors and Layers palettes, and the cursor/repaints pill.
  - Infinite canvas: the HUD, minimap, note editor and hint pill.
  - Music: the now-playing dock.
  - Motion: the collapsing header.
  - System widgets: the floating clock.
- **Affected:**
  - All targets in Glass.
  - Web, dark and light: blur only (`blur(14px) saturate(1.4)` over a 0.62 fill), with a grey hairline instead of the panel rim.
  - Linux dark: flat 94% fill (`#0a0a0af0`, no blur).
  - Windows dark: 0.62 fill with a blur.
  - Linux and Windows light: opaque white.
- **What's wrong:** these panels have a popup's corner radius and `shadow-overlay`, but none of its glass: no lens, no rim, and a plain border. Beside the glass tab bar, the glass buttons inside them and the popovers, they read as a different material. On Linux they turn flat while Linux popovers bend.
- **Should look like:** the Share popover, or the tutorial callout, which puts `popupSurface()` and `GlassPanel` on the same kind of floating card.
- **Cause:** `frost()` ([Glass.tsx:43-52](../../../src/ui/Glass.tsx#L43-L52)) used directly at:
  - [floating/palette.tsx:98](../../../src/showcase/floating/palette.tsx#L98)
  - [floating/workspace.tsx:30](../../../src/showcase/floating/workspace.tsx#L30)
  - [infinite_canvas/hud.tsx:21](../../../src/showcase/infinite_canvas/hud.tsx#L21)
  - [infinite_canvas/minimap_view.tsx:51](../../../src/showcase/infinite_canvas/minimap_view.tsx#L51)
  - [infinite_canvas/editor.tsx:25](../../../src/showcase/infinite_canvas/editor.tsx#L25) and [:44](../../../src/showcase/infinite_canvas/editor.tsx#L44)
  - [music/view.tsx:46](../../../src/showcase/music/view.tsx#L46)
  - [motion/header.tsx:39](../../../src/showcase/motion/header.tsx#L39)
  - [system/floaters.tsx:67](../../../src/showcase/system/floaters.tsx#L67)
- **Proof:**
  - DOM, web dark: `floating-panel-tools bg=rgba(10, 10, 10, 0.62) bf=blur(14px) saturate(1.4)`. `ic-hud` and the music dock have the same values. None has a `web-lens` of its own.
  - Probe: Linux dark palettes and HUD `#0a0a0af0`; Linux and Windows light `#ffffffff`.
  - A pen stroke drawn under the Tools palette comes through only as a soft smudge, with no bent edge: ![floating palette](glass-audit-floating-crop.png)
  - More screenshots: [infinite canvas](glass-audit-infinite-canvas-dark.png), [music](glass-audit-music-dark.png), [music, phone](glass-audit-music-phone-dark.png)
- **Confidence:** seen live (web dark); headless only (Linux, Windows). The note editor and the floating clock are from code only.

### 6. The page sheet on web is an opaque surface over the whole window

- **Surface:** `DialogSheet` (page-sheet presentation). To see it: UI gallery → Overlays and alerts → **Open page sheet**.
- **Affected:** web (seen in dark). Linux and Windows were not checked.
- **What's wrong:** `DialogOf` paints `bg-background` over the whole window: the 1280×800 root and the pane are both `rgb(10, 10, 10)`, with no corner radius, no glass and no sheet styling. The sheet's own text says "the presenting page stays visible behind it", but nothing behind it shows. This may be by design for iOS, where a page sheet is native.
- **Should look like:** `SheetOf` (Overlays → Notification settings…), a floating glass card.
- **Cause:** [Dialog.tsx:36](../../../src/ui/Dialog.tsx#L36) (`class="flex-1 bg-background …"`, no `GlassPanel`). `DialogSheet` is defined at [Dialog.tsx:44-47](../../../src/ui/Dialog.tsx#L44-L47) and opened from [gallery/view/index.tsx:61](../../../src/showcase/gallery/view/index.tsx#L61).
- **Proof:** DOM: the fixed layers are `241,9 1030x782 bg=rgb(10, 10, 10)` and `0,0 1280x800 bg=rgb(10, 10, 10)`, `backdrop-filter: none`. Screenshot: [glass-audit-page-sheet-dark.png](glass-audit-page-sheet-dark.png)
- **Confidence:** seen live (web dark).

### 7. The Dock's drawer and bottom sheet are opaque cards

- **Surface:** the `DockWorkspace` overlays: the drawer and the bottom sheet the DockArea uses on narrow layouts. They appear in Overlays → Dock area and in UI gallery → Surfaces.
- **Affected:** every platform and both schemes (from code).
- **What's wrong:** `drawerStyle` and `sheetStyle` are `token("card")` with a hairline, and there is no glass layer. The sheet even has the overlay top corners of `SheetOf`, but none of its glass.
- **Should look like:** `SheetOf`.
- **Cause:** [Dock.tsx:44-46](../../../src/ui/Dock.tsx#L44-L46) (`ground()` returns an opaque card) and [Dock.tsx:81-88](../../../src/ui/Dock.tsx#L81-L88).
- **Proof:** code only.
- **Confidence:** from code. I could not get the drawer open live, because the phone layout restored the Music page and Overlays is not one of its tabs.

## Checked and fine

| Surface | How it was opened | Result |
|---|---|---|
| Popover | Overlays → Share | Web dark and light, live: `url(#starter-lens-N)`. Linux and Windows: `liquid-glass` (headless). |
| Dropdown menu, submenu, context menu | Overlays → Document actions → Export as…; right-click quarterly-report.md | Web dark and light, live: a lens on each. Linux and Windows: headless, shader present. Contrast is finding 3. |
| Hover card, tooltip | Overlays → hover @mchen; Toggle hint | Web dark, live: lens. Linux and Windows: headless. The tooltip's 8 pt control radius is the class it asks for. |
| Dialog, alert, action sheet | Overlays → Rename file…, Delete draft…, Draft options…; gallery → Open dialog | Web dark, live: lens. Linux and Windows: headless. |
| Floating sheet, filters sheet | Overlays → Notification settings…; gallery → Filters sheet | Web dark, live: lens. Linux and Windows: headless. |
| Toast | Overlays → Save the draft | Web dark, live: lens. Linux and Windows: headless. |
| Error banner | Error playground → Network error | Web dark and light, live: lens and readable. Its red hairline over the rim is a deliberate difference from Toast. Linux and Windows: headless. |
| Command palette (web) | Sidebar ⌘ button | Web dark and light, live: lens and readable. |
| Account menu | Header Account button | Headless: lens on web, shader on Linux and Windows. |
| Settings modal (web) | Sidebar gear | Web dark and light, live: lens. Readable over the colourful Music page. |
| Date and time pill popovers | Gallery → Fields and pickers → Start date, Start time | Headless: lens on web, shader on Linux and Windows. |
| Tutorial callout | Tutorial page | Headless: `GlassPanel` present on web, Linux and Windows. |
| Phone tab bar, dark | 390×844 | Web, live: glass. Linux and Windows: headless, shader. |
| Sidebar, header, status bar | — | Window material, not glass, by design. Flat on web. Selected and in-page rows have a rim on purpose (known). |
| Linux and Windows in light | — | Every surface is solid by design (`materialOf`, [Glass.tsx:223](../../../src/ui/Glass.tsx#L223)). The probe found no glass layers there, which is consistent. |
| Light-mode menu over a dark card | Settings → Themes, right-click Adventure | 5.7:1, passes AA. |

## Not checked

- Anything rendered on a real Linux or Windows machine. Those results are headless or code only.
- Windows popup windows (known limitation, see the note in `Glass.tsx`).
- Select and Combobox popups (known, skipped as asked).
- The infinite canvas note editor (`ic-editor`). It only appears while a note is being edited; code only.
- The Dock drawer and sheet, live (finding 7).
- The System widgets floating clock. It is a desktop-only `Window`; code only.
- The page sheet and the full dialog on Linux and Windows.
- macOS, iOS and Android (out of scope).
- Probe caveat: nsh reuses view ids, so the `view:N` lists in the probe log are partial. The glass-layer counts and the layout-tree checks do not depend on view ids.

## Fixes applied (2026-12-26)

| # | Surface | Status | Fix and proof |
|---|---|---|---|
| 1 | Phone tab bar (web, light) | Fixed | Reordered `glass && drawnGlass()` ahead of `!dark` in [TabBar.tsx](../../../src/ui/TabBar.tsx#L71-L91). Verified live: `light bar bg=rgba(0, 0, 0, 0) bw=0px bf=url("#starter-lens-2")`. Screenshots: [light](glass-fix-tabbar-light.png), [dark](glass-fix-tabbar-dark.png). Regression test: `web_glass_keeps_the_phone_tab_bar_transparent_in_light_mode` in `tests/tab_bar.test.tsx`. |
| 2 | Pulled sheet footer | Fixed | Added `<GlassPanel surface="dialog" radius={0} />` and explicit `borderTopWidth` / `borderTopColor` in `pinned` ([Sheet.tsx](../../../src/ui/Sheet.tsx#L107-L119)). Verified live: `url("#starter-lens-19")`, rows no longer show through Done. Screenshot: [pulled sheet](glass-fix-pulled-sheet-dark.png). Regression test: `a_pulled_sheet_footer_has_its_own_glass_lens_on_the_web` in `tests/gallery_motion.test.tsx`. |
| 3 | Dark menus over bright content | Fixed | Raised `material.menu` (`0.46` → `0.68`) and `lens.dark.panel` (`0.6` → `0.66`) in [Design.ts](../../../src/ui/Design.ts#L145) and [Design.ts](../../../src/ui/Design.ts#L186). Verified live over the white Ayu card: `rgba(23, 23, 23, 0.66)`, contrast **6.6:1–9.5:1** (up from 3.7:1). Screenshot: [dark menu over Ayu](glass-fix-theme-menu-dark.png). Regression test: `dark_menu_veil_stays_above_the_contrast_floor_over_bright_content` in `tests/ui.test.tsx`. |
| 4 | Command palette window (Windows) | Fixed for Windows; partial on Linux | Changed `<Window>` in [Palette.tsx](../../../src/shell/Palette.tsx#L105-L107) to `transparent={platform.os !== "windows"}`, `backdrop={platform.os === "windows" ? "popover" : "none"}`, and `<GlassPanel surface="popover" blurredBehind={props.fill === true && platform.os === "windows"} />` ([Palette.tsx](../../../src/shell/Palette.tsx#L140)). Headless test: `the_palette_window_lets_windows_blur_behind_it_and_keeps_linux_solid` in `tests/shell_glass.test.tsx` (Windows shader `alpha = 0`, Linux shader `alpha > 0.6`). |
| 5 | Floating panels and bars (`frost()`) | Fixed (8 in-window + Windows clock backdrop) | Replaced `frost()` with `popoverGround()` + `<GlassPanel surface="popover" />` in `floating/palette.tsx`, `floating/workspace.tsx`, `infinite_canvas/hud.tsx`, `infinite_canvas/editor.tsx`, `infinite_canvas/minimap_view.tsx`, `music/view.tsx`, `motion/header.tsx`, and `system/floaters.tsx` (with Windows `backdrop="popover"` + `blurredBehind`). Verified live lenses on floating palettes (`url("#starter-lens-43..45")`), infinite canvas HUD/minimap (`#starter-lens-70`/`#starter-lens-69`), music dock (`#starter-lens-124`), and motion header (`#starter-lens-131`). Screenshots: [floating](glass-fix-floating-dark.png), [infinite canvas](glass-fix-infinite-canvas-dark.png), [music](glass-fix-music-dark.png). |
| 6 | Page sheet (`DialogSheet`, web) | Fixed | On `platform.os === "web"`, `DialogSheet` now renders a centered floating glass card (`dialog-sheet-card`, `dialogGround()`, `<GlassPanel surface="dialog" />`) over the dimmed backdrop ([Dialog.tsx](../../../src/ui/Dialog.tsx#L44-L70)). Verified live: `url("#starter-lens-23")`. Screenshot: [page sheet](glass-fix-page-sheet-dark.png). Regression test: `a_page_sheet_floats_as_a_glass_card_on_the_web` in `tests/gallery_motion.test.tsx`. |
| 7 | Dock drawer and bottom sheet | Not changed (partial) | See re-audit below. |

Note on `bt=0px`: on web, `popoverGround()` / `sheetGround()` set `borderWidth: 0`, which wins over `borderTopWidth` in the web style serializer. In glass mode the `GlassPanel` top rim highlight acts as the edge; in solid/light non-web modes `borderTopWidth` stays active.

## Re-audit of partial / blocked items (against `nsh-*-0.11.0`)

### A. Command palette (`Palette.tsx`) and floating clock (`system/floaters.tsx`) on Linux

- **Why it is still partial:** `nsh-platform-linux-0.11.0/src/window.rs:19-20` states GTK 4 has no API for window `backdrop`s ("left as it is, silently"). `nsh-platform-linux-0.11.0/src/decor.rs:10-14` states `backdropFilter` is not drawn on Linux (built against GTK 4.14 bindings). `nsh-platform-linux-0.11.0/src/shader.rs:30-35` states `sample_backdrop` draws only the *same surface's* views below the shader view.
- **Result:** inside a separate `<Window>` on Linux, the palette and floating clock cannot blur the desktop behind them and cannot sample the main window. Keeping `blurredBehind={false}` on Linux makes the shader fall back to `overNothing = 0.96` so text stays readable instead of showing sharp unblurred desktop content behind a 60% wash.
- **Proper long-term options:**
  1. For `Palette`: render it as an in-window `<Dialog>` on Linux (like web) so the read-behind shader sees the main window and bends it. Tradeoff: it can no longer extend outside the main window or use OS-level `closeOnBlur`; also `tests/vision/brand_audit.test.tsx:175` currently reads `app.window("palette")` on desktop.
  2. For `system-clock`: keep it opaque/near-opaque on Linux until `nsh-platform-linux` adds compositor blur (e.g., KDE/wlroots blur protocol or GTK 4.22+ copy/paste nodes).
  3. On Windows, both now match `PopupGlass` / `SettingsWindow` (`backdrop="popover"`, `transparent={false}`, `blurredBehind={true}`).

### B. `DockArea` compact drawer and bottom sheet (`src/ui/Dock.tsx`)

- **Why it is partial (two layers):**
  1. **Upstream `nsh-base` limit:** `nsh-base-0.11.0/src/dock/compact.rs:226-308` constructs `panel` as `overlay().flex_col()` containing only `header` (`render_dock`) and `content` (`region(a, placement)`). `DockAreaProps` exposes only `drawer_class` / `drawer_style` and `sheet_class` / `sheet_style` — there is no background/wrapper slot to mount an `absolute inset-0 z-index:-1` `<GlassPanel />` covering the panel.
  2. **App-side blocker even with frost:** [Dock.tsx:56](../../../src/ui/Dock.tsx#L56) paints `<View class="flex-1 bg-card p-3">` inside `renderPanel`, and [Dock.tsx:75](../../../src/ui/Dock.tsx#L75) puts `bg-card` on `tabBarClass`. Changing `drawerStyle` / `sheetStyle` alone to `frost()` would still be covered by opaque `bg-card` panels inside the drawer/sheet.
- **Proper way to fix:**
  1. In `nsh-base`, add a `drawerBackground` / `sheetBackground` (or `renderOverlayBackground(info)`) slot placed as the first absolute child inside `panel` in `compact.rs`.
  2. In `src/ui/Dock.tsx`, make `renderPanel`'s root and `tabBarClass` transparent when presented in a compact drawer/sheet under glass (keeping them opaque `bg-card` in the full side-by-side desktop dock).

### C. `Select` and `Combobox` popups (known issue, confirmed in `0.11.0`)

- **Verified in source:** `nsh-base-0.11.0/src/select.rs:759-778` and `combobox.rs:679-698` wrap listbox content inside `DropdownFrame` with only `popup_class`, `popup_style`, and `popup_windows` — no child background slot.
- **Proper fix:** Add a `popupBackground` / `renderPopupBackground` slot to `DropdownFrame` (shared by `Select` and `Combobox`) in `nsh-base`, so `src/ui/Select.tsx` can mount `<PopupGlass />` just like `Menu`, `Popover`, and `HoverCard` already do.
