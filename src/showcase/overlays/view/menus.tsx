import { ContextMenu, Menu, MenuItem, Popover, Submenu } from "nsh/base";
import { Image, Text, View, signal, token } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { CHECK, CHEVRON_RIGHT, svgUri } from "../../../ui/Icons";
import { TextField } from "../../../ui/Field";
import { DestructiveMenuEntry, MenuDivider, menuRowClass, menuSurfaceProps, popupSurfaceProps } from "../../../ui/Popups";
import { monoFamily } from "../../../ui/Text";
import { withAlpha } from "../../../ui/Tokens";
import { sayOf, sayWith, type Said } from "../said";
import { Caption, SaidLine, Shortcut, StatusLine, TriggerChip } from "./common";
import { popupNote, popupReasonKey } from "./reasons";
import * as design from "../../../ui/Design";
import { MenuGlass, PopupGlass } from "../../../ui/LiquidGlass";

const ROW_CLASS = menuRowClass();

interface Person {
  name: string;
  role: TranslationKey;
}

function GroupLabel(props: { label: TranslationKey }): JSX.Element {
  return <Text class="px-3 pb-1 pt-2 text-xs font-semibold text-muted-foreground">{t(props.label)}</Text>;
}

function RowLabel(props: { label: TranslationKey }): JSX.Element {
  return <Text class="flex-1 text-sm text-popover-foreground">{t(props.label)}</Text>;
}

function MenuRow(props: { accessibilityLabel?: string; onSelect?: () => void; children?: JSX.Element }): JSX.Element {
  return (
    <MenuItem accessibilityLabel={props.accessibilityLabel} onSelect={props.onSelect} class={ROW_CLASS}>
      {props.children}
    </MenuItem>
  );
}

export function PopoverSection(): JSX.Element {
  const open = signal(false);
  const invite = signal("");
  const people = signal<Person[]>([
    { name: "Floyd Wang", role: "overlays.popover.owner" },
    { name: "Mira Chen", role: "overlays.popover.can_edit" },
  ]);
  const status = signal<Said>(sayOf("overlays.status.closed"));
  const copied = signal(false);
  const invitable = () => invite().includes("@");
  const sendInvite = () => {
    if (!invitable()) return;
    const email = invite().trim();
    if (people().some((person) => person.name === email)) {
      status.set(sayWith("overlays.popover.already", email));
      return;
    }
    people.set([...people(), { name: email, role: "overlays.popover.can_view" }]);
    invite.set("");
    status.set(sayWith("overlays.popover.invited", email));
  };
  return (
    <View class="flex-col gap-3">
      <View class="flex-row items-center gap-2">
        <Button variant="outline" onPress={() => copied.set(true)}>
          {t("overlays.popover.copy")}
        </Button>
        <Text class="flex-1 text-xs text-muted-foreground">
          {copied() ? t("overlays.popover.copied") : t("overlays.popover.hint")}
        </Text>
      </View>
      <Popover
        {...popupSurfaceProps()}
        open={open()}
        placement="bottom"
        align="end"
        offset={6}
        margin={design.space.popup.margin}
        onOpenChange={(e) => {
          open.set(e.open);
          status.set(popupNote(e.open, popupReasonKey(e.reason)));
        }}
        trigger={<TriggerChip testID="share-trigger" label="overlays.popover.share" />}
      >
        <PopupGlass />
        <View class="w-[300px] flex-col gap-3 p-3">
          <Text class="text-base font-semibold text-popover-foreground">{t("overlays.popover.heading")}</Text>
          <View class="flex-row gap-2">
            <TextField
              class="flex-1"
              testID="invite-field"
              value={invite()}
              onChange={(text) => invite.set(text)}
              placeholder={t("overlays.popover.placeholder")}
            />
            <Button variant="outline" disabled={!invitable()} onPress={sendInvite}>
              {t("overlays.popover.invite")}
            </Button>
          </View>
          <Each of={people()} key={(person) => person.name}>
            {(person) => (
              <View class="flex-row items-center justify-between px-2 py-1">
                <Text class="text-sm text-popover-foreground">{person().name}</Text>
                <Text class="text-xs text-muted-foreground">{t(person().role)}</Text>
              </View>
            )}
          </Each>
        </View>
      </Popover>
      <Caption note="overlays.popover.note" />
      <SaidLine note={status} />
    </View>
  );
}

export function MenuSection(): JSX.Element {
  const lineNumbers = signal(true);
  const last = signal<Said>(sayOf("overlays.menu.none"));
  return (
    <View class="flex-col gap-3">
      <Menu
        {...menuSurfaceProps()}
        placement="bottom"
        align="start"
        offset={4}
        margin={design.space.popup.margin}
        trigger={<TriggerChip testID="actions-trigger" label="overlays.menu.trigger" />}
      >
        <MenuGlass>
          <GroupLabel label="overlays.menu.document" />
          <MenuRow accessibilityLabel="Rename" onSelect={() => last.set(sayOf("overlays.menu.renamed"))}>
            <RowLabel label="overlays.menu.rename" />
            <Shortcut keys="R" />
          </MenuRow>
          <MenuRow accessibilityLabel="Duplicate" onSelect={() => last.set(sayOf("overlays.menu.duplicated"))}>
            <RowLabel label="overlays.menu.duplicate" />
          </MenuRow>
          <MenuItem
            accessibilityLabel="Show line numbers"
            checked={lineNumbers()}
            onSelect={() => {
              lineNumbers.set(!lineNumbers());
              last.set(sayOf("overlays.menu.toggled"));
            }}
            indicatorClass="opacity-0 checked:opacity-100"
            indicator={<Image src={svgUri(CHECK)} style={{ width: design.icon.menuCheck, height: design.icon.menuCheck, tintColor: token("primary") }} />}
            class={ROW_CLASS}
          >
            <RowLabel label="overlays.menu.line_numbers" />
          </MenuItem>
          <MenuDivider />
          <GroupLabel label="overlays.menu.export" />
          <Submenu
            offset={4}
            trigger={
              <MenuItem class={ROW_CLASS}>
                <RowLabel label="overlays.menu.export_as" />
                <Image src={svgUri(CHEVRON_RIGHT)} style={{ width: design.demo.icon.inline, height: design.demo.icon.inline, tintColor: token("muted-foreground") }} />
              </MenuItem>
            }
            back={
              <MenuItem class={ROW_CLASS}>
                <RowLabel label="overlays.menu.back" />
              </MenuItem>
            }
          >
            <MenuGlass>
              <MenuRow
                accessibilityLabel="Export as Markdown"
                onSelect={() => last.set(sayWith("overlays.menu.exported", "Markdown"))}
              >
                <Text class="text-sm text-popover-foreground">Markdown</Text>
              </MenuRow>
              <MenuRow accessibilityLabel="Export as HTML" onSelect={() => last.set(sayWith("overlays.menu.exported", "HTML"))}>
                <Text class="text-sm text-popover-foreground">HTML</Text>
              </MenuRow>
            </MenuGlass>
          </Submenu>
          <MenuDivider />
          <DestructiveMenuEntry onSelect={() => last.set(sayOf("overlays.menu.deleted"))}>{t("overlays.menu.delete")}</DestructiveMenuEntry>
        </MenuGlass>
      </Menu>
      <Caption note="overlays.menu.note" />
      <SaidLine note={last} />
      <StatusLine>{lineNumbers() ? t("overlays.menu.lines_on") : t("overlays.menu.lines_off")}</StatusLine>
    </View>
  );
}

export function ContextSection(): JSX.Element {
  const last = signal<Said>(sayOf("overlays.context.none"));
  return (
    <View class="flex-col gap-3">
      <ContextMenu
        {...menuSurfaceProps()}
        trigger={
          <View
            testID="file-card"
            class="w-full flex-col gap-1 rounded-(--radius) border border-border p-4"
            style={{ backgroundColor: withAlpha(token("muted"), 0.4) }}
          >
            <Text class="text-sm text-foreground" style={{ fontFamily: monoFamily() }}>
              quarterly-report.md
            </Text>
            <Caption note="overlays.context.hint" />
          </View>
        }
      >
        <MenuGlass>
          <MenuRow accessibilityLabel="Copy" onSelect={() => last.set(sayOf("overlays.context.copied"))}>
            <RowLabel label="overlays.context.copy" />
            <Shortcut keys="C" />
          </MenuRow>
          <MenuRow accessibilityLabel="Move to archive" onSelect={() => last.set(sayOf("overlays.context.archived"))}>
            <RowLabel label="overlays.context.archive" />
          </MenuRow>
          <MenuDivider />
          <DestructiveMenuEntry onSelect={() => last.set(sayOf("overlays.menu.deleted"))}>{t("overlays.context.delete")}</DestructiveMenuEntry>
        </MenuGlass>
      </ContextMenu>
      <Caption note="overlays.context.note" />
      <SaidLine note={last} />
    </View>
  );
}
