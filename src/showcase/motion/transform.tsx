import { Text, View, batch, computed, createAnimatedValue, platform, signal } from "nsh";
import type { PanEvent } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { ApiLine, MotionSection, Row, StatusLine, said } from "./parts";
import { Stage } from "../../ui/Layout";

const SIZE = 160;

export function PinchRotate() {
  const x = createAnimatedValue(0);
  const y = createAnimatedValue(0);
  const scale = createAnimatedValue(1);
  const angle = createAnimatedValue(0);
  const drag = signal(0);
  const pinched = signal(1);
  const turned = signal(0);
  const status = computed(() =>
    said(() => t("motion.transform.status", { drag: drag(), scale: pinched().toFixed(2), angle: turned() })),
  );
  const reset = () => {
    void x.spring(0);
    void y.spring(0);
    void scale.spring(1);
    void angle.spring(0);
    batch(() => {
      drag.set(0);
      pinched.set(1);
      turned.set(0);
    });
  };
  return (
    <MotionSection title={t("motion.transform.title")}>
      <View class="flex-col gap-3">
        <Stage class="items-center justify-center" style={{ height: SIZE + 24 }}>
          <View
            testID="transform-card"
            class="items-center justify-center overflow-hidden rounded-(--radius-card) border border-border bg-primary"
            style={{
              width: SIZE,
              height: SIZE,
              transform: [{ translateX: x }, { translateY: y }, { scale }, { rotate: angle }],
            }}
            pan={{ x, y }}
            pinch={{ scale }}
            rotation={{ angle }}
            onPanEnd={(e: PanEvent) => drag.set(Math.round(Math.hypot(e.translation.x, e.translation.y)))}
            onPinchEnd={(e) => pinched.set(e.scale)}
            onRotationEnd={(e) => turned.set(Math.round(e.rotation))}
          >
            <Text class="text-base font-semibold text-primary-foreground">
              {t("motion.transform.drag_me")}
            </Text>
          </View>
        </Stage>
        <Row>
          <View class={platform.desktop ? undefined : "w-full"}>
            <Button variant="secondary" size="small" onPress={reset}>
              {t("motion.transform.reset")}
            </Button>
          </View>
          <StatusLine testId="transform-status" status={status} />
        </Row>
        <ApiLine label={t("motion.transform.api")} api="pan + pinch + rotation" />
      </View>
    </MotionSection>
  );
}
