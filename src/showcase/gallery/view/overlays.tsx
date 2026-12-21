import { signal, View } from "nsh";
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
import { Card, Section } from "../../../ui/Layout";
import { Body, Muted } from "../../../ui/Text";
import { sectionTitle } from "./navigator";
import type { OverlaySignals } from "./sections";

export function OverlaysSection(props: OverlaySignals): JSX.Element {
  const popoverOpen = signal(false);
  const showHidden = signal(true);
  return (
    <Section title={sectionTitle("Overlays")}>
      <View class="flex-col gap-4">
        <View class="flex-row flex-wrap gap-2">
          <DropdownMenu triggerLabel={t("gallery.surfaces.actions")}>
            <MenuEntry onSelect={() => {}}>{t("gallery.surfaces.rename")}</MenuEntry>
            <MenuEntry onSelect={() => {}}>{t("gallery.surfaces.duplicate")}</MenuEntry>
            <CheckableMenuEntry checked={showHidden} onChange={(next: boolean) => showHidden.set(next)}>
              {t("gallery.surfaces.show_hidden")}
            </CheckableMenuEntry>
            <SubmenuOf
              label={t("gallery.surfaces.move_to")}
              items={[
                { label: t("gallery.surfaces.projects"), onSelect: () => {}, destructive: false },
                { label: t("gallery.surfaces.archive"), onSelect: () => {}, destructive: false },
              ]}
            />
            <MenuDivider />
            <DestructiveMenuEntry onSelect={() => {}}>{t("gallery.surfaces.delete_menu")}</DestructiveMenuEntry>
          </DropdownMenu>
          <Button variant="outline" onPress={() => props.openSheet.set(true)}>
            {t("gallery.surfaces.filters_sheet")}
          </Button>
          <Button
            variant="danger"
            disabled={!props.deletable()}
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
          <Button variant="primary" onPress={() => notify(t("gallery.surfaces.copied"))}>
            {t("gallery.surfaces.notify")}
          </Button>
        </View>
        <View class="flex-row flex-wrap items-center gap-2">
          <PopoverOf
            trigger={
              <Button variant="outline" onPress={() => popoverOpen.set(!popoverOpen())}>
                {t("gallery.surfaces.details")}
              </Button>
            }
            onOpenChange={(open: boolean) => popoverOpen.set(open)}
          >
            <View class="w-[220px] flex-col gap-1">
              <Body>{t("gallery.surfaces.shipped")}</Body>
              <Muted>{t("gallery.surfaces.popover_note")}</Muted>
            </View>
          </PopoverOf>
          <View>
            <TooltipOf>{t("gallery.surfaces.help_tip")}</TooltipOf>
            <IconSvgButton svg={CIRCLE_HELP} name="Help" onPress={() => {}} />
          </View>
          <HoverCardOf
            trigger={
              <Button variant="ghost" onPress={() => {}}>
                {t("gallery.surfaces.hover_me")}
              </Button>
            }
          >
            <View class="w-[200px] flex-col">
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
          <MenuEntry onSelect={() => {}}>{t("gallery.surfaces.duplicate_card")}</MenuEntry>
          <MenuDivider />
          <DestructiveMenuEntry onSelect={() => {}}>{t("gallery.surfaces.delete_card")}</DestructiveMenuEntry>
        </ContextMenuOf>
        <View testID="gallery-palette" class="overflow-hidden rounded-lg border border-border bg-popover">
        <CommandPalette
          items={[
            commandEntry("open.gallery", t("gallery.surfaces.cmd.open")),
            commandEntry("toggle.dark", t("gallery.surfaces.cmd.dark")),
            commandEntry("copy.id", t("gallery.surfaces.cmd.copy_id")),
          ]}
          placeholder={t("gallery.surfaces.cmd.placeholder")}
          autoFocus={false}
          onSelect={() => notify(t("gallery.surfaces.cmd.run"))}
        />
        </View>
        <View class="flex-row flex-wrap gap-2">
          <Button variant="outline" size="small" onPress={() => props.openDialog.set(true)}>
            {t("gallery.surfaces.open_dialog")}
          </Button>
          <Button variant="outline" size="small" onPress={() => props.openFormSheet.set(true)}>
            {t("gallery.surfaces.open_page_sheet")}
          </Button>
          <Button variant="outline" size="small" onPress={() => props.openFullDialog.set(true)}>
            {t("gallery.surfaces.open_full_dialog")}
          </Button>
        </View>
      </View>
    </Section>
  );
}
