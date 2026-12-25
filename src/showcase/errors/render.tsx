import { ErrorBoundary, View, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Layout";
import { Muted, SectionTitle } from "../../ui/Text";
import type { Log } from "./record";
import * as design from "../../ui/Design";

export function RenderTrigger(props: { broken: () => boolean; onBreak: () => void }): JSX.Element {
  return (
    <View class="gap-3">
      <Muted>
        {(() => {
          if (props.broken()) throw new Error("the page's layout read a section that does not exist");
          return t("errors.render.ok");
        })()}
      </Muted>
      <View class="flex-row">
        <Button variant="danger" onPress={props.onBreak}>
          {t("errors.render.break")}
        </Button>
      </View>
    </View>
  );
}

export function Guarded(props: { log: Log; broken: { set(value: boolean): void }; children: JSX.Element }): JSX.Element {
  return (
    <ErrorBoundary
      fallback={(error, reset) => {
        const message = error instanceof Error ? error.message : String(error);
        props.log.record("render", message, "Render error page");
        return (
          <RenderErrorPage
            why={message}
            reload={() => {
              props.broken.set(false);
              reset();
            }}
          />
        );
      }}
    >
      {props.children}
    </ErrorBoundary>
  );
}

function RenderErrorPage(props: { why: string; reload: () => void }): JSX.Element {
  return (
    <View class="flex-1 items-center justify-center p-8">
      <Card testID="errors-render-page" role="alert" class="items-center" style={{ maxWidth: design.layout.dialogWidth.medium }}>
        <SectionTitle style={{ color: token("destructive") }}>{t("errors.render.failed")}</SectionTitle>
        <Muted>{props.why}</Muted>
        <Button variant="primary" onPress={props.reload}>
          {t("errors.render.reload")}
        </Button>
      </Card>
    </View>
  );
}
