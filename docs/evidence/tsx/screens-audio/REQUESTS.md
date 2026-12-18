# REQUESTS from screens-audio

- to scaffold: nsh.json needs a read grant for packages/remote-screen/.nsh/delivery/state.json (the remote_screen page reads it through readFile from "fs/promises"). Today the only fs grant is ${dataDir}, so on device the page shows "Not built". Not edited: nsh.json is root and scaffold-owned.
- to media: regenerate .nsh/types/starter-media.d.ts (nsh check) so it exports Clip, Synth and Live, and DspModule has SILENCE_DB. Until then tsc shows 11 errors in showcase/audio (listed in REPORT.md under "needs regenerated types"). Dsp.bandHz is already present.
- to ui: ui/Button wraps string children in Text only when typeof children === "string". Music passes reactive labels (accessors) into Button; the owner should accept accessor children, or confirm the styling is applied. Not edited.
- to shell: none. The three mod.tsx stubs keep their PAGE records unchanged.
