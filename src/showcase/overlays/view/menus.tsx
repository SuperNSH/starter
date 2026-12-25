import { Clipboard, platform, View, signal } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { TextField } from "../../../ui/Field";
import { Stage } from "../../../ui/Layout";
import {
  CheckableMenuEntry,
  ContextMenuOf,
  DestructiveMenuEntry,
  DropdownMenu,
  MenuDivider,
  MenuEntry,
  MenuLabel,
  PopoverOf,
  SubmenuOf,
} from "../../../ui/Popups";
import { Body, Caption as SmallText, SectionTitle } from "../../../ui/Text";
import { sayOf, sayWith, type Said } from "../said";
import { Caption, Readout, Row, SaidLine, Shortcut, StatusLine, TriggerChip } from "./common";
import { popupNote, popupReasonKey } from "./reasons";

const ROADMAP_LINK = "https://example.com/q3-roadmap";

interface Person {
  name: string;
  role: TranslationKey;
}

export function PopoverSection(): JSX.Element {
  const invite = signal("");
  const people = signal<Person[]>([
    { name: "Floyd Wang", role: "overlays.popover.owner" },
    { name: "Mira Chen", role: "overlays.popover.can_edit" },
  ]);
  const status = signal<Said>(sayOf("overlays.status.closed"));
  const copied = signal(false);
  const copyLink = () => {
    void Clipboard.writeText(ROADMAP_LINK);
    copied.set(true);
  };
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
      <Row>
        <View class={platform.desktop ? undefined : "w-full"}>
          <PopoverOf
            placement="bottom"
            align="start"
            onOpenChange={(open, reason) => status.set(popupNote(open, popupReasonKey(reason)))}
            trigger={<TriggerChip testID="share-trigger" label="overlays.popover.share" />}
          >
            <View class="w-[300px] flex-col gap-3 p-3">
              <SectionTitle class="text-popover-foreground">{t("overlays.popover.heading")}</SectionTitle>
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
                    <Body class="text-popover-foreground">{person().name}</Body>
                    <SmallText>{t(person().role)}</SmallText>
                  </View>
                )}
              </Each>
            </View>
          </PopoverOf>
        </View>
        <Button variant="outline" onPress={copyLink}>
          {t("overlays.popover.copy")}
        </Button>
        <SaidLine note={status} />
      </Row>
      <SmallText>{copied() ? t("overlays.popover.copied") : t("overlays.popover.hint")}</SmallText>
    </View>
  );
}

export function MenuSection(): JSX.Element {
  const lineNumbers = signal(true);
  const last = signal<Said>(sayOf("overlays.menu.none"));
  const exported = (format: string) => ({
    label: format,
    name: `Export as ${format}`,
    destructive: false,
    onSelect: () => last.set(sayWith("overlays.menu.exported", format)),
  });
  return (
    <View class="flex-col gap-3">
      <Row>
        <View class={platform.desktop ? undefined : "w-full"}>
          <DropdownMenu
            triggerLabel={t("overlays.menu.trigger")}
            placement="bottom"
            align="start"
            trigger={<TriggerChip testID="actions-trigger" label="overlays.menu.trigger" />}
          >
            <MenuLabel>{t("overlays.menu.document")}</MenuLabel>
            <MenuEntry name="Rename" onSelect={() => last.set(sayOf("overlays.menu.renamed"))} trailing={<Shortcut keys="R" />}>
              {t("overlays.menu.rename")}
            </MenuEntry>
            <MenuEntry name="Duplicate" onSelect={() => last.set(sayOf("overlays.menu.duplicated"))}>
              {t("overlays.menu.duplicate")}
            </MenuEntry>
            <CheckableMenuEntry
              name="Show line numbers"
              checked={lineNumbers}
              closeOnSelect
              onChange={(next) => {
                lineNumbers.set(next);
                last.set(sayOf("overlays.menu.toggled"));
              }}
            >
              {t("overlays.menu.line_numbers")}
            </CheckableMenuEntry>
            <MenuDivider />
            <MenuLabel>{t("overlays.menu.export")}</MenuLabel>
            <SubmenuOf label={t("overlays.menu.export_as")} back={t("overlays.menu.back")} items={[exported("Markdown"), exported("HTML")]} />
            <MenuDivider />
            <DestructiveMenuEntry onSelect={() => last.set(sayOf("overlays.menu.deleted"))}>{t("overlays.menu.delete")}</DestructiveMenuEntry>
          </DropdownMenu>
        </View>
        <Readout>
          <SaidLine note={last} />
          <StatusLine>{lineNumbers() ? t("overlays.menu.lines_on") : t("overlays.menu.lines_off")}</StatusLine>
        </Readout>
      </Row>
    </View>
  );
}

export function ContextSection(): JSX.Element {
  const last = signal<Said>(sayOf("overlays.context.none"));
  return (
    <View class="flex-col gap-3">
      <ContextMenuOf
        trigger={
          <Stage testID="file-card" class="w-full flex-col gap-1 p-4">
            <Body class="font-mono">quarterly-report.md</Body>
            <Caption note="overlays.context.hint" />
          </Stage>
        }
      >
        <MenuEntry name="Copy" onSelect={() => last.set(sayOf("overlays.context.copied"))} trailing={<Shortcut keys="C" />}>
          {t("overlays.context.copy")}
        </MenuEntry>
        <MenuEntry name="Move to archive" onSelect={() => last.set(sayOf("overlays.context.archived"))}>
          {t("overlays.context.archive")}
        </MenuEntry>
        <MenuDivider />
        <DestructiveMenuEntry onSelect={() => last.set(sayOf("overlays.menu.deleted"))}>{t("overlays.context.delete")}</DestructiveMenuEntry>
      </ContextMenuOf>
      <SaidLine note={last} />
    </View>
  );
}
