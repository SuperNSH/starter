import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { DialogCard, DialogOf, DialogSheet } from "../../../ui/Dialog";
import { Button } from "../../../ui/Button";
import { SheetOf } from "../../../ui/Sheet";
import { SwitchRow } from "../../../ui/Controls";
import { PageBody, PageScroll } from "../../../ui/Layout";
import { NavTile } from "../../../ui/Nav";
import { TileGrid } from "../../../ui/TileGrid";
import { notify } from "../../../ui/Toast";
import * as nav from "../../../store/nav";
import { PageIntro, HeaderTitle, Body, Muted } from "../../../ui/Text";
import { GROUPS, sectionsOf, type Block } from "./groups";
import { Navigated } from "./navigator";
import { sectionEntries, type OverlaySignals } from "./sections";

export function GalleryPage(): JSX.Element {
  return (
    <View class="flex-1 bg-background text-foreground">
      <PageScroll top={0} testID="gallery-scroll">
        <PageBody>
          <PageIntro summary={t("gallery.page.intro")} />
          <TileGrid
            items={GROUPS}
            tile={(group) => (
              <NavTile
                testID={`gallery-group-${group.id}`}
                title={t(group.titleKey)}
                summary={t(group.summaryKey)}
                icon={group.icon}
                count={String(group.sections.length)}
                onPress={() => nav.push(`gallery/${group.id}`)}
              />
            )}
          />
        </PageBody>
      </PageScroll>
    </View>
  );
}

export function GallerySections(props: { heading: string; blocks: readonly Block[] | null }): JSX.Element {
  const overlays: OverlaySignals = {
    openDialog: signal(false),
    openSheet: signal(false),
    openFormSheet: signal(false),
    openFullDialog: signal(false),
  };
  const unread = signal(false);
  const byDate = signal(true);
  const laid = () => {
    const all = sectionEntries(overlays);
    const blocks = props.blocks ?? all.map((item) => item.title);
    return { blocks, entries: sectionsOf(blocks).flatMap((title) => all.filter((item) => item.title === title)) };
  };
  const { blocks, entries } = laid();
  return (
    <View class="flex-1 bg-background text-foreground">
      <Navigated intro={t("gallery.page.intro")} entries={entries} blocks={blocks} />
      <DialogSheet open={overlays.openFormSheet} onCancel={() => overlays.openFormSheet.set(false)}>
        <View class="flex-col gap-3 p-6">
          <HeaderTitle>{t("gallery.page.invite.title")}</HeaderTitle>
          <Muted>{t("gallery.page.invite.body")}</Muted>
          <Button variant="outline" size="small" class="self-end" onPress={() => overlays.openFormSheet.set(false)}>
            {t("gallery.page.done")}
          </Button>
        </View>
      </DialogSheet>
      <DialogOf open={overlays.openFullDialog} onCancel={() => overlays.openFullDialog.set(false)}>
        <View class="flex-col gap-3 p-6">
          <HeaderTitle>{t("gallery.page.review.title")}</HeaderTitle>
          <Body>{t("gallery.page.review.body")}</Body>
          <Button variant="primary" size="small" class="self-end" onPress={() => overlays.openFullDialog.set(false)}>
            {t("gallery.page.done")}
          </Button>
        </View>
      </DialogOf>
      <DialogCard
        testID="gallery-draft-dialog"
        open={overlays.openDialog}
        title={t("gallery.page.draft.title")}
        onCancel={() => overlays.openDialog.set(false)}
        body={<Body>{t("gallery.page.draft.body")}</Body>}
        actions={
          <View class="flex-row justify-end gap-2">
            <Button variant="outline" size="small" onPress={() => overlays.openDialog.set(false)}>
              {t("gallery.page.cancel")}
            </Button>
            <Button
              variant="danger"
              size="small"
              onPress={() => {
                overlays.openDialog.set(false);
                notify(t("gallery.surfaces.draft_deleted"));
              }}
            >
              {t("gallery.page.delete")}
            </Button>
          </View>
        }
      />
      <SheetOf open={overlays.openSheet} title={t("gallery.page.filters.title")}>
        <SwitchRow
          label={t("gallery.page.filters.unread")}
          name="Only unread"
          checked={unread}
          onChange={(next: boolean) => unread.set(next)}
        />
        <SwitchRow
          label={t("gallery.page.filters.by_date")}
          name="Sort by date"
          checked={byDate}
          onChange={(next: boolean) => byDate.set(next)}
        />
      </SheetOf>
    </View>
  );
}
