# screens-gallery: requests to other areas

- to ui (searched, none found in `.nsh/types`, `src/ui` or `ext`): a focus-trap component (a container that keeps Tab inside while open, with Escape to close). The gallery focus section cannot port the legacy trap without it.
- to ui (searched, none found): a star-rating control (value 0 to 5, optional lock). The gallery builds one from ChoiceButtons.
- to ui: `Card` and `Button` props are used as the gallery uses them; `MultilineField` must keep accepting `testID`.
- to nsh/test (or whoever owns the test API): an accessibility focus field (for "palette does not take focus") would let the inline palette test assert focus instead of presence.
- to the owner of `.nsh/types/nsh/translations.d.ts` (build or check): regenerate the translation types after `locales/gallery.en.yml` and `locales/gallery.zh-CN.yml` changed. Until then the gallery has 82 `keyof Translations` errors. (Not run on battery.)
- to the owner of `src/showcase/image_editor/state.ts`: a syntax error at lines 362 and 363 blocks the whole-repo tsc run. Not edited by me.
- to ui (src/ui/Controls.tsx, CheckboxRow and CheckboxTriState): the check mark is always in the tree and is hidden with `opacity: 0` when unchecked. Legacy renders the mark only while checked, and `count("text:✓")` sees all five marks. Test `a_checkbox_shows_its_mark_only_while_checked` fails for this reason (see test-gallery.test.tsx.log).
- to nsh/test (AlertDialog): a dialog's text input cannot be typed into. `Dialog` has no input field (.nsh/types/nsh/test.d.ts line 72) and `onDialog` returns only a button's text (line 640). Test `the_alert_dialog_confirms_insists_dismisses_and_takes_text` fails on the rename step, "Answered rename with “Annual report”". It also cannot assert that a dialog refuses Dismiss.
- to ui (src/ui/Tree.tsx, src/ui/Toast.tsx): none needed for the passing tests. The toast timeout (TIMEOUT = 5000 in src/ui/Toast.tsx) is not reachable from the gallery, so break 27 is recorded as not run.
