# Add a control

A control more than one screen uses goes in `src/ui/`. The app's pages take every control from there.

1. **Look first.** One file per control in `src/ui/`; the gallery screen (`src/showcase/gallery/`) shows them with their states.

2. **Make `src/ui/<Name>.tsx`** (or add to the file of the same family). `Keycap.tsx` is a small example:

   ```tsx
   import { Text, View, type JSX } from "nsh";
   import * as design from "./Design";

   export interface KeycapProps {
     label: string;
     muted?: boolean;
   }

   export function Keycap(props: KeycapProps): JSX.Element {
     return (
       <View
         class="items-center justify-center"
         style={{ minWidth: design.height.keycap, height: design.height.keycap, borderRadius: design.radius.inner }}
       >
         <Text class="text-xs font-medium">{props.label}</Text>
       </View>
     );
   }
   ```

   Take `props` whole, never destructured: they are read lazily.

3. **Follow the [design rules](../design.md).** Sizes, spacing and corners come from `Design.ts`; hover, press, selection, focus and disabled from `State.ts`; durations from `usePace()` in `Motion.ts`; colours from the theme's tokens.

4. **Import only from `src/ui`.** A control takes its data and callbacks as props.

5. **Let text grow**: `minHeight` and padding where a label can wrap.

6. **Show it in the gallery** (`src/showcase/gallery/view/`) and cover it in `tests/gallery.test.tsx` or a `tests/ui*.test.tsx` file.

7. **Check**: `just rules && just check && just test gallery`.
