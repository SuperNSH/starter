import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { DialogCard, DialogOf, DialogSheet } from "../../../ui/Dialog";
import { Button } from "../../../ui/Button";
import { SheetOf } from "../../../ui/Sheet";
import { SwitchRow } from "../../../ui/Controls";
import { PageBody, PageScroll } from "../../../ui/Layout";
import { PageIntro, SectionTitle, Body, Muted } from "../../../ui/Text";
import { ToastHost } from "../../../ui/Toast";
import { Navigated } from "./navigator";
import { sectionEntries, type OverlaySignals } from "./sections";

export function GalleryPage(): JSX.Element {
  const overlays: OverlaySignals = {
    openDialog: signal(false),
    openSheet: signal(false),
    openFormSheet: signal(false),
    openFullDialog: signal(false),
    deletable: signal(false),
  };
  const unread = signal(false);
  const byDate = signal(true);
  return (
    <View class="flex-1 bg-background text-foreground">
      <PageScroll top={0} testID="gallery-scroll">
        <PageBody style={{ maxWidth: 720 }}>
          <PageIntro heading={t("gallery.page.title")} summary={t("gallery.page.intro")} />
          <Navigated entries={sectionEntries(overlays)} />
        </PageBody>
      </PageScroll>
      <ToastHost />
      <DialogSheet open={overlays.openFormSheet} onCancel={() => overlays.openFormSheet.set(false)}>
        <View class="flex-col gap-3">
          <SectionTitle>{t("gallery.page.invite.title")}</SectionTitle>
          <Muted>{t("gallery.page.invite.body")}</Muted>
        </View>
      </DialogSheet>
      <DialogOf open={overlays.openFullDialog} onCancel={() => overlays.openFullDialog.set(false)}>
        <View class="flex-col gap-3 p-4">
          <SectionTitle>{t("gallery.page.review.title")}</SectionTitle>
          <Body>{t("gallery.page.review.body")}</Body>
          <Button variant="primary" size="small" onPress={() => overlays.openFullDialog.set(false)}>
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
