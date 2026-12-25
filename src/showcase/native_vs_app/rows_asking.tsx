import { platform, signal, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { ActionSheetOf } from "../../ui/ActionSheet";
import type { SheetAction } from "../../ui/ActionSheet";
import { AlertOf } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { SwitchRow } from "../../ui/Controls";
import { DialogCard, DialogSheet } from "../../ui/Dialog";
import { SheetOf } from "../../ui/Sheet";
import { Body, SectionTitle } from "../../ui/Text";
import { Compare } from "./compare";

function labelOf(actions: SheetAction[], id: string | null): string {
  return actions.find((action) => action.id === id)?.label ?? t("native_vs_app.cancel");
}

export function AlertCompare(): JSX.Element {
  const answer = signal(t("native_vs_app.none"));
  const drawn = signal(false);
  const system = signal(false);
  const choices: SheetAction[] = [
    { id: "save", label: t("native_vs_app.save") },
    { id: "discard", label: t("native_vs_app.discard"), destructive: true },
  ];
  const settle = (id: string | null) => answer.set(labelOf(choices, id));
  const app = (
    <View class="flex-row">
      <Button testID="alert-app" variant="outline" onPress={() => drawn.set(true)}>
        {t("native_vs_app.alert.button")}
      </Button>
      <AlertOf native={false} open={drawn} testID="alert" title={t("native_vs_app.dialog.title")} message={t("native_vs_app.dialog.body")} actions={choices} onAnswer={settle} />
    </View>
  );
  const native = () => (
    <View class="flex-row">
      <Button testID="alert-system" variant="outline" onPress={() => system.set(true)}>
        {t("native_vs_app.alert.button")}
      </Button>
      <AlertOf native open={system} title={t("native_vs_app.dialog.title")} message={t("native_vs_app.dialog.body")} actions={choices} onAnswer={settle} />
    </View>
  );
  return (
    <Compare
      starter="alert"
      id="alert"
      title={t("native_vs_app.alert.title")}
      systemHere
      app={app}
      native={native}
      readout={() => t("native_vs_app.readout.answer", { value: answer() })}
    />
  );
}

export function DialogCompare(): JSX.Element {
  const answer = signal(t("native_vs_app.none"));
  const open = signal(false);
  const settle = (label: string) => {
    answer.set(label);
    open.set(false);
  };
  const cancel = () => settle(t("native_vs_app.cancel"));
  const app = (
    <View class="flex-row">
      <Button testID="dialog-app" variant="outline" onPress={() => open.set(true)}>
        {t("native_vs_app.dialog.button")}
      </Button>
      <DialogCard
        open={open}
        title={t("native_vs_app.dialog.title")}
        onCancel={cancel}
        body={<Body>{t("native_vs_app.dialog.body")}</Body>}
        actions={
          <View class="flex-row justify-end gap-2">
            <Button testID="dialog-cancel" variant="outline" onPress={cancel}>
              {t("native_vs_app.cancel")}
            </Button>
            <Button testID="dialog-discard" variant="danger" onPress={() => settle(t("native_vs_app.discard"))}>
              {t("native_vs_app.discard")}
            </Button>
          </View>
        }
      />
    </View>
  );
  return (
    <Compare
      starter="app"
      id="dialog"
      title={t("native_vs_app.dialog.row_title")}
      systemHere={false}
      app={app}
      native={() => null}
      readout={() => t("native_vs_app.readout.answer", { value: answer() })}
    />
  );
}

export function SheetCompare(): JSX.Element {
  const comments = signal(true);
  const drawn = signal(false);
  const system = signal(false);
  const settings = () => <SwitchRow label={t("native_vs_app.sheet.include_comments")} checked={comments} />;
  const app = (
    <View class="flex-row">
      <Button testID="sheet-app" variant="outline" onPress={() => drawn.set(true)}>
        {t("native_vs_app.sheet.button")}
      </Button>
      <SheetOf open={drawn} title={t("native_vs_app.sheet.heading")}>
        {settings()}
      </SheetOf>
    </View>
  );
  const native = () => (
    <View class="flex-row">
      <Button testID="sheet-system" variant="outline" onPress={() => system.set(true)}>
        {t("native_vs_app.sheet.button")}
      </Button>
      <DialogSheet open={system} onCancel={() => system.set(false)} detents={["medium", "large"]} grabber>
        <View class="flex-col gap-3 p-6">
          <SectionTitle>{t("native_vs_app.sheet.heading")}</SectionTitle>
          {settings()}
        </View>
      </DialogSheet>
    </View>
  );
  return (
    <Compare
      starter="app"
      id="sheet"
      title={t("native_vs_app.sheet.title")}
      systemHere={platform.os === "ios"}
      app={app}
      native={native}
      readout={() => t("native_vs_app.readout.comments", { value: String(comments()) })}
    />
  );
}

export function ActionSheetCompare(): JSX.Element {
  const answer = signal(t("native_vs_app.none"));
  const drawn = signal(false);
  const system = signal(false);
  const shares: SheetAction[] = [
    { id: "mail", label: t("native_vs_app.mail") },
    { id: "messages", label: t("native_vs_app.messages") },
    { id: "copy", label: t("native_vs_app.copy_link") },
  ];
  const settle = (id: string | null) => answer.set(labelOf(shares, id));
  const app = (
    <View class="flex-row">
      <Button testID="actions-app" variant="outline" onPress={() => drawn.set(true)}>
        {t("native_vs_app.action_sheet.button")}
      </Button>
      <ActionSheetOf native={false} open={drawn} testID="action-sheet" title={t("native_vs_app.alert.share_title")} message={t("native_vs_app.alert.share_message")} actions={shares} onAnswer={settle} />
    </View>
  );
  const native = () => (
    <View class="flex-row">
      <Button testID="actions-system" variant="outline" onPress={() => system.set(true)}>
        {t("native_vs_app.action_sheet.button")}
      </Button>
      <ActionSheetOf native open={system} title={t("native_vs_app.alert.share_title")} message={t("native_vs_app.alert.share_message")} actions={shares} onAnswer={settle} />
    </View>
  );
  return (
    <Compare
      starter="actionSheet"
      id="action_sheet"
      title={t("native_vs_app.action_sheet.title")}
      systemHere
      app={app}
      native={native}
      readout={() => t("native_vs_app.readout.answer", { value: answer() })}
    />
  );
}
