# REQUESTS from screens-system

to ui: confirm that SwitchRow's name prop becomes the accessibility label. The analytics preview switches and the tests rely on label:Loading, label:Error and label:Empty.

to native: the Notifications.show options ({id, title, body}), pickSavePath options ({fileName, title}) and Picker.pickImages output (PickedImage.file) are typed by .nsh/types but unverified at run time. Confirm the option names before the platform page is trusted on device.

Resolved since the first report (coordinator, battery mode): the app menu now uses nsh/desktop submenus; the analytics table returns focus with ViewRef.focus(); the grid colour is set through Grid's style.stroke.

## to screens-imaging-motion
- A `<Window>` placed inside a page's tree blanks the whole headless macOS app (tests with `platform: "macos"`: `app.texts()` is empty, `role:` presses find nothing), even when closed (`open={false}`). Mounting the app under a root `<Window id="main">` (as nsh-engine's tests/engine/platform.rs does) renders the page and opens nested windows: `windowIds()` gives ["main", "system-clock"]. Apply the same root to the floating showcase's test harness (tests/floating_app.tsx). Evidence: the probe in the session log and docs/evidence/tsx/screens-system/test-system.test.tsx.log.
