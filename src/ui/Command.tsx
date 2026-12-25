import { Command } from "nsh/base";
import type { CommandEntry, CommandItem, CommandRef } from "nsh/base";
import { platform, Text, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import * as design from "./Design";
import { Muted } from "./Text";
import { placeholderInk } from "./Tokens";

export function commandEntry(id: string, label: string): CommandItem {
  return { id, label };
}

export interface CommandPaletteProps {
  items: CommandItem[];
  placeholder: string;
  autoFocus?: boolean;
  onSelect: (id: string) => void;
  onCancel?: () => void;
  ref?: CommandRef | ((ref: CommandRef) => void);
}

export function CommandPalette(props: CommandPaletteProps): JSX.Element {
  return (
    <Command
      ref={props.ref}
      items={props.items}
      searchable
      filterable
      autoFocus={props.autoFocus}
      separator
      accessibilityLabel={t("ui.command.palette")}
      placeholder={props.placeholder}
      searchBarStyle={{ paddingHorizontal: design.palette.edge, paddingVertical: design.space.xs, borderBottomWidth: design.border.hairline, borderBottomColor: token("border") }}
      searchStyle={{ height: design.height.dense, paddingHorizontal: 0, fontSize: design.font.body, color: token("popover-foreground"), placeholderColor: placeholderInk() }}
      listStyle={{ padding: design.palette.inset, gap: design.space.tight }}
      itemClass="rounded-(--radius-overlay-inner) px-3 py-1 text-sm focus:bg-foreground/10 selected:bg-foreground/10"
      groupStyle={{ paddingHorizontal: design.palette.side, paddingTop: design.space.md, paddingBottom: design.space.xs, fontSize: design.font.caption, fontWeight: design.weight.medium, color: token("muted-foreground") }}
      separatorStyle={{ height: design.border.hairline, marginVertical: design.space.xs, backgroundColor: token("border") }}
      renderItem={(entry: CommandEntry) => (
        <View class={platform.desktop ? "min-h-6 justify-center" : "min-h-9 justify-center"}>
          <Text class="text-sm text-popover-foreground">{entry.label}</Text>
        </View>
      )}
      empty={<Muted class="p-4 text-center">{t("ui.command.empty")}</Muted>}
      onSelect={(e) => props.onSelect(e.id)}
      onCancel={props.onCancel}
    />
  );
}
