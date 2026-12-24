import { effect, Text, View } from "nsh";
import { AlertDialog, Dialog } from "nsh/base";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import type { SheetAction } from "./ActionSheet";
import { Button } from "./Button";
import { DISMISSIBLE } from "./Dialog";
import { dialogGround } from "./Glass";
import { nativeFor } from "./Mix";
import { backdrop } from "./Tokens";
import { GlassPanel } from "./LiquidGlass";

export interface AlertOfProps {
  open: Signal<boolean>;
  title: string;
  message?: string;
  actions: SheetAction[];
  onAnswer: (id: string | null) => void;
  native?: boolean;
  testID?: string;
}

function askSystem(props: AlertOfProps): void {
  const actions: { id: string; label: string; role: "default" | "cancel" | "destructive" }[] = props.actions.map((action) => ({
    id: action.id,
    label: action.label,
    role: action.destructive ? "destructive" : "default",
  }));
  actions.push({ id: "cancel", label: t("ui.dialog.cancel"), role: "cancel" });
  AlertDialog.show({ ...DISMISSIBLE, title: props.title, description: props.message, actions }).then(
    (result) => props.onAnswer(result.action && result.action !== "cancel" ? result.action : null),
    () => props.onAnswer(null),
  );
}

export function AlertOf(props: AlertOfProps): JSX.Element {
  const system = () => props.native ?? nativeFor("alert");
  const answer = (id: string | null) => {
    props.open.set(false);
    props.onAnswer(id);
  };
  effect(() => {
    if (props.open() && system()) {
      props.open.set(false);
      askSystem(props);
    }
  });
  return (
    <Dialog
      testID={props.testID}
      open={props.open() && !system()}
      onCancel={() => answer(null)}
      class="flex-1 w-full h-full items-center justify-center p-6"
      style={{ pointerEvents: "box-none" }}
      backdropStyle={{ backgroundColor: backdrop() }}
    >
      <View class="w-full max-w-[300px] flex-col gap-4 rounded-(--radius-overlay) border border-border p-4 shadow-lg" style={dialogGround()}>
        <GlassPanel surface="dialog" />
        <View class="flex-col items-center gap-2">
          <Text class="text-base font-semibold text-card-foreground text-center">{props.title}</Text>
          <If when={props.message !== undefined}>
            <Text class="text-sm text-muted-foreground text-center">{props.message ?? ""}</Text>
          </If>
        </View>
        <View class="flex-col gap-2">
          <Each of={props.actions} key={(action) => action.id}>
            {(action, at) => (
              <Button
                testID={props.testID ? `${props.testID}-${action().id}` : undefined}
                variant={action().destructive ? "danger" : at() === 0 ? "primary" : "secondary"}
                size="medium"
                class="w-full"
                onPress={() => answer(action().id)}
              >
                {action().label}
              </Button>
            )}
          </Each>
          <Button testID={props.testID ? `${props.testID}-cancel` : undefined} variant="outline" size="medium" class="w-full" onPress={() => answer(null)}>
            {t("ui.dialog.cancel")}
          </Button>
        </View>
      </View>
    </Dialog>
  );
}
