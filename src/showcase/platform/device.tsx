import { fontScale, lifecycle, locale, pixelRatio, platform, reduceMotion, safeAreaInsets, screenReaderEnabled, windowSize } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { dark } from "../../store/appearance";
import { Columns, Fact, Facts, Stack } from "../../ui/Columns";
import * as design from "../../ui/Design";
import { PageBody, PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { Panel } from "./widgets";

const yesNo = (value: boolean) => t(value ? "platform.value.yes" : "platform.value.no");

function DeviceCard(): JSX.Element {
  return (
    <Panel title="platform.device.title">
      <Facts>
        <Fact label={t("platform.device.os")} value={platform.name} />
        <Fact label={t("platform.device.version")} value={platform.version} />
        <Fact label={t("platform.device.idiom")} value={t(`platform.idiom.${platform.idiom}`)} />
        <Fact label={t("platform.device.locale")} value={locale()} />
        <Fact label={t("platform.device.appearance")} value={t(dark() ? "platform.value.dark" : "platform.value.light")} />
        <Fact label={t("platform.device.font_scale")} value={`${fontScale().toFixed(2)}×`} />
        <Fact label={t("platform.device.pixel_ratio")} value={`${pixelRatio().toFixed(2)}×`} />
        <Fact label={t("platform.device.reader")} value={yesNo(screenReaderEnabled())} />
        <Fact label={t("platform.device.reduce_motion")} value={yesNo(reduceMotion())} />
        <Fact label={t("platform.device.lifecycle")} value={t(`platform.lifecycle.${lifecycle()}`)} />
        <Fact label={t("platform.device.window")} value={`${Math.round(windowSize().width)} × ${Math.round(windowSize().height)} pt`} />
        <Fact label={t("platform.device.catalyst")} value={yesNo(platform.catalyst)} />
      </Facts>
    </Panel>
  );
}

function SafeAreaRows(): JSX.Element {
  const insets = safeAreaInsets();
  return (
    <Panel title="platform.safe_area.title">
      <Facts min={design.layout.factMin / 2}>
        <Fact label={t("platform.safe_area.top")} value={`${Math.round(insets().top)} pt`} />
        <Fact label={t("platform.safe_area.right")} value={`${Math.round(insets().right)} pt`} />
        <Fact label={t("platform.safe_area.bottom")} value={`${Math.round(insets().bottom)} pt`} />
        <Fact label={t("platform.safe_area.left")} value={`${Math.round(insets().left)} pt`} />
      </Facts>
    </Panel>
  );
}

function LimitsCard(): JSX.Element {
  return (
    <Panel title="platform.limits.title">
      <Fact testID="platform-device-model" label={t("platform.device.model")} value={t("platform.limits.not_exposed")} />
    </Panel>
  );
}

export function PlatformDevicePage(): JSX.Element {
  return (
    <PageScroll top={0} testID="device-page-scroll">
      <PageBody>
        <PageIntro summary={t("platform_device.page_summary")} />
        <Columns min={design.layout.fieldMax}>
          <Stack>
            <DeviceCard />
          </Stack>
          <Stack>
            <SafeAreaRows />
            <LimitsCard />
          </Stack>
        </Columns>
      </PageBody>
    </PageScroll>
  );
}
