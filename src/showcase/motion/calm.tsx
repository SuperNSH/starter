import { View, Text, createAnimatedValue, reduceMotion, signal } from "nsh";
import type { Signal } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { Stage } from "../../ui/Layout";
import { SwitchRow } from "../../ui/Controls";
import { ApiLine, MotionSection, Row, StatusLine, instant, said } from "./parts";
import type { Said } from "./parts";

const DRAWER = 220;

export function CalmMotion(props: { calm: Signal<boolean> }) {
  const open = signal(false);
  const status = signal<Said>(said(() => t("motion.status.idle")));
  const drawer = createAnimatedValue(DRAWER);
  const shown = signal(false);
  const reveal = () => {
    const to = open() ? DRAWER : 0;
    open.set(!open());
    const opening = to === 0;
    if (opening) shown.set(true);
    if (props.calm() || reduceMotion()) {
      drawer.set(to);
      shown.set(opening);
      status.set(instant(to));
      return;
    }
    const end = drawer.spring(to);
    void (async () => {
      const { finished } = await end;
      if (finished && !opening) shown.set(false);
      status.set(said(() => t(finished ? "motion.calm.sprung_finished" : "motion.calm.sprung_interrupted")));
    })();
  };
  return (
    <MotionSection title={t("motion.calm.title")}>
      <View class="flex-col gap-3">
        <SwitchRow
          label={t("motion.calm.switch")}
          checked={props.calm}
          onChange={(on) => props.calm.set(on)}
        />
        <Stage class="h-16">
          <View
            class="absolute bottom-0 right-0 top-0 items-center justify-center rounded-(--radius-card-inner) bg-primary"
            style={{ width: DRAWER, transform: [{ translateX: drawer }], opacity: shown() ? 1 : 0 }}
          >
            <Text class="text-sm font-semibold text-primary-foreground">{t("motion.calm.drawer")}</Text>
          </View>
        </Stage>
        <Row>
          <Button variant="secondary" size="small" class="self-start" onPress={reveal}>
            {open() ? t("motion.calm.shut") : t("motion.calm.reveal")}
          </Button>
          <StatusLine testId="calm-status" status={status} />
        </Row>
        <ApiLine label={t("motion.calm.api")} api="reduceMotion()" />
      </View>
    </MotionSection>
  );
}
