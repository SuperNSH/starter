import { AlertDialog, Dialog } from "nsh/base";
import type { ModalPresentation } from "nsh/types";
import { split, Text, token, View } from "nsh";
import type { Accessor, JSX, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { dialogGround, useLook } from "./Glass";
import { backdrop } from "./Tokens";
import { SAFE_AREA_CLASS } from "./Style";

export interface DialogOfProps {
  open: Accessor<boolean>;
  onCancel: () => void;
  presentation?: ModalPresentation;
  children?: JSX.Element;
}

export function DialogOf(props: DialogOfProps): JSX.Element {
  return (
    <Dialog open={props.open()} onCancel={props.onCancel} presentation={props.presentation} class="flex-1 bg-background text-foreground">
      <View class={["flex-1", SAFE_AREA_CLASS].join(" ")}>{props.children}</View>
    </Dialog>
  );
}

export function DialogSheet(props: DialogOfProps): JSX.Element {
  const [own, rest] = split(props, ["children"] as const);
  return <DialogOf {...rest} presentation="pageSheet">{own.children}</DialogOf>;
}

export interface DialogCardProps {
  testID?: string;
  backdropTestID?: string;
  closeOnEscape?: boolean;
  open: Accessor<boolean>;
  title: string;
  onCancel: () => void;
  body: JSX.Element;
  actions: JSX.Element;
}

export function cardGround(glass: boolean): ViewStyle {
  return glass ? dialogGround() : { backgroundColor: token("card") };
}

export function DialogCard(props: DialogCardProps): JSX.Element {
  const look = useLook();
  return (
    <Dialog
      testID={props.testID}
      backdropTestID={props.backdropTestID}
      closeOnEscape={props.closeOnEscape}
      open={props.open()}
      onCancel={props.onCancel}
      class="flex-1 w-full h-full items-center justify-center p-6"
      style={{ pointerEvents: "box-none" }}
      backdropStyle={{ backgroundColor: backdrop() }}
    >
      <View
        testID="dialog-card"
        class="w-full max-w-[440px] flex-col gap-4 rounded-xl border border-border p-6 shadow-lg"
        style={cardGround(look() === "glass")}
      >
        <Text class="text-lg font-semibold text-card-foreground">{props.title}</Text>
        {props.body}
        {props.actions}
      </View>
    </Dialog>
  );
}

export function confirmDestructive(title: string, description: string, confirm: string, onAnswer: (confirmed: boolean) => void): void {
  AlertDialog.show({
    title,
    description,
    actions: [
      { id: "cancel", label: t("ui.dialog.cancel"), role: "cancel" },
      { id: "confirm", label: confirm, role: "destructive" },
    ],
  }).then(
    (result) => onAnswer(result.action === "confirm"),
    () => onAnswer(false),
  );
}
