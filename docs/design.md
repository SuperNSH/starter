# Design

What you need to add a screen that looks like the rest of the app. Copy an existing screen, take controls from `src/ui`, and run `just rules`.

## Where the values live

| What | Where |
|---|---|
| Colours | `themes/theme.json`, read through `token()` or classes such as `bg-card` |
| Sizes, spacing, radius, opacity, timing, widths | `src/ui/Design.ts` |
| Shadows | `nsh.json`, under `tailwind` |
| Text roles | `src/ui/Text.tsx` |
| Hover, press, focus | `src/ui/State.ts` |
| Motion | `src/ui/Motion.ts` |

## Text

Sizes are 12, 14, 16, 18 and 20. Weights are 400, 500 and 600. Use a role instead of classes:

| Role | Component |
|---|---|
| Page title, big number | `Title` |
| Title of a window, page header or dialog | `HeaderTitle` |
| Section heading | `SectionTitle`, or `Section` and `GroupSection`, which include it |
| Row or setting label | `RowLabel` |
| Running text | `Body`, or `Muted` when secondary |
| Captions and hints | `Caption` |
| Small strong label | `Label` |
| Code and keys | `Code` |

No line height, letter spacing or capitals of your own. A selected or hovered item never changes weight.

## Spacing

The steps are 0, 1, 2, 3, 4, 6, 8, 12, 16, 24 and 32. In style objects use `design.space`, `design.height` or `design.layout`.

## Corners

Name the role: `rounded-(--radius-…)` with `control` (8), `control-inner` (4), `chip` (4), `card` (14), `card-inner` (6), `overlay` (14) or `overlay-inner` (10). Use `rounded-full` for pills, dots and avatars.

## Shadows

`shadow-raised` for something that sits on the page, `shadow-overlay` for what floats over it.

## Boxes

Cards are outlined: `Card`, `GroupCard`, or `Stage` for a drawing area or preview inside a card. No grey filled panels and no card inside a card: use divided rows (`GroupRow`, `Divider`).

## Page width

Every screen fills one container, `design.layout.contentMax` wide with `PageBody`'s side padding. A screen sets no `maxWidth` of its own; only sign-in and Settings are narrower. Tiles go in `TileGrid` (`src/ui/TileGrid.tsx`): three, two or one column by window width.

## States

| State | Look |
|---|---|
| Hover and press | a wash (`hover:bg-foreground/6 active:bg-foreground/12`), or `hoverDim` and `pressDim` on things with their own fill |
| Selected | `rowSelectedWash` in lists and menus, `design.alpha.tint` on pills and tabs |
| Disabled | `disabled:opacity-50` |
| Focus | `focusRing()`, inset where it would be cut off |

Nothing moves or changes size. The glass press swell is the one exception.

## Motion

Menus, popovers, dialogs, tooltips and toasts only fade. Sheets and drawers may slide. Take durations from `usePace()`, which is 0 when motion is reduced or turned off.

## Headings and words

Heading, then content. No sentence under a heading unless a person needs it to use the thing; put it after the content as a `Caption`. Section titles sit above their card, not in it. Sentence case, short, plain. Say "Try again" and "Quit". Orange marks the main action and the selected choice, never running text.

## Components

One component per job: `Button`, `GlassIconButton`, `TabBar` to switch views, `Segmented` (or `SegmentedLabels`) to pick a value, `ButtonGroup` only where several can be on or it stands upright, always with its selection shown, `Badge` for status, `SheetOf` for a sheet (it opens from the bottom, with its title and a close button in one row), `SliderControl`, `TextField`, `EmptyState` and `ErrorState`, `SkeletonOf` while loading. A new control goes in `src/ui`. One of two to four short values is always `Segmented`; `ChoiceButton` is for chips that wrap, carry a colour or picture, or number five or more.

## Icons

Lucide outlines through `lucide()` in `src/ui/Icons.ts`, at a size from `design.icon`.

## What `just rules` checks

Spacing steps, text sizes, weights, line height, letter spacing and capitals, corner roles, shadow names, movement on hover, press, selection, enter and exit, and raw numbers for padding, margin, gap and font size in style objects. The files allowed to differ are listed with their reasons at the top of `scripts/rules/brand.mjs`.
