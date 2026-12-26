import { Scroll, View, createAnimatedValue, signal } from "nsh";
import { t } from "nsh/i18n";
import { popoverGround } from "../../ui/Glass";
import { GlassPanel } from "../../ui/LiquidGlass";
import { ApiLine, MotionSection, StatusLine, said } from "./parts";
import type { Said } from "./parts";
import { Stage } from "../../ui/Layout";
import { Body, SectionTitle } from "../../ui/Text";

const HEADER = 52;

export function CollapsingHeader() {
  const offset = createAnimatedValue(0);
  const shown = offset.diffClamp(0, HEADER);
  const rest = signal<Said>(said(() => t("motion.header.rest", { at: 0 })));
  return (
    <MotionSection title={t("motion.header.title")}>
      <View class="flex-col gap-3">
        <Stage style={{ height: 300 }}>
          <Scroll
            class="absolute inset-0"
            testID="header-scroll"
            scrollValue={offset}
            onScrollEnd={(e) => rest.set(said(() => t("motion.header.rest", { at: Math.round(e.offset.y) })))}
          >
            <View class="flex-col gap-2" style={{ paddingTop: HEADER + 8, paddingLeft: 8, paddingRight: 8, paddingBottom: 8 }}>
              {Array.from({ length: 24 }, (_, i) => (
                <View
                  class="flex-row items-center rounded-(--radius-control) border border-border bg-card"
                  style={{ height: 44, paddingLeft: 12, paddingRight: 12 }}
                >
                  <Body class="flex-1 text-card-foreground">{t("motion.header.row", { n: i + 1 })}</Body>
                </View>
              ))}
            </View>
          </Scroll>
          <View
            class="absolute left-0 right-0 top-0 flex-row items-center overflow-hidden"
            style={[
              popoverGround(),
              {
                height: HEADER,
                paddingLeft: 12,
                paddingRight: 12,
                transform: [{ translateY: shown.mul(-1) }],
                opacity: shown.interpolate({ inputRange: [0, HEADER], outputRange: [1, 0] }),
              },
            ]}
          >
            <GlassPanel surface="popover" radius={0} />
            <SectionTitle class="text-secondary-foreground">{t("motion.header.now_playing")}</SectionTitle>
          </View>
        </Stage>
        <StatusLine testId="header-rest" status={rest} />
        <ApiLine label={t("motion.header.api")} api="scrollValue + diffClamp(0, 52)" />
      </View>
    </MotionSection>
  );
}
