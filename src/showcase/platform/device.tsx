import { fontScale, lifecycle, locale, pixelRatio, platform, reduceMotion, safeAreaInsets, screenReaderEnabled, windowSize, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { dark } from "../../store/appearance";
import { GroupRow } from "../../ui/GroupCard";
import { PageBody, PageScroll } from "../../ui/Layout";
import { Body, PageIntro } from "../../ui/Text";
import { InfoRow, Panel } from "./widgets";

const yesNo = (value: boolean) => t(value ? "platform.value.yes" : "platform.value.no");

function DeviceCard(): JSX.Element {
  return (
    <Panel title="platform.device.title">
      <View class="flex-col">
        <InfoRow first label="platform.device.os" value={() => platform.name} />
        <InfoRow label="platform.device.version" value={() => platform.version} />
        <InfoRow label="platform.device.idiom" value={() => t(`platform.idiom.${platform.idiom}`)} />
        <InfoRow label="platform.device.locale" value={() => locale()} />
        <InfoRow label="platform.device.appearance" value={() => t(dark() ? "platform.value.dark" : "platform.value.light")} />
        <InfoRow label="platform.device.font_scale" value={() => `${fontScale().toFixed(2)}×`} />
        <InfoRow label="platform.device.pixel_ratio" value={() => `${pixelRatio().toFixed(2)}×`} />
        <InfoRow label="platform.device.reader" value={() => yesNo(screenReaderEnabled())} />
        <InfoRow label="platform.device.reduce_motion" value={() => yesNo(reduceMotion())} />
        <InfoRow label="platform.device.lifecycle" value={() => t(`platform.lifecycle.${lifecycle()}`)} />
        <InfoRow label="platform.device.window" value={() => `${Math.round(windowSize().width)} × ${Math.round(windowSize().height)} pt`} />
        <InfoRow label="platform.device.catalyst" value={() => yesNo(platform.catalyst)} />
      </View>
    </Panel>
  );
}

function SafeAreaRows(): JSX.Element {
  const insets = safeAreaInsets();
  return (
    <Panel title="platform.safe_area.title">
      <View class="flex-col">
        <InfoRow first label="platform.safe_area.top" value={() => `${Math.round(insets().top)} pt`} />
        <InfoRow label="platform.safe_area.right" value={() => `${Math.round(insets().right)} pt`} />
        <InfoRow label="platform.safe_area.bottom" value={() => `${Math.round(insets().bottom)} pt`} />
        <InfoRow label="platform.safe_area.left" value={() => `${Math.round(insets().left)} pt`} />
      </View>
    </Panel>
  );
}

function LimitsCard(): JSX.Element {
  return (
    <Panel title="platform.limits.title">
      <GroupRow first testID="platform-device-model" label={t("platform.device.model")} control={<Body>{t("platform.limits.not_exposed")}</Body>} />
    </Panel>
  );
}

export function PlatformDevicePage(): JSX.Element {
  return (
    <PageScroll top={0} testID="device-page-scroll">
      <PageBody>
        <PageIntro summary={t("platform_device.page_summary")} />
        <DeviceCard />
        <SafeAreaRows />
        <LimitsCard />
      </PageBody>
    </PageScroll>
  );
}
