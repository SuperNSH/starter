import { effect, View } from "nsh";
import { AlertDialog, Dialog } from "nsh/base";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "./Button";
import { dialogAnimation, DISMISSIBLE } from "./Dialog";
import { dialogGround } from "./Glass";
import { nativeFor } from "./Mix";
import { backdrop } from "./Tokens";
import { GlassPanel } from "./LiquidGlass";
import { Muted, SectionTitle } from "./Text";
import * as design from "./Design";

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
  onAnswer: (id: string | null, dismissed: boolean) => void;
  onError?: (error: unknown) => void;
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
  AlertDialog.show({ ...DISMISSIBLE, title: props.title, description: props.message, actions, presentation: "actionSheet" }).then(
    (result) => props.onAnswer(result.action && result.action !== "cancel" ? result.action : null, !result.action),
    (error) => (props.onError ? props.onError(error) : props.onAnswer(null, true)),
  );
}

export function ActionSheetOf(props: ActionSheetOfProps): JSX.Element {
  const system = () => props.native ?? nativeFor("actionSheet");
  const animation = dialogAnimation();
  const answer = (id: string | null, dismissed = false) => {
    props.open.set(false);
    props.onAnswer(id, dismissed);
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
      onCancel={() => answer(null, true)}
      animation={animation()}
      class="flex-1 w-full h-full items-center justify-center p-6"
      style={{ pointerEvents: "box-none" }}
      backdropStyle={{ backgroundColor: backdrop() }}
    >
      <View class="w-full flex-col gap-2 rounded-(--radius-overlay) border border-border p-4 shadow-overlay" style={[dialogGround(), { maxWidth: design.layout.dialogWidth.small }]}>
        <GlassPanel surface="dialog" />
        <View class="flex-col items-center gap-1 px-2 pb-2">
          <SectionTitle class="text-center">{props.title}</SectionTitle>
          <If when={props.message !== undefined}>
            <Muted class="text-center">{props.message ?? ""}</Muted>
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
