import { Scroll, View, Text, createAnimatedValue, signal, token } from "nsh";
import { t } from "nsh/i18n";
import { frost } from "../../ui/Glass";
import { ApiLine, MotionSection, StatusLine, said } from "./parts";
import type { Said } from "./parts";
import * as design from "../../ui/Design";

const HEADER = 52;

export function CollapsingHeader() {
  const offset = createAnimatedValue(0);
  const shown = offset.diffClamp(0, HEADER);
  const rest = signal<Said>(said(() => t("motion.header.rest", { at: 0 })));
  return (
    <MotionSection title={t("motion.header.title")} subtitle={t("motion.header.subtitle")}>
      <View class="flex-col gap-3">
        <View class="overflow-hidden rounded-(--radius) border border-border" style={{ height: 300 }}>
          <Scroll
            class="absolute inset-0"
            testID="header-scroll"
            scrollValue={offset}
            onScrollEnd={(e) => rest.set(said(() => t("motion.header.rest", { at: Math.round(e.offset.y) })))}
          >
            <View class="flex-col gap-1.5" style={{ paddingTop: HEADER + 8, paddingLeft: 8, paddingRight: 8, paddingBottom: 8 }}>
              {Array.from({ length: 24 }, (_, i) => (
                <View
                  class="flex-row items-center rounded-(--radius) border border-border bg-card"
                  style={{ height: 44, paddingLeft: 12, paddingRight: 12 }}
                >
                  <Text class="flex-1 text-card-foreground" style={{ fontSize: design.demo.text.body }}>
                    {t("motion.header.row", { n: i + 1 })}
                  </Text>
                </View>
              ))}
            </View>
          </Scroll>
          <View
            class="absolute left-0 right-0 top-0 flex-row items-center"
            style={{
              ...frost(token("secondary")),
              height: HEADER,
              paddingLeft: 14,
              paddingRight: 14,
              transform: [{ translateY: shown.mul(-1) }],
              opacity: shown.interpolate({ inputRange: [0, HEADER], outputRange: [1, 0] }),
            }}
          >
            <Text class="font-semibold text-secondary-foreground" style={{ fontSize: design.demo.text.row }}>
              {t("motion.header.now_playing")}
            </Text>
          </View>
        </View>
        <StatusLine testId="header-rest" status={rest} />
        <ApiLine label={t("motion.header.api")} api="scroll_value + diff_clamp(0, 52)" />
      </View>
    </MotionSection>
  );
}
