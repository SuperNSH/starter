import { Text, View, signal } from "nsh";
import type { ViewRef } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { AlertDialog, Dialog } from "nsh/base";
import { DISMISSIBLE } from "../../../ui/Dialog";
import type { AlertDialogAction } from "nsh/base";
import { Button } from "../../../ui/Button";
import { SwitchRow } from "../../../ui/Controls";
import { TextField } from "../../../ui/Field";
import { dialogGround } from "../../../ui/Glass";
import { monoFamily } from "../../../ui/Text";
import { backdrop } from "../../../ui/Tokens";
import { sayOf, sayWith, type Said } from "../said";
import { Caption, SaidLine, StatusLine } from "./common";
import { GlassPanel } from "../../../ui/LiquidGlass";

export function DialogSection(): JSX.Element {
  const open = signal(false);
  const escapeCloses = signal(true);
  const name = signal("release-notes.md");
  const draft = signal("");
  const status = signal<Said>(sayOf("overlays.status.closed"));
  const focusNote = signal<Said>(sayOf("overlays.dialog.focus_page"));
  let trigger: ViewRef | undefined;
  const close = () => {
    open.set(false);
    trigger?.focus();
  };
  const dismissWith = (said: Said) => {
    status.set(said);
    close();
  };
  const save = () => {
    name.set(draft());
    status.set(sayWith("overlays.dialog.renamed", draft()));
    close();
  };
  return (
    <View class="flex-col gap-3">
      <View class="flex-row flex-wrap items-center gap-3">
        <Button
          variant="outline"
          ref={(node) => {
            trigger = node;
          }}
          onFocusIn={() => focusNote.set(sayOf("overlays.dialog.focus_trigger"))}
          onFocusOut={() => focusNote.set(sayOf("overlays.dialog.focus_elsewhere"))}
          onPress={() => {
            status.set(sayOf("overlays.status.opened"));
            draft.set(name());
            open.set(true);
          }}
        >
          {t("overlays.dialog.open")}
        </Button>
        <Text class="text-sm text-muted-foreground" style={{ fontFamily: monoFamily() }}>
          {name()}
        </Text>
      </View>
      <SwitchRow
        label={t("overlays.dialog.escape_closes")}
        name={t("overlays.dialog.escape_closes", { locale: "en" })}
        checked={escapeCloses}
        onChange={(next) => escapeCloses.set(next)}
      />
      <Caption note="overlays.dialog.note" />
      <SaidLine note={status} />
      <SaidLine note={focusNote} />
      <Dialog
        open={open()}
        animation="fade"
        backdropTestID="dismiss-scrim"
        backdropStyle={{ backgroundColor: backdrop() }}
        class="flex-1 items-center justify-center p-4"
        style={{ pointerEvents: "box-none" }}
        onCancel={() => {
          if (escapeCloses()) dismissWith(sayOf("overlays.dialog.closed_escape"));
          else status.set(sayOf("overlays.dialog.escape_ignored"));
        }}
        onOpenChange={(e) => {
          if (!e.open && e.reason === "backdropPress") dismissWith(sayOf("overlays.dialog.closed_scrim"));
        }}
      >
        <View
          class="w-full max-w-[440px] flex-col gap-4 rounded-xl border border-border p-6 shadow-lg text-card-foreground"
          style={dialogGround()}
        >
          <GlassPanel surface="dialog" />
          <Text class="text-lg font-semibold text-card-foreground">{t("overlays.dialog.heading")}</Text>
          <TextField
            testID="rename-field"
            value={draft()}
            onChange={(text) => draft.set(text)}
            placeholder={t("overlays.dialog.placeholder")}
          />
          <View class="flex-row justify-end gap-2">
            <Button variant="ghost" onPress={() => dismissWith(sayOf("overlays.dialog.closed_cancel"))}>
              {t("overlays.cancel")}
            </Button>
            <Button variant="primary" onPress={save}>
              {t("overlays.save")}
            </Button>
          </View>
        </View>
      </Dialog>
    </View>
  );
}

export function AlertSection(): JSX.Element {
  const draftExists = signal(true);
  const lastAnswer = signal<Said>(sayOf("overlays.alert.none"));
  const ask = (isSheet: boolean) => {
    const cancel: AlertDialogAction = { id: "cancel", label: t("overlays.cancel"), role: "cancel" };
    const remove: AlertDialogAction = { id: "delete", label: t("overlays.alert.delete"), role: "destructive" };
    const duplicate: AlertDialogAction = { id: "duplicate", label: t("overlays.alert.duplicate") };
    AlertDialog.show({
      ...DISMISSIBLE,
      title: t("overlays.alert.question"),
      description: t("overlays.alert.detail"),
      presentation: isSheet ? "actionSheet" : "alert",
      actions: isSheet ? [cancel, duplicate, remove] : [cancel, remove],
    }).then(
      (result) => {
        if (result.action === "delete") {
          draftExists.set(false);
          lastAnswer.set(sayOf("overlays.alert.deleted"));
        } else if (result.action === "duplicate") {
          lastAnswer.set(sayOf("overlays.alert.duplicated"));
        } else if (result.action) {
          lastAnswer.set(sayOf("overlays.alert.kept"));
        } else {
          lastAnswer.set(sayOf("overlays.alert.dismissed"));
        }
      },
      (err) => lastAnswer.set(sayWith("overlays.alert.failed", String(err))),
    );
  };
  return (
    <View class="flex-col gap-3">
      <View class="flex-row flex-wrap gap-2">
        <Button variant="danger" disabled={!draftExists()} onPress={() => ask(false)}>
          {t("overlays.alert.open")}
        </Button>
        <Button variant="outline" onPress={() => ask(true)}>
          {t("overlays.alert.share")}
        </Button>
      </View>
      <Caption note="overlays.alert.note" />
      <SaidLine note={lastAnswer} />
      <StatusLine>{draftExists() ? t("overlays.alert.draft_kept") : t("overlays.alert.draft_deleted")}</StatusLine>
    </View>
  );
}
