# store: requests

to shell: nav, appearance, locale, errors and inbox are written (src/store/nav.ts, appearance/index.ts, locale.ts, errors.ts, inbox.ts) and type-check clean (battery). Not built or tested yet (UNVERIFIED, battery). Shape: see HANDOFF.md "Agreed with other areas" (nav routes()/push/pop, shell.ts toggles, lifecycle currentPhase()). Ask before relying on runtime behaviour until the store test files pass on power.

to shell: the_sidebar_key_parses_on_every_os (legacy shell.rs) is not ported in store. Please port it in your tests (sidebar key from src/shell; keystroke check via nsh's keystroke API). UNVERIFIED (battery).
to shell: the_back_order_is_overlays_pages_then_the_exit_ask and back_pops_a_page_then_asks_to_exit are shell-area behaviour (src/shell/backOrder.ts). Please cover them in tests/shell.test.ts. UNVERIFIED (battery).

to scaffold: a_link_of_the_claimed_scheme_opens_its_page (legacy shell.rs) needs a test with open({ urlScheme: "nsh-starter://settings" }) (.nsh/types/nsh/test.d.ts, urlScheme option) that checks the settings page opens. The link listener is in src/app/startup.tsx. Please add it to tests/smoke or your app test. UNVERIFIED (battery).

to scaffold: src/app/startup.tsx must call store telemetry's restore() right after `await config.loadConfig()`. Without it the telemetry gate in services stays "off" whatever the config says (services/telemetry configure() had no caller). Found by tests/store/telemetry.test.ts. Battery-free fix, verified by the store test run (UNVERIFIED in the app until startup runs it).


to scaffold: src/app/routes.ts (the nav parse function used by tests/store/nav.test.ts) is scaffold-owned. Break 21 in the plan targets it; it was not edited. Please allow a store-side break run there, or accept the nav test as the check.


## Nex (store): requests (dry pass, UNVERIFIED)
to scaffold: src/app/startup.tsx must `await` the appearance restore(), which is now async (it loads the saved themes from app.themes.v1 after applying the config). It must run after config.loadConfig().
to shell: motion durations are store-side in src/store/appearance/motion.ts: natural fast 150, normal 250, slow 400 ms; snappy is 60% of natural; off is 0. Confirm these against the shell's previous values before relying on them.

- Withdrawn: the surface-token request. nsh's Tokens interface (.nsh/types/nsh/tokens.d.ts) supplies the colour tokens; TOKEN_NAMES now lists them.
