import { Command } from "nsh/base";
import type { CommandEntry, CommandItem, CommandRef } from "nsh/base";
import { Text, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";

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
      searchBarStyle={{ padding: 8, borderBottomWidth: 1, borderBottomColor: token("border") }}
      searchStyle={{ height: 36, paddingHorizontal: 12, fontSize: 14, color: token("popover-foreground"), placeholderColor: token("muted-foreground") }}
      listStyle={{ padding: 4, gap: 2 }}
      itemClass="rounded-md px-2 py-1.5 text-sm focus:bg-accent selected:font-medium"
      groupStyle={{ paddingTop: 8, fontSize: 12, fontWeight: 500, color: token("muted-foreground") }}
      separatorStyle={{ height: 1, marginVertical: 4, backgroundColor: token("border") }}
      renderItem={(entry: CommandEntry) => (
        <View class="px-2 py-1.5">
          <Text class="text-sm text-popover-foreground">{entry.label}</Text>
        </View>
      )}
      onSelect={(e) => props.onSelect(e.id)}
      onCancel={props.onCancel}
    />
  );
}
