import { Text, View, batch, computed, signal, token } from "nsh";
import type { GestureResponderEvent } from "nsh";
import { t } from "nsh/i18n";
import { withAlpha } from "../../ui/Tokens";
import { ApiLine, MotionSection, StatusLine, said } from "./parts";
import * as design from "../../ui/Design";

const HEIGHT = 150;

function scrubLine(at: number | null, held: boolean, grants: number): string {
  const count = grants === 1 ? t("motion.scrub.grant") : t("motion.scrub.grants", { n: grants });
  if (at === null) return t("motion.scrub.idle", { grants: count });
  const x = Math.round(at);
  return held
    ? t("motion.scrub.scrubbing", { grants: count, x })
    : t("motion.scrub.scrubbed", { grants: count, x });
}

export function Scrubber() {
  const at = signal<number | null>(null);
  const held = signal(false);
  const grants = signal(0);
  const status = computed(() => said(() => scrubLine(at(), held(), grants())));
  return (
    <MotionSection title={t("motion.scrub.title")} subtitle={t("motion.scrub.subtitle")}>
      <View class="flex-col gap-3">
        <View
          testID="scrub-pad"
          class="items-center justify-center overflow-hidden rounded-lg border border-border bg-muted"
          style={{ height: HEIGHT }}
          panActivation={{ activeOffsetX: 10, failOffsetY: 10 }}
          onResponderGrant={(e: GestureResponderEvent) => {
            batch(() => {
              at.set(e.locationX);
              held.set(true);
              grants.set(grants() + 1);
            });
          }}
          onResponderMove={(e: GestureResponderEvent) => {
            if (held()) at.set(e.locationX);
          }}
          onResponderRelease={() => held.set(false)}
          onResponderTerminate={() => held.set(false)}
        >
          <If when={at() !== null}>
            <View
              class="absolute bottom-0 left-0 top-0"
              style={{ width: at() ?? 0, backgroundColor: withAlpha(token("primary"), 0.2) }}
            />
          </If>
          <If when={at() !== null}>
            <View
              class="absolute bottom-0 top-0 bg-primary"
              style={{ left: (at() ?? 0) - 2, width: 4 }}
            />
          </If>
          <If when={at() !== null}>
            <View class="absolute bottom-0 top-0 items-center" style={{ left: (at() ?? 0) - 9, width: 18 }}>
              <View
                class="rounded-full bg-primary"
                style={{
                  width: held() ? 18 : 12,
                  height: held() ? 18 : 12,
                  borderWidth: design.border.strong,
                  borderColor: token("background"),
                }}
              />
            </View>
          </If>
          <If when={at() === null}>
            <Text class="text-muted-foreground" style={{ fontSize: design.demo.text.body }}>
              {t("motion.scrub.hint")}
            </Text>
          </If>
        </View>
        <StatusLine testId="scrub-status" status={status} />
        <ApiLine label={t("motion.scrub.api")} api="claim_touches(TouchClaim::on_pan(..))" />
      </View>
    </MotionSection>
  );
}
