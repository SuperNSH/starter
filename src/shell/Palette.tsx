import { Image, effect, platform, signal, Text, token, untracked, View, type JSX, type Signal } from "nsh";
import { Command, Dialog, type CommandEntry, type CommandItem, type CommandRef } from "nsh/base";
import { Window } from "nsh/desktop";
import { t } from "nsh/i18n";
import { page as pageOf, pageTitle, sidebar } from "../app/pages";
import { HOME } from "../app/routes";
import { appLocale } from "../store/locale";
import * as nav from "../store/nav";
import { closePalette, openPalette, paletteOpen, requestCommandBar } from "../store/shell";
import { opensWindows } from "../ui/Desktop";
import { popoverGround, useGlass } from "../ui/Glass";
import { COMMAND, lucide, svgUri, CHECK } from "../ui/Icons";
import { withAlpha, backdrop } from "../ui/Tokens";
import { commandBarAvailable } from "./host";
import { actions, enabled, run } from "./Commands";

const CARD_WIDTH = 520;
const CARD_HEIGHT = 396;
const LIST_HEIGHT = 312;

export function togglePalette(): void {
  if (commandBarAvailable()) {
    requestCommandBar();
    return;
  }
  if (paletteOpen()) closePalette();
  else openPalette();
}

export function dispatch(id: string): void {
  const route = sidebar().find((r) => pageOf(r).key === id);
  if (route !== undefined) nav.open(route);
  else run(id);
  closePalette();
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
              closeOnEscape={false}
              onCancel={closePalette}
              style={{
                flex: 1,
                flexDirection: "column",
                alignItems: "center",
                paddingTop: 72,
                paddingHorizontal: 16,
                backgroundColor: backdrop(),
              }}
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
            if (!event.open) closePalette();
          }}
          parent="main"
          defaultPosition="parentCenter"
          defaultSize={{ width: CARD_WIDTH, height: CARD_HEIGHT }}
          resizable={false}
          level="floating"
          transparent
          shadow={false}
          backdrop="none"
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
  const glass = useGlass();
  return (
    <View
      testID="palette-card"
      class={props.fill ? "flex-1 w-full flex-col overflow-hidden rounded-xl" : "w-full flex-col overflow-hidden rounded-xl shadow-lg"}
      style={[
        props.fill && !glass() && platform.os !== "web" ? { backgroundColor: token("popover") } : popoverGround(),
        props.fill ? undefined : { maxWidth: CARD_WIDTH, maxHeight: CARD_HEIGHT },
        {
          borderWidth: 1,
          borderColor: token("border"),
        },
      ]}
    >
      <Command
        ref={(ref) => api.set(ref)}
        items={items}
        searchable
        filterable
        autoFocus
        separator
        accessibilityLabel={t("shell.palette.label")}
        placeholder={t("shell.palette.placeholder")}
        onQueryChange={() => typed.update((n) => n + 1)}
        searchBarStyle={{
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderColor: token("border"),
        }}
        searchStyle={{
          height: 28,
          paddingHorizontal: 4,
          fontSize: 15,
          color: token("popover-foreground"),
          backgroundColor: "transparent",
          borderWidth: 0,
        }}
        listStyle={{ paddingHorizontal: 6, paddingVertical: 6, gap: 1, maxHeight: props.fill || !platform.desktop ? undefined : LIST_HEIGHT }}
        itemClass="rounded-lg px-2 py-0 text-sm focus:bg-accent selected:font-medium disabled:opacity-50"
        groupStyle={{
          paddingHorizontal: 10,
          paddingTop: 8,
          paddingBottom: 4,
          fontSize: 11,
          fontWeight: 600,
          color: token("muted-foreground"),
        }}
        separatorStyle={{
          height: 1,
          marginVertical: 4,
          marginHorizontal: 8,
          backgroundColor: token("border"),
        }}
        renderItem={(entry) => (
          <PaletteRow
            entry={entry}
            note={notes.get(entry.id) ?? null}
            svg={icons.get(entry.id) ?? COMMAND}
          />
        )}
        footer={<PaletteFooter api={api} typed={typed} />}
        onSelect={({ id }) => dispatch(id)}
        onCancel={closePalette}
      />
    </View>
  );
}

function PaletteRow(props: { entry: CommandEntry; note: string | null; svg: string }): JSX.Element {
  const { entry, note, svg } = props;
  return (
    <View class="flex-row items-center gap-2.5" style={{ minHeight: platform.desktop ? 32 : 44, paddingHorizontal: 6, paddingVertical: 4 }}>
      <Image
        src={svgUri(svg)}
        style={{ width: 15, height: 15, tintColor: token("muted-foreground") }}
      />
      <View class="flex-1 flex-col">
        <Text class="text-[13px]" style={{ color: token("popover-foreground"), numberOfLines: 1 }}>
          {entry.label}
        </Text>
        {note === null ? null : (
          <Text class="text-[11px]" style={{ color: token("muted-foreground"), numberOfLines: 1 }}>
            {note}
          </Text>
        )}
      </View>
      {entry.checked ? <Image src={svgUri(CHECK)} style={{ width: 14, height: 14, tintColor: token("primary") }} /> : null}
      {entry.shortcutLabel === null || entry.shortcutLabel === undefined ? null : (
        <View
          class="rounded-[5px]"
          style={{
            paddingHorizontal: 6,
            paddingVertical: 2,
            backgroundColor: withAlpha(token("foreground"), 0.08),
          }}
        >
          <Text class="text-[11px]" style={{ color: token("muted-foreground") }}>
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
        height: 32,
        paddingHorizontal: 12,
        borderTopWidth: 1,
        borderColor: token("border"),
      }}
    >
      <Text testID="palette-count" class="text-[11px]" style={{ color: token("muted-foreground") }}>
        {t("shell.palette.count", { count: count() })}
      </Text>
      <Text class="text-[11px]" style={{ color: token("muted-foreground") }}>
        {t("shell.palette.hints")}
      </Text>
    </View>
  );
}
