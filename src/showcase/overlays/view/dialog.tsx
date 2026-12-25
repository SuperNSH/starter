import { View, signal } from "nsh";
import type { ViewRef } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { ActionSheetOf } from "../../../ui/ActionSheet";
import { AlertOf } from "../../../ui/Alert";
import { Button } from "../../../ui/Button";
import { SwitchRow } from "../../../ui/Controls";
import { DialogCard } from "../../../ui/Dialog";
import { TextField } from "../../../ui/Field";
import { Muted } from "../../../ui/Text";
import { sayOf, sayWith, type Said } from "../said";
import { Readout, Row, SaidLine, StatusLine } from "./common";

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
        <Muted class="font-mono">{name()}</Muted>
      </View>
      <SwitchRow
        label={t("overlays.dialog.escape_closes")}
        name={t("overlays.dialog.escape_closes", { locale: "en" })}
        checked={escapeCloses}
        onChange={(next) => escapeCloses.set(next)}
      />
      <Row>
        <SaidLine note={status} />
        <SaidLine note={focusNote} />
      </Row>
      <DialogCard
        open={open}
        title={t("overlays.dialog.heading")}
        backdropTestID="dismiss-scrim"
        onCancel={() => {
          if (escapeCloses()) dismissWith(sayOf("overlays.dialog.closed_escape"));
          else status.set(sayOf("overlays.dialog.escape_ignored"));
        }}
        onOpenChange={(e) => {
          if (!e.open && e.reason === "backdropPress") dismissWith(sayOf("overlays.dialog.closed_scrim"));
        }}
        body={
          <TextField
            testID="rename-field"
            value={draft()}
            onChange={(text) => draft.set(text)}
            placeholder={t("overlays.dialog.placeholder")}
          />
        }
        actions={
          <View class="flex-row justify-end gap-2">
            <Button variant="ghost" onPress={() => dismissWith(sayOf("overlays.dialog.closed_cancel"))}>
              {t("overlays.cancel")}
            </Button>
            <Button variant="primary" onPress={save}>
              {t("overlays.save")}
            </Button>
          </View>
        }
      />
    </View>
  );
}

export function AlertSection(): JSX.Element {
  const draftExists = signal(true);
  const lastAnswer = signal<Said>(sayOf("overlays.alert.none"));
  const asking = signal(false);
  const choosing = signal(false);
  const answer = (id: string | null, dismissed: boolean) => {
    if (id === "delete") {
      draftExists.set(false);
      lastAnswer.set(sayOf("overlays.alert.deleted"));
    } else if (id === "duplicate") {
      lastAnswer.set(sayOf("overlays.alert.duplicated"));
    } else {
      lastAnswer.set(sayOf(dismissed ? "overlays.alert.dismissed" : "overlays.alert.kept"));
    }
  };
  const startOver = () => {
    draftExists.set(true);
    lastAnswer.set(sayOf("overlays.alert.none"));
  };
  const failed = (error: unknown) => lastAnswer.set(sayWith("overlays.alert.failed", String(error)));
  const remove = () => ({ id: "delete", label: t("overlays.alert.delete"), destructive: true });
  return (
    <View class="flex-col gap-3">
      <Row>
        <Button variant="danger" disabled={!draftExists()} onPress={() => asking.set(true)}>
          {t("overlays.alert.open")}
        </Button>
        <Button variant="outline" disabled={!draftExists()} onPress={() => choosing.set(true)}>
          {t("overlays.alert.options")}
        </Button>
        <If when={!draftExists()}>
          <Button variant="outline" onPress={startOver}>
            {t("overlays.alert.new_draft")}
          </Button>
        </If>
        <Readout>
          <SaidLine note={lastAnswer} />
          <StatusLine>{draftExists() ? t("overlays.alert.draft_kept") : t("overlays.alert.draft_deleted")}</StatusLine>
        </Readout>
      </Row>
      <AlertOf
        open={asking}
        title={t("overlays.alert.question")}
        message={t("overlays.alert.detail")}
        actions={[remove()]}
        onAnswer={answer}
        onError={failed}
      />
      <ActionSheetOf
        open={choosing}
        title={t("overlays.alert.question")}
        message={t("overlays.alert.detail")}
        actions={[{ id: "duplicate", label: t("overlays.alert.duplicate") }, remove()]}
        onAnswer={answer}
        onError={failed}
      />
    </View>
  );
}
