import { Clipboard, keymap, platform, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button, IconSvgButton } from "../../../ui/Button";
import { CIRCLE_HELP } from "../../../ui/Icons";
import { confirmDestructive } from "../../../ui/Dialog";
import { CommandPalette, commandEntry } from "../../../ui/Command";
import {
  CheckableMenuEntry,
  ContextMenuOf,
  DestructiveMenuEntry,
  DropdownMenu,
  HoverCardOf,
  MenuDivider,
  MenuEntry,
  PopoverOf,
  SubmenuOf,
  TooltipOf,
} from "../../../ui/Popups";
import { notify } from "../../../ui/Toast";
import { AvatarImage } from "../../../ui/Avatar";
import { Card, Section } from "../../../ui/Layout";
import { Body, Muted, RowLabel } from "../../../ui/Text";
import { info } from "../../../services/manifest";
import { toggle } from "../../../store/appearance";
import * as nav from "../../../store/nav";
import * as design from "../../../ui/Design";
import { sectionTitle } from "./navigator";
import type { OverlaySignals } from "./sections";

function runCommand(id: string): void {
  if (id === "open.gallery") nav.open("gallery");
  if (id === "toggle.dark") toggle();
  if (id === "copy.id") {
    Clipboard.writeText(info().id);
    notify(t("gallery.surfaces.copied"));
  }
}

export function OverlaysSection(props: OverlaySignals): JSX.Element {
  const detailsOpen = signal(false);
  const helpOpen = signal(false);
  const showHidden = signal(true);
  const picked = signal("");
  const pick = (label: string) => () => picked.set(label.replace("…", ""));
  return (
    <Section title={sectionTitle("Overlays")}>
      <View class="flex-col gap-4">
        <View class="flex-row flex-wrap gap-2">
          <DropdownMenu triggerLabel={t("gallery.surfaces.actions")}>
            <MenuEntry onSelect={pick(t("gallery.surfaces.rename"))}>{t("gallery.surfaces.rename")}</MenuEntry>
            <MenuEntry onSelect={pick(t("gallery.surfaces.duplicate"))}>{t("gallery.surfaces.duplicate")}</MenuEntry>
            <CheckableMenuEntry checked={showHidden} onChange={(next: boolean) => showHidden.set(next)}>
              {t("gallery.surfaces.show_hidden")}
            </CheckableMenuEntry>
            <SubmenuOf
              label={t("gallery.surfaces.move_to")}
              items={[
                { label: t("gallery.surfaces.projects"), onSelect: pick(t("gallery.surfaces.projects")), destructive: false },
                { label: t("gallery.surfaces.archive"), onSelect: pick(t("gallery.surfaces.archive")), destructive: false },
              ]}
            />
            <MenuDivider />
            <DestructiveMenuEntry onSelect={pick(t("gallery.surfaces.delete_menu"))}>{t("gallery.surfaces.delete_menu")}</DestructiveMenuEntry>
          </DropdownMenu>
          <Button variant="outline" onPress={() => props.openSheet.set(true)}>
            {t("gallery.surfaces.filters_sheet")}
          </Button>
          <Button
            variant="danger"
            onPress={() =>
              confirmDestructive(
                t("gallery.page.draft.title"),
                t("gallery.surfaces.cannot_undo"),
                t("gallery.page.delete"),
                (confirmed: boolean) => {
                  if (confirmed) notify(t("gallery.surfaces.draft_deleted"));
                },
              )
            }
          >
            {t("gallery.surfaces.delete_draft")}
          </Button>
          <Button variant="primary" onPress={() => notify(t("gallery.surfaces.notified"))}>
            {t("gallery.surfaces.notify")}
          </Button>
        </View>
        <View class="flex-row flex-wrap items-center gap-2">
          <PopoverOf
            trigger={
              <Button variant="outline" expanded={detailsOpen()}>
                {t("gallery.surfaces.details")}
              </Button>
            }
            onOpenChange={(open: boolean) => detailsOpen.set(open)}
          >
            <View class="w-[220px] flex-col gap-1 p-3">
              <Body>{t("gallery.surfaces.shipped")}</Body>
              <Muted>{t("gallery.surfaces.popover_note")}</Muted>
            </View>
          </PopoverOf>
          <IconSvgButton
            svg={CIRCLE_HELP}
            name="Help"
            onPress={() => helpOpen.set(!helpOpen())}
            tooltip={
              <TooltipOf open={helpOpen} onOpenChange={(open: boolean) => helpOpen.set(open)}>
                {t("gallery.surfaces.help_tip", { keys: keymap.label("mod+k") })}
              </TooltipOf>
            }
          />
          <HoverCardOf
            trigger={
              <View testID="gallery-hover-card" accessible role={platform.desktop ? undefined : "button"} accessibilityLabel="Ada Lovelace" class="flex-row items-center gap-2">
                <AvatarImage src={null} name="Ada Lovelace" size={design.height.strip} />
                <RowLabel>Ada Lovelace</RowLabel>
              </View>
            }
          >
            <View class="w-[200px] flex-col p-3">
              <Body>Ada Lovelace</Body>
              <Muted>{t("gallery.surfaces.ada_note")}</Muted>
            </View>
          </HoverCardOf>
        </View>
        <ContextMenuOf
          trigger={
            <Card>
              <View testID="gallery-context-card">
                <Body>{t("gallery.surfaces.context_note")}</Body>
              </View>
            </Card>
          }
        >
          <MenuEntry onSelect={pick(t("gallery.surfaces.duplicate_card"))}>{t("gallery.surfaces.duplicate_card")}</MenuEntry>
          <MenuDivider />
          <DestructiveMenuEntry onSelect={pick(t("gallery.surfaces.delete_card"))}>{t("gallery.surfaces.delete_card")}</DestructiveMenuEntry>
        </ContextMenuOf>
        <Muted>{picked() === "" ? t("gallery.surfaces.nothing_picked") : t("gallery.surfaces.picked", { action: picked() })}</Muted>
        <Card testID="gallery-palette" class="gap-0 overflow-hidden p-0">
          <CommandPalette
            items={[
              commandEntry("open.gallery", t("gallery.surfaces.cmd.open")),
              commandEntry("toggle.dark", t("gallery.surfaces.cmd.dark")),
              commandEntry("copy.id", t("gallery.surfaces.cmd.copy_id")),
            ]}
            placeholder={t("gallery.surfaces.cmd.placeholder")}
            autoFocus={false}
            onSelect={runCommand}
          />
        </Card>
        <View class="flex-row flex-wrap gap-2">
          <Button variant="outline" onPress={() => props.openDialog.set(true)}>
            {t("gallery.surfaces.open_dialog")}
          </Button>
          <Button variant="outline" onPress={() => props.openFormSheet.set(true)}>
            {t("gallery.surfaces.open_page_sheet")}
          </Button>
          <Button variant="outline" onPress={() => props.openFullDialog.set(true)}>
            {t("gallery.surfaces.open_full_dialog")}
          </Button>
        </View>
      </View>
    </Section>
  );
}
