import { effect, signal, View } from "nsh";
import { AlertDialog, Dialog } from "nsh/base";
import type { AlertDialogInput } from "nsh/base";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import type { SheetAction } from "./ActionSheet";
import { Button } from "./Button";
import { confirmHosts, dialogAnimation, DISMISSIBLE } from "./Dialog";
import type { Confirmation } from "./Dialog";
import { TextField } from "./Field";
import { dialogGround } from "./Glass";
import { nativeFor } from "./Mix";
import { backdrop } from "./Tokens";
import { GlassPanel } from "./LiquidGlass";
import { Muted, SectionTitle } from "./Text";
import * as design from "./Design";

export interface AlertOfProps {
  open: Signal<boolean>;
  title: string;
  message?: string;
  actions: SheetAction[];
  cancel?: SheetAction;
  input?: AlertDialogInput;
  closeOnEscape?: boolean;
  closeOnBackdropPress?: boolean;
  onAnswer: (id: string | null, dismissed: boolean, value: string | null) => void;
  onError?: (error: unknown) => void;
  native?: boolean;
  testID?: string;
}

function askSystem(props: AlertOfProps): void {
  const actions: { id: string; label: string; role: "default" | "cancel" | "destructive" }[] = props.actions.map((action) => ({
    id: action.id,
    label: action.label,
    role: action.destructive ? "destructive" : "default",
  }));
  actions.push({ id: props.cancel?.id ?? "cancel", label: props.cancel?.label ?? t("ui.dialog.cancel"), role: "cancel" });
  const own = props.cancel !== undefined;
  AlertDialog.show({
    closeOnEscape: props.closeOnEscape ?? DISMISSIBLE.closeOnEscape,
    closeOnBackdropPress: props.closeOnBackdropPress ?? DISMISSIBLE.closeOnBackdropPress,
    title: props.title,
    description: props.message,
    input: props.input,
    actions,
  }).then(
    (result) => props.onAnswer(result.action && (own || result.action !== "cancel") ? result.action : null, !result.action, result.value ?? null),
    (error) => (props.onError ? props.onError(error) : props.onAnswer(null, true, null)),
  );
}

export function AlertOf(props: AlertOfProps): JSX.Element {
  const system = () => props.native ?? nativeFor("alert");
  const animation = dialogAnimation();
  const text = signal("");
  const empty = () => (props.input?.required ?? false) && text() === "";
  const answer = (id: string | null, dismissed = false) => {
    props.open.set(false);
    props.onAnswer(id, dismissed, props.input ? text() : null);
  };
  const submit = () => {
    const last = props.actions.filter((action) => !action.destructive).at(-1);
    if (last && !empty()) answer(last.id);
  };
  effect(() => {
    if (!props.open()) return;
    if (system()) {
      props.open.set(false);
      askSystem(props);
    } else if (props.input) text.set(props.input.defaultValue ?? "");
  });
  return (
    <Dialog
      testID={props.testID}
      open={props.open() && !system()}
      closeOnEscape={props.closeOnEscape ?? DISMISSIBLE.closeOnEscape}
      closeOnBackdropPress={props.closeOnBackdropPress ?? DISMISSIBLE.closeOnBackdropPress}
      onOpenChange={(e) => {
        if (!e.open) answer(null, true);
      }}
      animation={animation()}
      class="flex-1 w-full h-full items-center justify-center p-6"
      style={{ pointerEvents: "box-none" }}
      backdropStyle={{ backgroundColor: backdrop() }}
    >
      <View class="w-full flex-col gap-4 rounded-(--radius-overlay) border border-border p-4 shadow-overlay" style={[dialogGround(), { maxWidth: design.layout.dialogWidth.small }]}>
        <GlassPanel surface="dialog" />
        <View class="flex-col items-center gap-2">
          <SectionTitle class="text-center">{props.title}</SectionTitle>
          <If when={props.message !== undefined}>
            <Muted class="text-center">{props.message ?? ""}</Muted>
          </If>
        </View>
        <If when={props.input !== undefined}>
          <TextField
            testID={props.testID ? `${props.testID}-input` : undefined}
            value={text()}
            onChange={(next: string) => text.set(next)}
            placeholder={props.input?.placeholder ?? undefined}
            selectTextOnFocus={props.input?.selectTextOnFocus}
            autoFocus
            onSubmit={submit}
          />
        </If>
        <View class="flex-col gap-2">
          <Each of={props.actions} key={(action) => action.id}>
            {(action, at) => (
              <Button
                testID={props.testID ? `${props.testID}-${action().id}` : undefined}
                variant={action().destructive ? "danger" : at() === 0 ? "primary" : "secondary"}
                size="medium"
                class="w-full"
                disabled={empty()}
                onPress={() => answer(action().id)}
              >
                {action().label}
              </Button>
            )}
          </Each>
          <Button testID={props.testID ? `${props.testID}-cancel` : undefined} variant="outline" size="medium" class="w-full" onPress={() => answer(props.cancel?.id ?? null)}>
            {props.cancel?.label ?? t("ui.dialog.cancel")}
          </Button>
        </View>
      </View>
    </Dialog>
  );
}

export function ConfirmHost(): JSX.Element {
  const open = signal(false);
  const question = signal<Confirmation | null>(null);
  confirmHosts.join((next) => {
    question.set(next);
    open.set(true);
  });
  return (
    <AlertOf
      testID="confirm"
      open={open}
      title={question()?.title ?? ""}
      message={question()?.description}
      actions={[{ id: "confirm", label: question()?.confirm ?? "", destructive: true }]}
      onAnswer={(id) => question()?.onAnswer(id === "confirm")}
    />
  );
}
