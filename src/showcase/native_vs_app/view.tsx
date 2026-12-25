import { platform, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Native } from "starter-native";
import { PageBody, PageScroll } from "../../ui/Layout";
import { Caption, PageIntro } from "../../ui/Text";
import * as design from "../../ui/Design";
import { ActionSheetCompare, AlertCompare, DialogCompare, SheetCompare } from "./rows_asking";
import { CalendarCompare, ColorCompare, DateCompare, ProgressCompare, SliderCompare, StepperCompare, TextCompare, TimeCompare } from "./rows_values";
import { ButtonCompare, CheckboxCompare, GlassCompare, PopupCompare, RadioCompare, SegmentedCompare, SwitchCompare, TabsCompare } from "./rows";

function platformNote(): string {
  if (Native.onMacOs()) return t("native_vs_app.platform.macos");
  if (Native.onIos()) return t("native_vs_app.platform.ios");
  if (platform.os === "android") return t("native_vs_app.platform.android");
  return t("native_vs_app.platform.other");
}

export function NativeVsAppPage(): JSX.Element {
  const volume = signal(40);
  return (
    <View class="flex-1 bg-background text-foreground">
      <PageScroll top={0} testID="native-scroll">
        <PageBody style={{ maxWidth: design.showcase.pageMax }}>
          <PageIntro summary={t("native_vs_app.summary")} />
          <GlassCompare />
          <ButtonCompare />
          <SwitchCompare />
          <CheckboxCompare />
          <RadioCompare />
          <SegmentedCompare />
          <TabsCompare />
          <PopupCompare />
          <TextCompare />
          <SliderCompare volume={volume} />
          <ProgressCompare volume={volume} />
          <StepperCompare />
          <DateCompare />
          <TimeCompare />
          <CalendarCompare />
          <ColorCompare />
          <AlertCompare />
          <DialogCompare />
          <SheetCompare />
          <ActionSheetCompare />
          <Caption>{platformNote()}</Caption>
        </PageBody>
      </PageScroll>
    </View>
  );
}
