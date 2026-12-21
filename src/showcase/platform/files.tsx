import { Picker, platform, signal, Text, View } from "nsh";
import { pickSavePath } from "nsh/desktop";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Hint, Panel, QuietButton } from "./widgets";

export function FilesCard(): JSX.Element {
  const answer = signal("");
  const show = (outcome: string | null) => answer.set(outcome ?? t("platform.files.cancelled"));
  return (
    <Panel title="platform.files.title">
      <View class="flex-col gap-2">
        <View class="flex-row flex-wrap gap-2">
          <QuietButton
            id="platform-files-open-file"
            label="platform.files.open_file"
            onPress={() => void Picker.pickFiles().then((files) => show(files.length === 0 ? null : files.map((file) => file.name).join(", ")))}
          />
          <QuietButton
            id="platform-files-open-folder"
            label="platform.files.open_folder"
            onPress={() => void Picker.pickFolder().then((files) => show(files.length === 0 ? null : files.map((file) => file.name).join(", ")))}
          />
          <QuietButton
            id="platform-files-save"
            label="platform.files.save"
            onPress={() => void pickSavePath({ fileName: "notes.txt", title: "nsh-starter" }).then((path) => show(path))}
          />
        </View>
        <If when={() => answer() !== ""}>
          <Text testID="platform-files-answer" class="text-sm tabular-nums">{answer()}</Text>
        </If>
        <Hint text="platform.files.hint" />
      </View>
    </Panel>
  );
}

export function FilesSection(): JSX.Element {
  return platform.desktop ? (
    <FilesCard />
  ) : (
    <Panel title="platform.files.title">
      <Text class="text-sm">{t("platform.files.unavailable")}</Text>
    </Panel>
  );
}
