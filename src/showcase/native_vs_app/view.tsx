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
import { AlertsCompare, CalendarCompare, ColorCompare, DateCompare, SliderCompare, StepperCompare, TextCompare } from "./rows_values";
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
  const includeComments = signal(true);
  return (
    <View class="flex-1 bg-background text-foreground">
      <PageScroll top={0} testID="native-scroll">
        <PageBody class="max-w-[860px]">
          <PageIntro heading={<Text>{t("native_vs_app.title")}</Text>} summary={<Text>{t("native_vs_app.summary")}</Text>} />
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
          <CalendarCompare />
          <ColorCompare />
          <AlertsCompare openDialog={openDialog} openSheet={openSheet} />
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
      <ToastHost />
    </View>
  );
}
