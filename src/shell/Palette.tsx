import { Image, effect, platform, signal, Text, token, untracked, View, type JSX, type Signal } from "nsh";
import { Command, Dialog, type CommandEntry, type CommandItem, type CommandRef } from "nsh/base";
import { Window, currentWindow } from "nsh/desktop";
import { t } from "nsh/i18n";
import { page as pageOf, pageTitle, sidebar } from "../app/pages";
import { HOME } from "../app/routes";
import { appLocale } from "../store/locale";
import * as nav from "../store/nav";
import * as design from "../ui/Design";
import { blurPalette, closePalette, openPalette, paletteJustBlurred, paletteOpen, requestCommandBar } from "../store/shell";
import { opensWindows } from "../ui/Desktop";
import { drawnGlass, popoverGround, useMaterial } from "../ui/Glass";
import { COMMAND, lucide, svgUri, CHECK } from "../ui/Icons";
import { withAlpha, backdrop, placeholderInk } from "../ui/Tokens";
import { commandBarAvailable } from "./host";
import { actions, enabled, run } from "./Commands";
import { GlassPanel } from "../ui/LiquidGlass";

export function togglePalette(): void {
  if (commandBarAvailable()) {
    requestCommandBar();
    return;
  }
  if (paletteOpen()) closePalette();
  // why: a click on the palette's own button takes the window's focus, which closes the palette, before the press arrives.
  else if (!paletteJustBlurred()) openPalette();
}

export function dispatch(id: string): void {
  const route = sidebar().find((r) => pageOf(r).key === id);
  closePalette();
  if (route !== undefined) nav.open(route);
  else run(id);
}

export interface PaletteItems {
  items: CommandItem[];
  notes: ReadonlyMap<string, string>;
  icons: ReadonlyMap<string, string>;
}

export function paletteItems(): PaletteItems {
  const goTo = t("shell.palette.go_to");
  const icons = new Map<string, string>();
  const items: CommandItem[] = sidebar()
    .filter((route) => route !== HOME)
    .map((route) => {
      const p = pageOf(route);
      icons.set(p.key, lucide(p.icon));
      return { id: p.key, label: pageTitle(p), group: goTo };
    });
  const notes = new Map<string, string>();
  for (const command of actions()) {
    const item: CommandItem = { id: command.id, label: command.title, group: command.group, disabled: !enabled(command), checked: command.checked };
    if (command.shortcut !== null) item.shortcut = command.shortcut;
    const note = command.reason ?? command.subtitle;
    if (note !== null) {
      item.keywords = [note];
      notes.set(command.id, note);
    }
    icons.set(command.id, COMMAND);
    items.push(item);
  }
  return { items, notes, icons };
}

export function PaletteDialog(): JSX.Element {
  return (
    <If
      when={opensWindows()}
      else={
        <If when={paletteOpen()}>
          {() => (
            <Dialog
              open
              onCancel={closePalette}
              accessibilityLabel={t("shell.palette.label")}
              backdropTestID="palette-backdrop"
              backdropStyle={{ backgroundColor: backdrop() }}
              class="flex-1 w-full h-full flex-col items-center"
              style={{ pointerEvents: "box-none", paddingTop: design.palette.top, paddingHorizontal: design.space.lg, paddingBottom: `calc(env(keyboard-inset-height) + ${design.space.lg}px)` }}
            >
              <PaletteCard />
            </Dialog>
          )}
        </If>
      }
    >
      {() => (
        <Window
          id="palette"
          kind="panel"
          frame="none"
          open={paletteOpen()}
          onOpenChange={(event) => {
            if (event.reason === "blur") blurPalette();
            else if (!event.open) closePalette();
          }}
          parent="main"
          defaultPosition="parentCenter"
          defaultSize={{ width: design.palette.width, height: design.palette.height }}
          resizable={false}
          level="floating"
          activate
          transparent={platform.os !== "windows"}
          shadow={false}
          backdrop={platform.os === "windows" ? "popover" : "none"}
          closeOnEscape
          closeOnBlur
        >
          <If when={paletteOpen()}>{() => <PaletteCard fill />}</If>
        </Window>
      )}
    </If>
  );
}

function PaletteCard(props: { fill?: boolean }): JSX.Element {
  const { items, notes, icons } = untracked(paletteItems);
  const api = signal<CommandRef | null>(null);
  const typed = signal(0);
  const window = props.fill ? currentWindow() : null;
  effect(() => {
    // why: GTK drops the field's autoFocus when the window around it is only activated later.
    if (window?.state()?.focused === true) api()?.focus();
  });
  const material = useMaterial();
  const touch = !platform.desktop && !props.fill;
  const shrink = props.fill ? { flex: 1, minHeight: 0 } : { flexShrink: 1, minHeight: 0 };
  return (
    <View
      testID="palette-card"
      class={props.fill ? "flex-1 w-full flex-col overflow-hidden rounded-(--radius-overlay)" : "w-full flex-col overflow-hidden rounded-(--radius-overlay) shadow-overlay"}
      style={[
        props.fill && material() === "classic" && platform.os !== "web" ? { backgroundColor: token("popover") } : popoverGround(),
        props.fill ? undefined : { maxWidth: design.palette.width, maxHeight: design.palette.height, flexShrink: 1, minHeight: 0 },
        { borderWidth: material() === "glass" && drawnGlass() ? 0 : design.border.hairline, borderColor: token("border") },
      ]}
    >
      <GlassPanel surface="popover" blurredBehind={props.fill === true && platform.os === "windows"} />
      <View class={props.fill ? "flex-1 flex-col" : "flex-col overflow-hidden"} style={props.fill ? undefined : { flexShrink: 1, minHeight: 0 }}>
        <Command
          ref={(ref) => api.set(ref)}
          items={items}
          style={shrink}
          searchable
          filterable
          autoFocus
          separator
          accessibilityLabel={t("shell.palette.label")}
          placeholder={t("shell.palette.placeholder")}
          onQueryChange={() => typed.update((n) => n + 1)}
          searchBarStyle={{
            height: design.palette.search,
            justifyContent: "center",
            paddingHorizontal: design.palette.edge,
            borderBottomWidth: design.border.hairline,
            borderColor: token("border"),
          }}
          searchStyle={{
            height: design.height.compact,
            paddingHorizontal: 0,
            fontSize: design.font.body,
            color: token("popover-foreground"),
            placeholderColor: placeholderInk(),
            backgroundColor: "transparent",
            borderWidth: 0,
          }}
          listStyle={[{ padding: design.palette.inset, gap: design.space.tight }, shrink, props.fill ? undefined : { maxHeight: design.palette.height - design.palette.search - design.palette.footer }]}
          itemClass="rounded-(--radius-overlay-inner) px-0 py-0 text-sm font-medium focus:bg-foreground/10 disabled:opacity-50"
          groupStyle={{
            paddingHorizontal: design.palette.side,
            paddingTop: design.space.md,
            paddingBottom: design.space.xs,
            fontSize: design.font.caption,
            fontWeight: design.weight.medium,
            color: token("muted-foreground"),
          }}
          separatorStyle={{
            height: design.border.hairline,
            marginVertical: design.space.xs,
            marginHorizontal: design.palette.side,
            backgroundColor: token("border"),
          }}
          renderItem={(entry) => (
            <PaletteRow
              entry={entry}
              note={notes.get(entry.id) ?? null}
              svg={icons.get(entry.id) ?? COMMAND}
            />
          )}
          footer={touch ? undefined : <PaletteFooter api={api} typed={typed} />}
          onSelect={({ id }) => dispatch(id)}
          onCancel={closePalette}
        />
      </View>
      {touch ? <PaletteFooter api={api} typed={typed} /> : null}
    </View>
  );
}

function PaletteRow(props: { entry: CommandEntry; note: string | null; svg: string }): JSX.Element {
  const { entry, note, svg } = props;
  return (
    <View class="flex-row items-center" style={{ gap: design.palette.side, minHeight: design.sized(design.height.cell), paddingHorizontal: design.palette.side, paddingVertical: design.space.xs }}>
      <Image
        src={svgUri(svg)}
        style={{ width: design.icon.medium, height: design.icon.medium, tintColor: token("muted-foreground") }}
      />
      <View class="flex-1 flex-col">
        <Text style={{ fontSize: design.font.body, fontWeight: design.weight.medium, color: token("popover-foreground"), numberOfLines: 1 }}>
          {entry.label}
        </Text>
        {note === null ? null : (
          <Text style={{ fontSize: design.font.caption, fontWeight: design.weight.regular, color: token("muted-foreground"), numberOfLines: 1 }}>
            {note}
          </Text>
        )}
      </View>
      {entry.checked ? <Image src={svgUri(CHECK)} style={{ width: design.icon.small, height: design.icon.small, tintColor: token("primary") }} /> : null}
      {entry.shortcutLabel === null || entry.shortcutLabel === undefined ? null : (
        <View
          class="rounded-(--radius-chip)"
          style={{
            paddingHorizontal: design.space.sm,
            paddingVertical: design.space.tight,
            backgroundColor: withAlpha(token("foreground"), design.alpha.faint),
          }}
        >
          <Text class="font-mono" style={{ fontSize: design.font.caption, color: token("muted-foreground") }}>
            {entry.shortcutLabel}
          </Text>
        </View>
      )}
    </View>
  );
}

function PaletteFooter(props: { api: Signal<CommandRef | null>; typed: Signal<number> }): JSX.Element {
  const count = signal(0);
  effect(() => {
    props.typed();
    appLocale();
    const api = props.api();
    if (api === null) return;
    api.matchedCount().then((matched) => count.set(matched), () => undefined);
  });
  return (
    <View
      class="flex-row items-center justify-between"
      style={{
        height: design.palette.footer,
        paddingHorizontal: design.palette.edge,
        borderTopWidth: design.border.hairline,
        borderColor: token("border"),
      }}
    >
      <Text testID="palette-count" style={{ fontSize: design.font.caption, color: token("muted-foreground") }}>
        {t("shell.palette.count", { count: count() })}
      </Text>
      <View class="flex-row" style={{ gap: design.space.lg }}>
        <Each of={t("shell.palette.hints").split(/\s{2,}/)}>
          {(hint) => <Text style={{ fontSize: design.font.caption, color: token("muted-foreground") }}>{hint()}</Text>}
        </Each>
      </View>
    </View>
  );
}
