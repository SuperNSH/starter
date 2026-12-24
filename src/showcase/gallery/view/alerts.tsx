import { Image, signal, View, token } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { AlertDialog, HoverCard } from "nsh/base";
import { DISMISSIBLE } from "../../../ui/Dialog";
import type { AlertDialogOptions } from "nsh/base";
import { Button, IconSvgButton } from "../../../ui/Button";
import { CHECK, CLOSE, INFO, svgUri, TRIANGLE_ALERT } from "../../../ui/Icons";
import { info, success, warning, withAlpha } from "../../../ui/Tokens";
import { popupSurfaceProps } from "../../../ui/Popups";
import { Section } from "../../../ui/Layout";
import { Body, Label, Muted } from "../../../ui/Text";
import { sectionTitle } from "./navigator";
import * as design from "../../../ui/Design";
import { PopupGlass } from "../../../ui/LiquidGlass";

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

async function ask(options: AlertDialogOptions, answer: Signal<Answer>): Promise<void> {
  try {
    const result = await AlertDialog.show({ ...DISMISSIBLE, ...options });
    answer.set(result.action ? { kind: "chose", action: result.action, value: result.value ?? null } : { kind: "closed" });
  } catch (error) {
    answer.set({ kind: "failed", error: String(error) });
  }
}

function Alert(props: { color: string; icon: string; children: JSX.Element }): JSX.Element {
  return (
    <View
      class="flex-row gap-3 rounded-(--radius-card) border p-4"
      style={{ borderColor: withAlpha(props.color, 0.36), backgroundColor: withAlpha(props.color, 0.08) }}
    >
      <Image src={svgUri(props.icon)} class="mt-0.5" style={{ width: design.showcase.icon.regular, height: design.showcase.icon.regular, tintColor: props.color }} />
      <View class="flex-1 gap-0.5">{props.children}</View>
    </View>
  );
}

const BANNER_CLOSE = ["Close info", "Close success", "Close warning", "Close error"] as const;

export function AlertsSection(): JSX.Element {
  const open = signal([true, true, true, true]);
  const answer = signal<Answer>({ kind: "none" });
  const banner = (at: number, color: string, text: JSX.Element) => (
    <If when={open()[at]}>
      <View class="flex-row items-center gap-2 px-3 py-1" style={{ backgroundColor: withAlpha(color, design.showcase.tintFill) }}>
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
    <HoverCard
      openDelay={ms}
      closeDelay={200}
      offset={6}
      {...popupSurfaceProps()}
      trigger={
        <Button testID={`hover-${ms}`} variant="outline" size="small" onPress={() => {}}>
          {title}
        </Button>
      }
    >
      <PopupGlass />
      <View class="max-w-[220px] p-3">
        <Muted>{t("gallery.alerts.hover_opened", { ms })}</Muted>
      </View>
    </HoverCard>
  );
  return (
    <Section title={t("gallery.alerts.title")}>
      <View class="flex-col gap-4">
        <Alert color={info()} icon={INFO}>
          <Body class="text-sm font-semibold">{t("gallery.alerts.info_title")}</Body>
          <Muted>{t("gallery.alerts.info_body")}</Muted>
        </Alert>
        <Alert color={success()} icon={CHECK}>
          <Body class="text-sm font-semibold">{t("gallery.alerts.success_title")}</Body>
          <Muted>{t("gallery.alerts.success_body")}</Muted>
        </Alert>
        <Alert color={warning()} icon={TRIANGLE_ALERT}>
          <Body class="text-sm font-semibold">{t("gallery.alerts.warning_title")}</Body>
          <Muted>{t("gallery.alerts.warning_body")}</Muted>
        </Alert>
        <Alert color={token("destructive")} icon={CLOSE}>
          <Body class="text-sm font-semibold">{t("gallery.alerts.danger_title")}</Body>
          <Muted>{t("gallery.alerts.danger_body")}</Muted>
        </Alert>
        <View class="flex-col gap-2">
          <Label>{t("gallery.alerts.banners")}</Label>
          <View class="overflow-hidden rounded-(--radius-control) border border-border">
            {banner(0, info(), <Body>{t("gallery.alerts.banner_info")}</Body>)}
            {banner(1, success(), <Body>{t("gallery.alerts.banner_success")}</Body>)}
            {banner(2, warning(), <Body>{t("gallery.alerts.banner_warning")}</Body>)}
            {banner(3, token("destructive"), <Body>{t("gallery.alerts.banner_danger")}</Body>)}
          </View>
          <If when={!open().some((flag) => flag)}>
            <Button variant="ghost" size="small" onPress={() => open.set([true, true, true, true])}>
              {t("gallery.alerts.show_banners")}
            </Button>
          </If>
        </View>
        <View class="flex-col gap-2">
          <Label>{t("gallery.alerts.alert_dialog")}</Label>
          <View class="flex-row flex-wrap gap-2">
            <Button
              variant="outline"
              size="small"
              onPress={() =>
                ask(
                  {
                    title: t("gallery.alerts.discard_title"),
                    description: t("gallery.alerts.discard_body"),
                    actions: [
                      { id: "keep", label: t("gallery.alerts.keep_editing"), role: "cancel" },
                      { id: "discard", label: t("gallery.alerts.discard"), role: "destructive" },
                    ],
                  },
                  answer,
                )
              }
            >
              {t("gallery.alerts.discard_draft")}
            </Button>
            <Button
              variant="outline"
              size="small"
              onPress={() =>
                ask(
                  {
                    title: t("gallery.alerts.permission_title"),
                    description: t("gallery.alerts.permission_body"),
                    closeOnEscape: false,
                    closeOnBackdropPress: false,
                    actions: [
                      { id: "deny", label: t("gallery.alerts.deny"), role: "cancel" },
                      { id: "allow", label: t("gallery.alerts.allow") },
                    ],
                  },
                  answer,
                )
              }
            >
              {t("gallery.alerts.request_permission")}
            </Button>
            <Button
              variant="outline"
              size="small"
              onPress={() =>
                ask(
                  {
                    title: t("gallery.alerts.share_title"),
                    presentation: "actionSheet",
                    actions: [
                      { id: "link", label: t("gallery.alerts.copy_link") },
                      { id: "mail", label: t("gallery.alerts.email") },
                      { id: "cancel", label: t("gallery.alerts.cancel"), role: "cancel" },
                    ],
                  },
                  answer,
                )
              }
            >
              {t("gallery.alerts.share_options")}
            </Button>
            <Button
              variant="outline"
              size="small"
              onPress={() =>
                ask(
                  {
                    title: t("gallery.alerts.rename_title"),
                    input: {
                      defaultValue: t("gallery.alerts.rename_default"),
                      selectTextOnFocus: true,
                      required: true,
                    },
                    actions: [
                      { id: "cancel", label: t("gallery.alerts.cancel"), role: "cancel" },
                      { id: "rename", label: t("gallery.alerts.rename_action") },
                    ],
                  },
                  answer,
                )
              }
            >
              {t("gallery.alerts.rename")}
            </Button>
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
