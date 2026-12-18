# scaffold, Nex appearance part: routes and records (dry, battery)

Battery rules: no nsh test/check/build, no cargo. Checks run: `node scripts/rules.mjs` (ok) and tsc 7.0.2 `--noEmit`.

## Files changed
- src/app/routes.ts: STATIC_ROUTES gains "settings/themes"; new export themeId(route) for "settings/theme/<id>" (id matches /^[A-Za-z0-9_-]+$/); parent() gives "settings/themes" for a theme and "settings" for the themes screen; parse() accepts a theme route before the static check. API: Store/nav and the shell are unchanged. Interface evidence: src/shell/PageScreen.tsx:121-122 passes only a numeric id.
- src/app/pages.ts: THEMES_PAGE (key settings_themes, summaryKey settings_themes.summary, symbol paintpalette) and THEME_PAGE (key settings_theme, summaryKey settings_theme.summary, symbol paintbrush), both frame "scrolls", icon SETTINGS_PAGE.icon. PAGES maps "settings/themes"; page() returns THEME_PAGE for a theme route. sidebar(), tabs() and homeRows() are unchanged.
- tests/app.test.tsx: new test "the appearance screens are pushed from Settings and have records".
- tests/smoke/pages.test.tsx: after the loop, Settings > settings-themes-open > settings_themes-new-light, check settings_theme-name, then two backs.

## Tests (UNVERIFIED, dry)
1. "the appearance screens are pushed from Settings and have records" (tests/app.test.tsx)
   - Run: nsh test tests/app.test.tsx
   - Planned break: in src/app/routes.ts parent(), drop the themeId line, so parent("settings/theme/new-light") is null; expect the test to fail at the parent expectation.
2. "every listed screen opens from its link" and the other app tests (tests/app.test.tsx)
   - Run: nsh test tests/app.test.tsx
   - Planned break: none new; they must still pass (sidebar and tabs unchanged).
3. "every page opens from the shell" (tests/smoke/pages.test.tsx, new block after the loop)
   - Run: nsh test tests/smoke/pages.test.tsx
   - Planned break: rename the test id in the press to settings-themes-open-missing; the test should fail at waitFor id:settings-themes-open.

## Not done / blocked
- tsc: TS2305 on ThemesScreen and ThemeScreen (pages.ts:8), until settings-nex re-exports them from src/pages/settings/mod.tsx (REQUESTS).
- tsc: TS2820 on the four new keys, until settings-nex adds them to its pair and nsh check regenerates the types.
- Interface question for settings-nex: ThemeScreen takes no props and reads the id from nav.current() with themeId(). Sent in REQUESTS.
