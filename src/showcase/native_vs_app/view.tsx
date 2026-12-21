import { platform, signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Native } from "starter-native";
import { Button } from "../../ui/Button";
import { DialogCard } from "../../ui/Dialog";
import { SwitchRow } from "../../ui/Controls";
import { PageBody, PageScroll } from "../../ui/Layout";
import { SheetOf } from "../../ui/Sheet";
import { Body, Muted, PageIntro, SectionTitle } from "../../ui/Text";
import { ToastHost } from "../../ui/Toast";
import { ActionSheetOf } from "../../ui/ActionSheet";
import { AlertOf } from "../../ui/Alert";
import { AlertsCompare, CalendarCompare, ColorCompare, DateCompare, SliderCompare, StepperCompare, TextCompare, TimeCompare } from "./rows_values";
import { ButtonCompare, CheckboxCompare, GlassCompare, PopupCompare, RadioCompare, SegmentedCompare, SwitchCompare, TabsCompare } from "./rows";

function platformNote(): string {
  if (Native.onMacOs()) return t("native_vs_app.platform.macos");
  if (Native.onIos()) return t("native_vs_app.platform.ios");
  if (platform.os === "android") return t("native_vs_app.platform.android");
  return t("native_vs_app.platform.other");
}

export function NativeVsAppPage(): JSX.Element {
  const openDialog = signal(false);
  const openSheet = signal(false);
  const openActions = signal(false);
  const openAlert = signal(false);
  const includeComments = signal(true);
  return (
    <View class="flex-1 bg-background text-foreground">
      <PageScroll top={0} testID="native-scroll">
        <PageBody class="self-center max-w-[860px]">
          <PageIntro summary={<Text>{t("native_vs_app.summary")}</Text>} />
          <Muted>{platformNote()}</Muted>
          <GlassCompare />
          <ButtonCompare />
          <SwitchCompare />
          <CheckboxCompare />
          <RadioCompare />
          <SegmentedCompare />
          <TabsCompare />
          <PopupCompare />
          <TextCompare />
          <SliderCompare />
          <StepperCompare />
          <DateCompare />
          <TimeCompare />
          <CalendarCompare />
          <ColorCompare />
          <AlertsCompare openAlert={openAlert} openDialog={openDialog} openSheet={openSheet} openActions={openActions} />
        </PageBody>
      </PageScroll>
      <DialogCard
        open={openDialog}
        title={t("native_vs_app.dialog.title")}
        onCancel={() => openDialog.set(false)}
        body={<Body>{t("native_vs_app.dialog.body")}</Body>}
        actions={
          <View class="flex-row justify-end gap-2">
            <Button variant="outline" size="small" onPress={() => openDialog.set(false)}>
              {t("native_vs_app.cancel")}
            </Button>
            <Button variant="danger" size="small" onPress={() => openDialog.set(false)}>
              {t("native_vs_app.discard")}
            </Button>
          </View>
        }
      />
      <SheetOf open={openSheet} side="bottom">
        <View class="flex-col gap-3">
          <SectionTitle>{t("native_vs_app.sheet.title")}</SectionTitle>
          <Muted>{t("native_vs_app.sheet.note")}</Muted>
          <SwitchRow label={t("native_vs_app.sheet.include_comments")} checked={includeComments} />
        </View>
      </SheetOf>
      <AlertOf
        native={false}
        open={openAlert}
        testID="alert"
        title={t("native_vs_app.dialog.title")}
        message={t("native_vs_app.dialog.body")}
        actions={[
          { id: "save", label: t("native_vs_app.save") },
          { id: "discard", label: t("native_vs_app.discard"), destructive: true },
        ]}
        onAnswer={() => undefined}
      />
      <ActionSheetOf
        native={false}
        open={openActions}
        testID="action-sheet"
        title={t("native_vs_app.alert.share_title")}
        message={t("native_vs_app.alert.share_message")}
        actions={[
          { id: "mail", label: t("native_vs_app.mail") },
          { id: "messages", label: t("native_vs_app.messages") },
          { id: "copy", label: t("native_vs_app.copy_link") },
        ]}
        onAnswer={() => undefined}
      />
      <ToastHost />
    </View>
  );
}
