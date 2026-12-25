import { Image, platform, signal, View, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { ActionSheetOf } from "../../../ui/ActionSheet";
import { AlertOf } from "../../../ui/Alert";
import { Button, IconSvgButton } from "../../../ui/Button";
import { CHECK, CLOSE, INFO, svgUri, TRIANGLE_ALERT } from "../../../ui/Icons";
import { info, success, warning, withAlpha } from "../../../ui/Tokens";
import { HoverCardOf } from "../../../ui/Popups";
import { FieldGrid } from "../../../ui/Columns";
import { Card, Section, Stage } from "../../../ui/Layout";
import { Body, Label, Muted, RowLabel } from "../../../ui/Text";
import * as design from "../../../ui/Design";

type Answer =
  | { kind: "none" }
  | { kind: "chose"; action: string; value: string | null }
  | { kind: "closed" }
  | { kind: "failed"; error: string };

function answerLine(answer: Answer): string {
  switch (answer.kind) {
    case "none":
      return t("gallery.alerts.no_answer");
    case "chose":
      return answer.value === null
        ? t("gallery.alerts.answered", { action: answer.action })
        : t("gallery.alerts.answered_with", { action: answer.action, value: answer.value });
    case "closed":
      return t("gallery.alerts.closed");
    case "failed":
      return t("gallery.alerts.failed", { error: answer.error });
  }
}

function Alert(props: { color: string; icon: string; children: JSX.Element }): JSX.Element {
  return (
    <Card>
      <View class="flex-row gap-3">
        <Image src={svgUri(props.icon)} style={{ width: design.icon.medium, height: design.icon.medium, tintColor: props.color }} />
        <View class="flex-1 gap-1">{props.children}</View>
      </View>
    </Card>
  );
}

const BANNER_CLOSE = ["Close info", "Close success", "Close warning", "Close error"] as const;

export function AlertsSection(): JSX.Element {
  const open = signal([true, true, true, true]);
  const answer = signal<Answer>({ kind: "none" });
  const sharing = signal(false);
  const discarding = signal(false);
  const permitting = signal(false);
  const renaming = signal(false);
  const chose = (id: string | null, value: string | null = null) => answer.set(id === null ? { kind: "closed" } : { kind: "chose", action: id, value });
  const answered = (id: string | null, _: boolean, value: string | null) => chose(id, value);
  const failed = (error: unknown) => answer.set({ kind: "failed", error: String(error) });
  const banner = (at: number, color: string, text: JSX.Element) => (
    <If when={open()[at]}>
      <View class="flex-row items-center gap-2 px-3 py-1" style={{ backgroundColor: withAlpha(color, design.alpha.tint) }}>
        <View class="flex-1">{text}</View>
        <IconSvgButton
          quiet
          svg={CLOSE}
          name={BANNER_CLOSE[at]}
          onPress={() => open.update((flags) => flags.map((flag, index) => (index === at ? false : flag)))}
        />
      </View>
    </If>
  );
  const timedCard = (ms: number, title: string) => (
    <HoverCardOf
      openDelay={ms}
      closeDelay={200}
      trigger={
        <View testID={`hover-${ms}`} accessible role={platform.desktop ? undefined : "button"} accessibilityLabel={title} class="flex-row items-center gap-2">
          <Image src={svgUri(INFO)} style={{ width: design.icon.medium, height: design.icon.medium, tintColor: token("muted-foreground") }} />
          <RowLabel>{title}</RowLabel>
        </View>
      }
    >
      <View class="max-w-[220px] p-3">
        <Muted>{t("gallery.alerts.hover_opened", { ms })}</Muted>
      </View>
    </HoverCardOf>
  );
  return (
    <Section title={t("gallery.alerts.title")}>
      <View class="flex-col gap-4">
        <FieldGrid>
        <Alert color={info()} icon={INFO}>
          <RowLabel>{t("gallery.alerts.info_title")}</RowLabel>
          <Muted>{t("gallery.alerts.info_body")}</Muted>
        </Alert>
        <Alert color={success()} icon={CHECK}>
          <RowLabel>{t("gallery.alerts.success_title")}</RowLabel>
          <Muted>{t("gallery.alerts.success_body")}</Muted>
        </Alert>
        <Alert color={warning()} icon={TRIANGLE_ALERT}>
          <RowLabel>{t("gallery.alerts.warning_title")}</RowLabel>
          <Muted>{t("gallery.alerts.warning_body")}</Muted>
        </Alert>
        <Alert color={token("destructive")} icon={CLOSE}>
          <RowLabel>{t("gallery.alerts.danger_title")}</RowLabel>
          <Muted>{t("gallery.alerts.danger_body")}</Muted>
        </Alert>
        </FieldGrid>
        <View class="flex-col gap-2">
          <Label>{t("gallery.alerts.banners")}</Label>
          <If
            when={open().some((flag) => flag)}
            else={
              <Button variant="outline" size="small" class="self-start" onPress={() => open.set([true, true, true, true])}>
                {t("gallery.alerts.show_banners")}
              </Button>
            }
          >
            <Stage>
              {banner(0, info(), <Body>{t("gallery.alerts.banner_info")}</Body>)}
              {banner(1, success(), <Body>{t("gallery.alerts.banner_success")}</Body>)}
              {banner(2, warning(), <Body>{t("gallery.alerts.banner_warning")}</Body>)}
              {banner(3, token("destructive"), <Body>{t("gallery.alerts.banner_danger")}</Body>)}
            </Stage>
          </If>
        </View>
        <View class="flex-col gap-2">
          <Label>{t("gallery.alerts.alert_dialog")}</Label>
          <View class="flex-row flex-wrap gap-2">
            <Button variant="outline" size="small" onPress={() => discarding.set(true)}>
              {t("gallery.alerts.discard_draft")}
            </Button>
            <Button variant="outline" size="small" onPress={() => permitting.set(true)}>
              {t("gallery.alerts.request_permission")}
            </Button>
            <Button variant="outline" size="small" onPress={() => sharing.set(true)}>
              {t("gallery.alerts.share_options")}
            </Button>
            <Button variant="outline" size="small" onPress={() => renaming.set(true)}>
              {t("gallery.alerts.rename")}
            </Button>
            <AlertOf
              testID="gallery-discard"
              open={discarding}
              title={t("gallery.alerts.discard_title")}
              message={t("gallery.alerts.discard_body")}
              actions={[{ id: "discard", label: t("gallery.alerts.discard"), destructive: true }]}
              cancel={{ id: "keep", label: t("gallery.alerts.keep_editing") }}
              onAnswer={answered}
              onError={failed}
            />
            <AlertOf
              testID="gallery-permission"
              open={permitting}
              title={t("gallery.alerts.permission_title")}
              message={t("gallery.alerts.permission_body")}
              closeOnEscape={false}
              closeOnBackdropPress={false}
              actions={[{ id: "allow", label: t("gallery.alerts.allow") }]}
              cancel={{ id: "deny", label: t("gallery.alerts.deny") }}
              onAnswer={answered}
              onError={failed}
            />
            <ActionSheetOf
              testID="gallery-share"
              open={sharing}
              title={t("gallery.alerts.share_title")}
              actions={[
                { id: "link", label: t("gallery.alerts.copy_link") },
                { id: "mail", label: t("gallery.alerts.email") },
              ]}
              onAnswer={(id) => chose(id)}
            />
            <AlertOf
              testID="gallery-rename"
              open={renaming}
              title={t("gallery.alerts.rename_title")}
              input={{ defaultValue: t("gallery.alerts.rename_default"), selectTextOnFocus: true, required: true }}
              actions={[{ id: "rename", label: t("gallery.alerts.rename_action") }]}
              cancel={{ id: "cancel", label: t("gallery.alerts.cancel") }}
              onAnswer={answered}
              onError={failed}
            />
          </View>
          <Muted>{answerLine(answer())}</Muted>
        </View>
        <View class="flex-col gap-2">
          <Label>{t("gallery.alerts.hover_timing")}</Label>
          <View class="flex-row flex-wrap gap-3">
            {timedCard(200, t("gallery.alerts.fast_open"))}
            {timedCard(1000, t("gallery.alerts.slow_open"))}
          </View>
        </View>
      </View>
    </Section>
  );
}
