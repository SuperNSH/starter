import { View, signal } from "nsh";
import type { Signal } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { Stage } from "../../ui/Layout";
import { ApiLine, MotionSection } from "./parts";

function SharedCardFace(props: { large: boolean; open: Signal<boolean> }) {
  return (
    <Stage
      sharedElement="motion-shared-card"
      sharedTransition={{ type: "spring" }}
      class="items-center justify-center"
      style={props.large ? { height: 160 } : { width: 160, height: 64 }}
    >
      <Button variant="secondary" size="small" onPress={() => props.open.set(!props.open())}>
        {t(props.large ? "motion.shared.close" : "motion.shared.open")}
      </Button>
    </Stage>
  );
}

export function SharedCard() {
  const open = signal(false);
  return (
    <MotionSection title={t("motion.shared.title")}>
      <View class="flex-col gap-3">
        <If when={!open()}>
          <SharedCardFace large={false} open={open} />
        </If>
        <If when={open()}>
          <SharedCardFace large={true} open={open} />
        </If>
        <ApiLine label={t("motion.shared.api")} api="sharedElement + sharedTransition" />
      </View>
    </MotionSection>
  );
}
