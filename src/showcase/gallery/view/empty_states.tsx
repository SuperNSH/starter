import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { fitColumns } from "../../../ui/Columns";
import * as design from "../../../ui/Design";
import { Card, Section } from "../../../ui/Layout";
import { EmptyState, ErrorState } from "../../../ui/States";
import { Body } from "../../../ui/Text";

export function EmptyStatesSection(): JSX.Element {
  const inbox = signal(0);
  const files = signal(0);
  const failed = signal(true);
  const card = (title: string, hint: string, action: string, onPress: () => void) => (
    <Card>
      <EmptyState
        title={title}
        message={hint}
        action={
          <Button variant="outline" size="small" onPress={onPress}>
            {action}
          </Button>
        }
      />
    </Card>
  );
  return (
    <Section title={t("gallery.empty_states.title")}>
      <View class="w-full" style={{ display: "grid", gridTemplateColumns: fitColumns(design.layout.tileMin), gap: design.space.lg }}>
        <If when={inbox() === 0} else={<Body>{t("gallery.empty_states.messages", { n: inbox() })}</Body>}>
          {card(t("gallery.empty_states.no_messages"), t("gallery.empty_states.no_messages_hint"), t("gallery.empty_states.compose"), () => inbox.set(3))}
        </If>
        <If when={files() === 0} else={<Body>{t("gallery.empty_states.files", { n: files() })}</Body>}>
          {card(t("gallery.empty_states.no_files"), t("gallery.empty_states.no_files_hint"), t("gallery.empty_states.upload"), () => files.set(2))}
        </If>
        <If when={failed()} else={<Body>{t("gallery.empty_states.loaded")}</Body>}>
          <Card>
            <ErrorState message={t("gallery.empty_states.failed")} onRetry={() => failed.set(false)} />
          </Card>
        </If>
      </View>
    </Section>
  );
}
