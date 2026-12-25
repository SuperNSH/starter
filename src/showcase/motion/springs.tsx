import { View, Easing, createAnimatedValue, reduceMotion, signal } from "nsh";
import type { Signal } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { SegmentedLabels } from "../../ui/Segmented";
import { ApiLine, MotionSection, Row, StatusLine, instant, said } from "./parts";
import type { Said } from "./parts";

const TRACK = 240;
const KNOB = 32;
const SPRINGS = [
  { stiffness: 120, damping: 14, mass: 1 },
  { stiffness: 180, damping: 8, mass: 1 },
  { stiffness: 400, damping: 30, mass: 1 },
];
const TWEENS = [250, 700];

function SpringPresets(props: { selected: Signal<number> }) {
  return (
    <SegmentedLabels
      testID="motion-spring-preset"
      selected={props.selected}
      labels={[t("motion.springs.gentle"), t("motion.springs.wobbly"), t("motion.springs.stiff")]}
      onSelect={(at) => props.selected.set(at)}
    />
  );
}

export function SpringTween(props: { calm: Signal<boolean> }) {
  const preset = signal(0);
  const tween = signal(0);
  const atStart = signal(true);
  const kind = signal(0);
  const status = signal<Said>(said(() => t("motion.springs.idle")));
  const x = createAnimatedValue(0);
  let run = 0;
  const go = () => {
    const to = atStart() ? TRACK : 0;
    atStart.set(!atStart());
    run += 1;
    const mine = run;
    if (props.calm() || reduceMotion()) {
      x.set(to);
      status.set(instant(to));
      return;
    }
    const end =
      kind() === 1
        ? x.timing(to, { duration: TWEENS[tween()], easing: Easing.inOut(Easing.cubic) })
        : x.spring(to, SPRINGS[preset()]);
    void (async () => {
      const { finished } = await end;
      if (run !== mine) return;
      const at = Math.round(await x.getValue());
      status.set(
        said(() => t(finished ? "motion.springs.rest_finished" : "motion.springs.rest_interrupted", { at })),
      );
    })();
  };
  return (
    <MotionSection title={t("motion.springs.title")}>
      <View class="flex-col gap-3">
        <View class="rounded-full bg-muted" style={{ width: TRACK, height: KNOB }}>
          <View
            class="absolute left-0 top-0 rounded-full bg-primary"
            style={{ width: KNOB, height: KNOB, transform: [{ translateX: x.mul((TRACK - KNOB) / TRACK) }] }}
          />
        </View>
        <Row>
          <SegmentedLabels
            testID="motion-spring-kind"
            selected={kind}
            labels={[t("motion.springs.spring"), t("motion.springs.tween")]}
            onSelect={(at) => kind.set(at)}
          />
          <If when={kind() === 1} else={<SpringPresets selected={preset} />}>
            <SegmentedLabels testID="motion-tween-duration" selected={tween} labels={["250 ms", "700 ms"]} onSelect={(at) => tween.set(at)} />
          </If>
        </Row>
        <Row>
          <Button variant="secondary" size="small" class="self-start" onPress={go}>{t("motion.springs.play", { to: atStart() ? 240 : 0 })}</Button>
          <StatusLine testId="spring-status" status={status} />
        </Row>
        <ApiLine label={t("motion.springs.api")} api="createAnimatedValue().spring / timing" />
      </View>
    </MotionSection>
  );
}
