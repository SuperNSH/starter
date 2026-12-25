# Add a page

A page is one folder, one route, one record in the page table and one test. The shell draws the sidebar, header, tabs and palette from the record, so nothing in `src/shell/` changes.

`src/pages/diagnostics/` is the example below. Copy `src/pages/items/` for a list with a detail (`nsh-query`) and `src/pages/sign_in/` for a form (`nsh-form`).

1. **The folder** `src/pages/<name>/`. `mod.tsx` holds the record, with `key` equal to the folder's name:

   ```tsx
   import type { Page } from "../../app/pages";
   import { DiagnosticsPage } from "./view";

   export const PAGE: Page = {
     key: "diagnostics",
     titleKey: "diagnostics.title",
     summaryKey: "diagnostics.summary",
     icon: `<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>`,
     symbol: "waveform.path.ecg",
     content: { kind: "plain", component: DiagnosticsPage },
   };

   export { DiagnosticsPage };
   ```

   `icon` is the inside of a Lucide SVG. `symbol` is the SF Symbol the system uses for it. An `action` adds a button to the header. The page fills its pane: lay it out with the pieces under "Page layout" in [design.md](../design.md).

   `view.tsx` is the layout, built from `src/ui` (never `nsh/base`: `just rules` checks it). An app page has no intro line:

   ```tsx
   export function DiagnosticsPage() {
     return (
       <PageScroll top={0}>
         <PageBody>
           <ActionsCard />
           <AppCard />
         </PageBody>
       </PageScroll>
     );
   }
   ```

   Signals only this screen uses go in `state.ts`; server reads and writes in `queries.ts`.

2. **The route**: add `"<name>"` to `STATIC_ROUTES` in `src/app/routes.ts`.

3. **The table**: in `src/app/pages.ts`, import the `PAGE`, add it to `PAGES`, and put the route in a section of `sidebarSections()`. `tabs()` is the phone's tab bar, five at most.

4. **Strings**: `<name>.title` and `<name>.summary` in both languages ([add a string](add-a-string.md)).

5. **The test** `tests/<name>.test.tsx`: open the app, press `id:page-<name>` on Home, drive the page. `tests/items.test.tsx` shows a phone run and a desktop-width run. Break the code once to see it fail. Add a row to `PAGES` in `tests/smoke/pages.test.tsx`.

6. **Check**: `just rules && just test <name> && just check`.

## A page of one item

The item's screen lives in its list's folder (`src/pages/items/detail.tsx`) with its own record, `DETAIL`, keyed `items_detail`, with `content: { kind: "id", component: ItemsDetailPage }`. In `src/app/routes.ts` add the prefix to `ID_PREFIXES`; in `src/app/pages.ts` add the record to `ID_PAGES`. The list opens it like this:

```ts
nav.push(`items/${id}`);
```
