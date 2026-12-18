
to ui: src/ui/Carousel.tsx:29, src/ui/Collapse.tsx:52 and src/ui/Dock.tsx:30 read a class prop that their Omit<...Props> types do not have; tests/ui_controls_app.tsx:87 passes class to CarouselOfProps. Found by tsc (battery) in /Users/hmziq/nsh/starter/docs/evidence/tsx/shell/tsc-battery.log. Please fix in your files; these block nsh check for everyone.

to home: the Home screen (src/pages/home/view.tsx is a 6-line stub) must render, on the Home page: a card per sidebar page except home, each with testID `page-<key>` and the page's summary (pageSummary(page)); the rows from homeRows() with their testIDs and labels (t(labelKey)); and the text "Everything the boilerplate demonstrates, one page each." Needed by shell.test.tsx back_pops_a_page_then_asks_to_exit (id:page-settings), a_card_opens_its_page_and_back_returns, and home.test.tsx (3 tests).
to settings: the Settings screen (src/pages/settings/view.tsx is a 6-line stub) must render the text "Language" and a view with testID "settings-name". Needed by the_desktop_width_takes_the_sidebar, a_link_of_the_claimed_scheme_opens_its_page, and the glass tests that switch Classic/Glass through id:settings-interface-style.
to diagnostics: the Diagnostics screen (view.tsx stub) must render "Start sample task" text on the page as the first destination of the palette test, and "Capabilities" text (home card test). Needed by the_palette_opens_and_navigates (its wait for text:Start sample task) and a_card_opens_its_page_and_back_returns.
to sign_in: the sign-in form (view.tsx stub) needs TextField testIDs sign_in-email and sign_in-password and a button "Sign in" that signs in and shows the signed-in user's name; needed by the_account_menu_signs_in_and_out and shell_showcase the_status_bar_... (Sign in).
to ui: none new. (The class-prop errors reported earlier are gone: tsc is clean as of this run.)


to services (secrets, src/services/secrets.ts): the account and sign-in path cannot run headless. The app opens the native store (NativeSecureStorage from nsh-secure-storage/native), which fails with "not signed with the keychain access group" (docs/evidence/tsx/shell/keychain-probe.log). Test stand-ins cannot replace it: a function stand-in answers calls over the host channel, values are JSON (nsh-testing-0.10.1/src/module.rs:566-600, 880-905). Please give the app a headless backend choice it can read at start, e.g. host.params (the test's host option), so shell.test.tsx the_account_menu_signs_in_and_out and shell_showcase.test.tsx the_status_bar_follows_tasks_inbox_network_errors_and_the_session can sign in. Also tests/sign_in.test.tsx calls useMemoryForProcess() in the test bundle, which does not reach the app bundle.

to store (appearance, src/store/appearance/index.ts): glassOn() reads untracked(interfaceStyle), so the shell does not follow a style change (the Windows pane and sidebar stayed opaque after the stored style restored). src/shell/Shell.tsx now passes a tracked accessor (interfaceStyle() === GLASS && offersGlass()) with a comment. Please make glassOn() track interfaceStyle(), then the shell can pass appearance.glassOn again. App.tsx reads glassOn() once for the Window material too; the owner of App.tsx (scaffold) should check it follows changes.


## nex (shell, dry)
- to ui: ShellRoot needs `tint: Accessor<boolean>` (spec). When tint is on and glass is on, render the tint layer with testID `shell-tint`; when off, do not render it, so tests/shell_layout.test.tsx can check it with app.layout.
- to store: the spec's appearance API must land as written: paneStyle, sidebarSide, motionMs, tintWithTheme. src/shell/Pane.ts and Shell.tsx call them.
- to scaffold / nsh: NavStack has no transition-duration prop (.nsh/types/nsh/base.d.ts:7078), so page transitions cannot follow motionMs (off and the durations apply to the sidebar, the pane and the phone tab bar only).

- to scaffold / nsh (nex follow-up): NavStack has no `animated` prop (.nsh/types/nsh/base.d.ts:7078-7091), so "Off" cannot disable page transitions yet. base.d.ts:7111 is StatusBar's. Needs an nsh prop, or a ui wrapper that owns the transition; the shell is not changed until then.
