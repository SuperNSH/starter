import { Text, View, signal } from "nsh";
import type { Signal } from "nsh";
import { t } from "nsh/i18n";
import { focusRing } from "../../ui/Button";
import { ApiLine, MotionSection } from "./parts";
import * as design from "../../ui/Design";

function SharedCardFace(props: { large: boolean; open: Signal<boolean> }) {
  return (
    <View
      sharedElement="motion-shared-card"
      sharedTransition={{ type: "spring" }}
      onPress={() => props.open.set(!props.open())}
      activeStyle={{ opacity: design.demo.cardPress.active }}
      hoverStyle={{ opacity: design.demo.cardPress.hover }}
      focusVisibleStyle={focusRing()}
      role="button"
      class="items-center justify-center rounded-(--radius) bg-primary"
      style={props.large ? { height: 160 } : { width: 160, height: 64 }}
    >
      <Text class="font-semibold text-primary-foreground" style={{ fontSize: design.demo.text.body }}>
        {t(props.large ? "motion.shared.close" : "motion.shared.open")}
      </Text>
    </View>
  );
}

export function SharedCard() {
  const open = signal(false);
  return (
    <MotionSection title={t("motion.shared.title")} subtitle={t("motion.shared.subtitle")}>
      <View class="flex-col gap-3">
        <If when={!open()}>
          <SharedCardFace large={false} open={open} />
        </If>
        <If when={open()}>
          <SharedCardFace large={true} open={open} />
        </If>
        <ApiLine label={t("motion.shared.api")} api="shared_element / shared_transition" />
      </View>
    </MotionSection>
  );
}
