import { Image, token, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Body, Caption, Label, RowLabel } from "../../../ui/Text";
import { CHECK, svgUri } from "../../../ui/Icons";
import * as design from "../../../ui/Design";

const STEPS = [
  { title: "gallery.stepper.order", note: "gallery.stepper.order_note" },
  { title: "gallery.stepper.shipping", note: "gallery.stepper.shipping_note" },
  { title: "gallery.stepper.preview", note: "gallery.stepper.preview_note" },
  { title: "gallery.stepper.finish", note: "gallery.stepper.finish_note" },
] as const;

export type Stage = "done" | "current" | "upcoming";

export function stage(at: number, current: number): Stage {
  if (at < current) return "done";
  if (at === current) return "current";
  return "upcoming";
}

function stepAt(at: number): (typeof STEPS)[number] {
  const clamped = Math.min(STEPS.length - 1, Math.max(0, at));
  return STEPS[clamped] ?? STEPS[0];
}

function Dot(props: { at: number; step: () => number }): JSX.Element {
  const current = () => stage(props.at, props.step());
  return (
    <View
      class="size-8 shrink-0 items-center justify-center rounded-full border-2"
      style={{
        borderColor: current() === "upcoming" ? token("border") : token("primary"),
        backgroundColor: current() === "done" ? token("primary") : token("background"),
      }}
    >
      {current() === "done" ? (
        <Image testID="stepper-done" src={svgUri(CHECK)} style={{ width: design.icon.small, height: design.icon.small, tintColor: token("primary-foreground") }} />
      ) : (
        <Label style={{ color: token("muted-foreground") }}>{String(props.at + 1)}</Label>
      )}
    </View>
  );
}

function Line(props: { done: boolean; vertical: boolean }): JSX.Element {
  const color = () => (props.done ? token("primary") : token("border"));
  return props.vertical ? (
    <View class="w-8 items-center" style={{ marginVertical: -8 }}>
      <View class="h-8" style={{ width: design.border.strong, backgroundColor: color() }} />
    </View>
  ) : (
    <View class="min-w-3 flex-1" style={{ height: design.border.strong, backgroundColor: color() }} />
  );
}

export function stepper(step: Signal<number>, vertical: boolean): JSX.Element {
  const last = STEPS.length - 1;
  const current = () => step();
  return (
    <View class="gap-3">
      {vertical ? (
        <View class="flex-col">
          {STEPS.map((item, at) => (
            <>
              {at > 0 ? <Line done={at - 1 < current()} vertical /> : null}
              <View class="flex-row items-center gap-3" accessible accessibilityLabel={t(item.title)} accessibilityState={{ current: stage(at, current()) === "current" ? "step" : false }}>
                <Dot at={at} step={current} />
                <View>
                  <RowLabel>{t(item.title)}</RowLabel>
                  <Caption>{t(item.note)}</Caption>
                </View>
              </View>
            </>
          ))}
        </View>
      ) : (
        <View class="gap-2">
          <View class="flex-row items-center gap-2">
            {STEPS.map((_, at) => (
              <>
                {at > 0 ? <Line done={at - 1 < current()} vertical={false} /> : null}
                <Dot at={at} step={current} />
              </>
            ))}
          </View>
          <Body>{t("gallery.stepper.step", { at: current() + 1, total: STEPS.length, title: t(stepAt(current()).title) })}</Body>
        </View>
      )}
      <View class="flex-row gap-2">
        <Button variant="outline" size="small" disabled={current() === 0} name="Back a step" onPress={() => step.update((s) => Math.max(0, s - 1))}>
          {t("gallery.stepper.back")}
        </Button>
        <Button variant="primary" size="small" disabled={current() === last} name="Next" onPress={() => step.update((s) => Math.min(last, s + 1))}>
          {t("gallery.stepper.next")}
        </Button>
      </View>
    </View>
  );
}
