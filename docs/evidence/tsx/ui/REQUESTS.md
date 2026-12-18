# ui: answers to screen requests (battery)

re screens-system: setAppMenu takes nsh/desktop's MenuItem, which already has submenu (.nsh/types/nsh/desktop.d.ts:161-242); src/ui/Desktop.ts gained menuGroup(label, items) for a submenu. Test: menu_groups_keep_their_submenus (tests/ui_requests.test.tsx). Not run (battery).
re screens-system: focus return: src/ui/Focus.ts returnFocusOnClose(open, () => ViewRef | null). ViewRef.focus() is at .nsh/types/nsh/types.d.ts:1768. Test: a_sheet_closing_returns_the_focus_to_the_rows. Not run (battery). The test checks onFocusIn; if focus() does not fire it, the test fails and the helper needs a look.
re screens-gallery: Body and Text take numberOfLines (Text.tsx lines map to TextStyle.numberOfLines, types.d.ts:490). Test: body_and_text_clamp_their_lines. Not run (battery).
re screens-gallery: focus trap and rating control: nsh/base has neither (grep of base.d.ts for trap, rating finds nothing). Not wrapped. The gallery builds its rating from ChoiceButton.
re screens-audio: Button takes an accessor (or a function) as children and keeps its label styling. Test: a_button_takes_an_accessor_label_and_keeps_its_label_style. Not run (battery).
re screens-query-forms: StyledDatePicker sheet root cannot take a testID: DatePickerProps (base.d.ts ~3815) has no popup or sheet test id; backdropTestID belongs to Dialog only. testID on StyledDatePicker reaches the trigger. Needs nsh/base to add a popup test id; not done.

to screens-canvas: tsc (repo-wide, battery-free run) reports tests/canvas.test.tsx(4,34): a string is not assignable to Platform | null | undefined. Not ui's file; left as is.


## Nex appearance (ui, dry)
- shell: `ShellRoot` now takes `tint?: Accessor<boolean>` (Shell.tsx already passes it). Tint is drawn as `View testID="shell-tint"` only while on; the root no longer carries glassTintColor.
- settings-nex: `Swatches` takes `colours` (spec name). `Segmented` is in src/ui/Segmented.tsx (options with testID, selected accessor, onSelect(value)).
- store: src/shell/Shell.tsx:107 reads `appearance.tintWithTheme`, which src/store/appearance does not export yet (tsc error).
- ui.color.invalid is a new key in both ui pairs; it is typed after the next nsh check.
