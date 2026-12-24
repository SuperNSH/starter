import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Section } from "../../../ui/Layout";
import { Body, Muted, SectionTitle } from "../../../ui/Text";

export function EmptyStatesSection(): JSX.Element {
  const inbox = signal(0);
  const files = signal(0);
  const search = signal("");
  const card = (title: string, hint: string, action: string, onPress: () => void) => (
    <View class="w-full items-center gap-2 rounded-(--radius-card) border border-border bg-card px-4 py-6">
      <SectionTitle>{title}</SectionTitle>
      <Muted>{hint}</Muted>
      <Button variant="outline" size="small" onPress={onPress}>
        {action}
      </Button>
    </View>
  );
  return (
    <Section title={t("gallery.empty_states.title")}>
      <View class="flex-col gap-4">
        <If when={inbox() === 0} else={<Body>{t("gallery.empty_states.messages", { n: inbox() })}</Body>}>
          {card(t("gallery.empty_states.no_messages"), t("gallery.empty_states.no_messages_hint"), t("gallery.empty_states.compose"), () => inbox.set(3))}
        </If>
        <If when={files() === 0} else={<Body>{t("gallery.empty_states.files", { n: files() })}</Body>}>
          {card(t("gallery.empty_states.no_files"), t("gallery.empty_states.no_files_hint"), t("gallery.empty_states.upload"), () => files.set(2))}
        </If>
        <If when={search().trim() !== ""} else={<Muted>{t("gallery.empty_states.type_to_search")}</Muted>}>
          <Muted>{t("gallery.empty_states.results", { query: search() })}</Muted>
        </If>
      </View>
    </Section>
  );
}
