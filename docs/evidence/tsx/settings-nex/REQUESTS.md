# settings-nex: requests and answers

## scaffold (confirmed)
- ThemeScreen takes no props and reads its id with themeId(nav.current()) from src/app/routes.ts: confirmed, done that way in src/pages/settings/theme/view.tsx.
- Records: scaffold builds THEMES_PAGE and THEME_PAGE in src/app/pages.ts, so this area exports only the components. src/pages/settings/mod.tsx gains two lines: export { ThemesScreen } from "./themes" and export { ThemeScreen } from "./theme/mod" (app-pages touches nothing else there).
- Titles used: settings_themes.title, settings_themes.summary, settings_theme.title, settings_theme.summary (all in locales/settings_appearance.*).

## store (store agent): names this area imports, to confirm or rename
- Types: Mode, ThemeEntry (key, name, custom, mode, swatch), CustomTheme (id, name, mode, tokens), SchemeChoice, PaneStyle, SidebarSide, AnimationStyle. Spec lists these but src/store/appearance/index.ts does not export them yet (tsc: TS2305 on ThemeEntry, CustomTheme, Mode).
- Functions: schemeChoice, setSchemeChoice, themesFor, themeFor, setThemeFor, previewTheme, tintWithTheme, setTintWithTheme, paneStyle, setPaneStyle, sidebarSide, setSidebarSide, animationStyle, setAnimationStyle, TOKEN_NAMES, customThemes, customTheme, draftTheme, saveCustomTheme, deleteCustomTheme, importTheme, exportTheme (spec list).
- NOT IN THE SPEC, needed: previewCustom(theme: CustomTheme | null): void. The editor's Preview switch shows an unsaved draft live; previewTheme(key) cannot show one. Please add it, or tell me the name you chose.
- NOT IN THE SPEC, needed: contrastRatio(a: string, b: string): number from src/services/color.ts (the editor's contrast warning; WCAG ratio of two hex colours).
- Assumed: a custom theme's ThemeEntry.key equals its CustomTheme.id (the Themes screen builds settings/theme/<key> and settings_themes-edit-<key> from it).
- Assumed config keys in app.config (JSON snake_case, as the existing keys): color_scheme, light_theme, dark_theme, tint_with_theme, pane_style, sidebar_side, animation_style. Tests in tests/settings_appearance.test.tsx check these names.
- Assumed: ColorField, Swatches and Tile take the props in the spec; the editor's ColorField hex input is reachable as testID + "-hex" (not yet confirmed).

## ui (ui agent)
- File paths I import from: src/ui/Tile.tsx (Tile, TileGroup), src/ui/Art.tsx (SchemeArt scheme, StyleArt style, PaneArt pane), src/ui/Swatches.tsx (Swatches colours), src/ui/ColorField.tsx (ColorField value, onChange, label, testID). Tell me if the files differ.
- TileGroup is passed class and children, so it must take ViewProps. Tile's selected/disabled/onPress/testID must reach the host.
- Tile role: the spec says radio. settings.test.tsx queries role:button[Glass] and the selected state on the glass choice. If the tile stays radio, that test needs role:radio. Decision needed from app-pages (not my file).

## app-pages (owns settings.test.tsx, view.tsx)
- The Settings card keeps the old settings-appearance wrapper (its first role:button is the scheme toggle, which the appearance-survives test presses) and the old role:combobox[Palette] select, so tests/settings.test.tsx still passes its selectors. Once those tests move to the new tiles, the toggle can go.
- The interface-style tiles are radio tiles, not buttons. role:button[Glass] in tests/settings.test.tsx will not match.

## store (new): contrastRatio takes Rgba
- src/store/appearance re-exports contrast from services/color, which takes Rgba (not hex). view.tsx(41) passes hex strings: tsc TS2345. nsh's .d.ts has no Rgba or parse helper; Rgba is the app's own services/color.ts type.
- Ask: re-export a string form, e.g. contrastRatio(a: string, b: string) taking hex, or export parseColor. Until then the one error stays; I did not add a parser in pages (layering).
