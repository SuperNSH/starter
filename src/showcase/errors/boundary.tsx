import { ErrorBoundary, View, signal, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { Stage } from "../../ui/Layout";
import { Body, Muted } from "../../ui/Text";
import type { Log } from "./record";
import * as design from "../../ui/Design";

export type Fault = "none" | "missingField" | "divideByZero" | "outOfBounds";

const TIERS = [1200];

export function price(fault: Fault): string {
  if (fault === "missingField") throw new Error("the price widget read a missing field `price`");
  const seats = fault === "divideByZero" ? 0 : 1;
  const tier = fault === "outOfBounds" ? 3 : 0;
  if (seats === 0) throw new Error("attempt to divide by zero");
  if (tier >= TIERS.length) throw new Error(`index out of bounds: the len is ${TIERS.length} but the index is ${tier}`);
  const cents = TIERS[tier] / seats;
  return `Price: $${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

export function Boundary(props: { log: Log }): JSX.Element {
  const fault = signal<Fault>("none");
  const trigger = (key: Parameters<typeof t>[0], kind: Fault) => (
    <Button variant="danger" disabled={fault() !== "none"} onPress={() => fault.set(kind)}>
      {t(key)}
    </Button>
  );
  return (
    <View class="gap-3">
      <View class="flex-row flex-wrap gap-2">
        {trigger("errors.boundary.crash", "missingField")}
        {trigger("errors.boundary.divide", "divideByZero")}
        {trigger("errors.boundary.index", "outOfBounds")}
      </View>
      <ErrorBoundary
        fallback={(error, reset) => {
          const message = error instanceof Error ? error.message : String(error);
          props.log.record("panic", message, "Boundary");
          return (
            <Fallback
              why={message}
              reset={() => {
                fault.set("none");
                reset();
              }}
            />
          );
        }}
      >
        <Widget fault={fault} />
      </ErrorBoundary>
    </View>
  );
}

function Widget(props: { fault: () => Fault }): JSX.Element {
  return (
    <Stage testID="errors-widget" class="px-3 py-2">
      <Body>{price(props.fault())}</Body>
    </Stage>
  );
}

function Fallback(props: { why: string; reset: () => void }): JSX.Element {
  return (
    <Stage testID="errors-fallback" class="flex-row flex-wrap items-center gap-3 px-3 py-2" style={{ borderColor: token("destructive") }}>
      <View class="flex-1 gap-1" style={{ minWidth: design.layout.selectMinWidth }}>
        <Body style={{ color: token("destructive") }}>
          {t("errors.boundary.failed")}
        </Body>
        <Muted>{props.why}</Muted>
      </View>
      <Button variant="outline" size="small" name={t("errors.boundary.reset_widget")} onPress={props.reset}>
        {t("errors.boundary.reset")}
      </Button>
    </Stage>
  );
}
