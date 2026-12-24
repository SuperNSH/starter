import { effect, Text, View } from "nsh";
import { AlertDialog, Dialog } from "nsh/base";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "./Button";
import { dialogGround } from "./Glass";
import { nativeFor } from "./Mix";
import { backdrop } from "./Tokens";
import { GlassPanel } from "./LiquidGlass";

export interface SheetAction {
  id: string;
  label: string;
  destructive?: boolean;
}

export interface ActionSheetOfProps {
  open: Signal<boolean>;
  title: string;
  message?: string;
  actions: SheetAction[];
  onAnswer: (id: string | null) => void;
  native?: boolean;
  testID?: string;
}

function askSystem(props: ActionSheetOfProps): void {
  const actions: { id: string; label: string; role: "default" | "cancel" | "destructive" }[] = props.actions.map((action) => ({
    id: action.id,
    label: action.label,
    role: action.destructive ? "destructive" : "default",
  }));
  actions.push({ id: "cancel", label: t("ui.dialog.cancel"), role: "cancel" });
  AlertDialog.show({ title: props.title, description: props.message, actions, presentation: "actionSheet" }).then(
    (result) => props.onAnswer(result.action && result.action !== "cancel" ? result.action : null),
    () => props.onAnswer(null),
  );
}

export function ActionSheetOf(props: ActionSheetOfProps): JSX.Element {
  const system = () => props.native ?? nativeFor("actionSheet");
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
      <View class="w-full max-w-[320px] flex-col gap-2 rounded-(--radius-overlay) border border-border p-4 shadow-lg" style={dialogGround()}>
        <GlassPanel surface="dialog" />
        <View class="flex-col items-center gap-1 px-2 pb-2">
          <Text class="text-base font-semibold text-card-foreground text-center">{props.title}</Text>
          <If when={props.message !== undefined}>
            <Text class="text-sm text-muted-foreground text-center">{props.message ?? ""}</Text>
          </If>
        </View>
        <Each of={props.actions} key={(action) => action.id}>
          {(action) => (
            <Button
              testID={props.testID ? `${props.testID}-${action().id}` : undefined}
              variant={action().destructive ? "danger" : "secondary"}
              size="medium"
              class="w-full"
              onPress={() => answer(action().id)}
            >
              {action().label}
            </Button>
          )}
        </Each>
        <Button testID={props.testID ? `${props.testID}-cancel` : undefined} variant="ghost" size="medium" class="w-full" onPress={() => answer(null)}>
          {t("ui.dialog.cancel")}
        </Button>
      </View>
    </Dialog>
  );
}
