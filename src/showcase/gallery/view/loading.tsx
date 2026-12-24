import { effect, Image, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { ProgressControl, ProgressIndeterminate } from "../../../ui/Controls";
import { Card, Section } from "../../../ui/Layout";
import { Body, Muted, SectionTitle } from "../../../ui/Text";
import { sectionTitle } from "./navigator";
import { AvatarImage } from "../../../ui/Avatar";
import { lucide, svgUri } from "../../../ui/Icons";
import * as design from "../../../ui/Design";

const SPINNER = lucide('<path d="M21 12a9 9 0 1 1-6.219-8.56"/>');
const EMPTY = lucide('<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>');

export function Spinner(props: { size: number }): JSX.Element {
  return (
    <View
      class="animate-spin"
      style={{ width: props.size, height: props.size }}
      accessibilityLabel="Loading"
    >
      <Image src={svgUri(SPINNER)} style={{ width: props.size, height: props.size, tintColor: token("primary") }} />
    </View>
  );
}

function Pulse(props: { width?: number; height: number }): JSX.Element {
  return (
    <View
      class="animate-pulse rounded-(--radius-chip) bg-border"
      style={{ height: props.height, width: props.width ?? "100%" }}
    />
  );
}

function ProfileSkeleton(): JSX.Element {
  return (
    <Card testID="loading-skeleton">
      <View class="flex-row items-center gap-3">
        <View class="size-10 animate-pulse rounded-full bg-border" />
        <View class="flex-1 gap-2">
          <Pulse width={140} height={12} />
          <Pulse width={90} height={10} />
        </View>
      </View>
      <Pulse height={20} />
    </Card>
  );
}

function ProfileCard(): JSX.Element {
  return (
    <Card>
      <View class="flex-row items-center gap-3">
        <AvatarImage src={null} name="Grace Hopper" size={design.showcase.avatar.large} />
        <View class="flex-1">
          <Body>Grace Hopper</Body>
          <Muted>{t("gallery.loading.profile_role")}</Muted>
        </View>
      </View>
      <Body>{t("gallery.loading.profile_bio")}</Body>
    </Card>
  );
}

function EmptyState(props: { onCreate: () => void }): JSX.Element {
  return (
    <View class="w-full items-center gap-2 rounded-(--radius-card) border border-border bg-card px-4 py-6">
      <View class="size-11 items-center justify-center rounded-full bg-muted">
        <Image src={svgUri(EMPTY)} style={{ width: design.showcase.icon.large, height: design.showcase.icon.large, tintColor: token("muted-foreground") }} />
      </View>
      <SectionTitle>{t("gallery.loading.empty")}</SectionTitle>
      <Muted>{t("gallery.loading.empty_hint")}</Muted>
      <Button variant="outline" size="small" onPress={props.onCreate}>
        {t("gallery.loading.run_report")}
      </Button>
    </View>
  );
}

export function LoadingSection(): JSX.Element {
  const saving = signal(false);
  const saved = signal(0);
  const upload = signal(0);
  const uploading = signal(false);
  const loaded = signal(false);
  const reports = signal(0);
  effect(() => {
    if (!uploading()) return;
    const id = setInterval(() => {
      const next = Math.min(upload() + 0.1, 1);
      upload.set(next);
      if (next >= 1) uploading.set(false);
    }, 200);
    return () => clearInterval(id);
  });
  const save = () => {
    saving.set(true);
    setTimeout(() => {
      saving.set(false);
      saved.update((n) => n + 1);
    }, 1200);
  };
  const reload = () => {
    loaded.set(false);
    setTimeout(() => loaded.set(true), 1500);
  };
  reload();
  return (
    <Section title={sectionTitle("Loading")}>
      <View class="flex-col gap-4">
        <View class="flex-row flex-wrap items-center gap-4">
          <Spinner size={design.showcase.spinner.small} />
          <Spinner size={design.showcase.spinner.medium} />
          <Spinner size={design.showcase.spinner.large} />
          <Button variant="primary" size="small" name="Save changes" disabled={saving()} onPress={save}>
            {saving() ? t("gallery.loading.saving") : t("gallery.loading.save")}
          </Button>
          <Muted>{saved() === 0 ? t("gallery.loading.not_saved") : t("gallery.loading.saved", { n: saved() })}</Muted>
        </View>
        <View class="gap-2">
          <View class="flex-row items-center gap-3">
            <Body>
              {Math.round(upload() * 100) >= 100
                ? t("gallery.loading.upload_done")
                : t("gallery.loading.upload", { pct: Math.round(upload() * 100) })}
            </Body>
            <View class="flex-1" />
            <Button variant="outline" size="small" disabled={uploading()} onPress={() => { upload.set(0); uploading.set(true); }}>
              {t("gallery.loading.start_upload")}
            </Button>
          </View>
          <ProgressControl value={upload() * 100} />
        </View>
        <View class="gap-2">
          <Muted>{t("gallery.loading.syncing")}</Muted>
          <ProgressIndeterminate />
        </View>
        <View class="gap-2">
          <View class="flex-row items-center gap-3">
            <Body>{t(loaded() ? "gallery.loading.profile_loaded" : "gallery.loading.profile_loading")}</Body>
            <View class="flex-1" />
            <Button variant="ghost" size="small" style={{ marginRight: -12 }} onPress={reload}>
              {t("gallery.loading.reload")}
            </Button>
          </View>
          <If when={loaded()} else={<ProfileSkeleton />}>
            <ProfileCard />
          </If>
        </View>
        <If when={reports() === 0}>
          <EmptyState onCreate={() => reports.update((n) => n + 1)} />
        </If>
        <If when={reports() > 0}>
          <Body>{t("gallery.loading.reports", { n: reports() })}</Body>
        </If>
      </View>
    </Section>
  );
}
