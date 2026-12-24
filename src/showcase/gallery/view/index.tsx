import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { DialogCard, DialogOf, DialogSheet } from "../../../ui/Dialog";
import { Button } from "../../../ui/Button";
import { SheetOf } from "../../../ui/Sheet";
import { SwitchRow } from "../../../ui/Controls";
import { PageBody, PageScroll } from "../../../ui/Layout";
import { NavTile } from "../../../ui/Nav";
import * as nav from "../../../store/nav";
import { PageIntro, SectionTitle, Body, Muted } from "../../../ui/Text";
import { GROUPS } from "./groups";
import { Navigated, sectionTitle } from "./navigator";
import { sectionEntries, type OverlaySignals } from "./sections";
import * as design from "../../../ui/Design";

const LISTED = 3;

function groupSummary(sections: readonly string[]): string {
  const list = sections.slice(0, LISTED).map(sectionTitle).join(", ");
  return sections.length > LISTED ? t("gallery.page.group_more", { list, n: sections.length - LISTED }) : list;
}

export function GalleryPage(): JSX.Element {
  return (
    <View class="flex-1 bg-background text-foreground">
      <PageScroll top={0} testID="gallery-scroll">
        <PageBody class="self-center" style={{ maxWidth: design.showcase.pageMax }}>
          <PageIntro summary={t("gallery.page.intro")} />
          <View class="flex-row flex-wrap gap-3">
            {GROUPS.map((group) => (
              <NavTile
                testID={`gallery-group-${group.id}`}
                title={t(group.titleKey)}
                summary={groupSummary(group.sections)}
                icon={group.icon}
                count={String(group.sections.length)}
                onPress={() => nav.push(`gallery/${group.id}`)}
              />
            ))}
          </View>
        </PageBody>
      </PageScroll>
    </View>
  );
}

export function GallerySections(props: { heading: string; titles: readonly string[] | null }): JSX.Element {
  const overlays: OverlaySignals = {
    openDialog: signal(false),
    openSheet: signal(false),
    openFormSheet: signal(false),
    openFullDialog: signal(false),
    deletable: signal(false),
  };
  const unread = signal(false);
  const byDate = signal(true);
  const entries = () => {
    const all = sectionEntries(overlays);
    return props.titles === null ? all : props.titles.flatMap((title) => all.filter((item) => item.title === title));
  };
  return (
    <View class="flex-1 bg-background text-foreground">
      <PageScroll top={0} testID="gallery-scroll">
        <PageBody class="self-center" style={{ maxWidth: design.showcase.pageMax }}>
          <PageIntro summary={t("gallery.page.intro")} />
          <Navigated entries={entries()} />
        </PageBody>
      </PageScroll>
      <DialogSheet open={overlays.openFormSheet} onCancel={() => overlays.openFormSheet.set(false)}>
        <View class="flex-col gap-3 p-6">
          <SectionTitle>{t("gallery.page.invite.title")}</SectionTitle>
          <Muted>{t("gallery.page.invite.body")}</Muted>
          <Button variant="outline" size="small" class="self-end" onPress={() => overlays.openFormSheet.set(false)}>
            {t("gallery.page.done")}
          </Button>
        </View>
      </DialogSheet>
      <DialogOf open={overlays.openFullDialog} onCancel={() => overlays.openFullDialog.set(false)}>
        <View class="flex-col gap-3 p-6">
          <SectionTitle>{t("gallery.page.review.title")}</SectionTitle>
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
                overlays.deletable.set(true);
                overlays.openDialog.set(false);
              }}
            >
              {t("gallery.page.delete")}
            </Button>
          </View>
        }
      />
      <SheetOf open={overlays.openSheet} side="bottom">
        <View class="flex-col gap-3">
          <SectionTitle>{t("gallery.page.filters.title")}</SectionTitle>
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
        </View>
      </SheetOf>
    </View>
  );
}
