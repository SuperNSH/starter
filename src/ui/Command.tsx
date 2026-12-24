import { Command } from "nsh/base";
import type { CommandEntry, CommandItem, CommandRef } from "nsh/base";
import { Text, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import * as design from "./Design";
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
      searchBarStyle={{ padding: design.space.command.bar, borderBottomWidth: design.border.hairline, borderBottomColor: token("border") }}
      searchStyle={{ height: design.height.commandSearch, paddingHorizontal: design.space.command.search, fontSize: design.font.commandSearch, color: token("popover-foreground"), placeholderColor: placeholderInk() }}
      listStyle={{ padding: design.space.command.list, gap: design.space.command.listGap }}
      itemClass="rounded-(--radius-overlay-inner) px-2 py-1.5 text-sm focus:bg-foreground/10 selected:font-medium"
      groupStyle={{ paddingTop: design.space.command.group, fontSize: design.font.commandGroup, fontWeight: design.weight.medium, color: token("muted-foreground") }}
      separatorStyle={{ height: design.height.commandRule, marginVertical: design.space.command.rule, backgroundColor: token("border") }}
      renderItem={(entry: CommandEntry) => (
        <View>
          <Text class="text-sm text-popover-foreground">{entry.label}</Text>
        </View>
      )}
      onSelect={(e) => props.onSelect(e.id)}
      onCancel={props.onCancel}
    />
  );
}
