import { AlertDialog, Dialog } from "nsh/base";
import type { OpenChangeReason } from "nsh/base";
import type { ModalPresentation, SheetDetent } from "nsh/types";
import { platform, split, View } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t } from "nsh/i18n";
import { dialogGround } from "./Glass";
import { nativeFor } from "./Mix";
import { backdrop } from "./Tokens";
import { classes, SAFE_AREA_CLASS } from "./Style";
import * as design from "./Design";
import { GlassPanel } from "./LiquidGlass";
import { usePace } from "./Motion";
import { SectionTitle } from "./Text";
import { createWindowHosts } from "./WindowHosts";

export interface DialogOfProps {
  open: Accessor<boolean>;
  onCancel: () => void;
  presentation?: ModalPresentation;
  detents?: SheetDetent[];
  grabber?: boolean;
  children?: JSX.Element;
}

export function dialogAnimation(slides: boolean = false): () => "slide" | "fade" | "none" {
  const pace = usePace();
  return () => (pace("fast") === 0 ? "none" : slides ? "slide" : "fade");
}

export function DialogOf(props: DialogOfProps): JSX.Element {
  const sheet = dialogAnimation(true);
  const fade = dialogAnimation();
  const underLights = () => platform.os === "macos" && props.presentation !== "formSheet";
  return (
    <Dialog open={props.open()} onCancel={props.onCancel} presentation={props.presentation} detents={props.detents} grabber={props.grabber} animation={props.presentation === "pageSheet" || props.presentation === "formSheet" ? sheet() : fade()} class="flex-1 bg-background text-foreground">
      <View class={classes("flex-1", SAFE_AREA_CLASS)} style={underLights() ? { paddingTop: design.layout.trafficLights } : undefined}>
        {props.children}
      </View>
    </Dialog>
  );
}

export function DialogSheet(props: DialogOfProps): JSX.Element {
  const [own, rest] = split(props, ["children"] as const);
  return (
    <If when={platform.os === "web"} else={<DialogOf {...rest} presentation="pageSheet">{own.children}</DialogOf>}>
      {() => {
        const animation = dialogAnimation();
        return (
          <Dialog
            open={rest.open()}
            onCancel={rest.onCancel}
            animation={animation()}
            class="flex-1 w-full h-full items-center justify-center p-6"
            style={{ pointerEvents: "box-none" }}
            backdropStyle={{ backgroundColor: backdrop() }}
          >
            <View
              testID="dialog-sheet-card"
              class="w-full overflow-hidden rounded-(--radius-overlay) border border-border shadow-overlay text-card-foreground"
              style={[dialogGround(), { maxWidth: design.layout.dialogWidth.large }]}
            >
              <GlassPanel surface="dialog" />
              {own.children}
            </View>
          </Dialog>
        );
      }}
    </If>
  );
}

export interface DialogCardProps {
  testID?: string;
  backdropTestID?: string;
  closeOnEscape?: boolean;
  open: Accessor<boolean>;
  title: string;
  onCancel: () => void;
  onOpenChange?: (event: { open: boolean; reason: OpenChangeReason }) => void;
  body: JSX.Element;
  actions: JSX.Element;
}

export function DialogCard(props: DialogCardProps): JSX.Element {
  const animation = dialogAnimation();
  return (
    <Dialog
      testID={props.testID}
      backdropTestID={props.backdropTestID}
      closeOnEscape={props.closeOnEscape}
      open={props.open()}
      onCancel={props.onCancel}
      onOpenChange={props.onOpenChange}
      animation={animation()}
      class="flex-1 w-full h-full items-center justify-center p-6"
      style={{ pointerEvents: "box-none" }}
      backdropStyle={{ backgroundColor: backdrop() }}
    >
      <View
        testID="dialog-card"
        class="w-full flex-col gap-4 rounded-(--radius-overlay) border border-border p-6 shadow-overlay"
        style={[dialogGround(), { maxWidth: design.layout.dialogWidth.medium }]}
      >
        <GlassPanel surface="dialog" />
        <SectionTitle>{props.title}</SectionTitle>
        {props.body}
        {props.actions}
      </View>
    </Dialog>
  );
}

export const DISMISSIBLE = { closeOnEscape: true, closeOnBackdropPress: true } as const;

export interface Confirmation {
  title: string;
  description: string;
  confirm: string;
  onAnswer: (confirmed: boolean) => void;
}

export const confirmHosts = createWindowHosts<(question: Confirmation) => void>();

export function confirmDestructive(title: string, description: string, confirm: string, onAnswer: (confirmed: boolean) => void): void {
  const ask = nativeFor("alert") ? undefined : confirmHosts.current();
  if (ask) {
    ask({ title, description, confirm, onAnswer });
    return;
  }
  AlertDialog.show({
    ...DISMISSIBLE,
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
