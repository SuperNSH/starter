import { effect, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { ProgressControl, ProgressIndeterminate } from "../../../ui/Controls";
import { Card, Section } from "../../../ui/Layout";
import { Body, Muted, SectionTitle } from "../../../ui/Text";
import { sectionTitle } from "./navigator";
import { AvatarImage } from "../../../ui/Avatar";

export function Spinner(props: { size: number }): JSX.Element {
  return (
    <View
      class="animate-spin rounded-full border-2 border-muted"
      style={{ width: props.size, height: props.size }}
      accessibilityLabel="Loading"
    >
      <View
        class="absolute rounded-full bg-primary"
        style={{ top: -2, left: props.size / 2 - 3, width: 4, height: 4 }}
      />
    </View>
  );
}

function Pulse(props: { width?: number; height: number }): JSX.Element {
  return (
    <View
      class="animate-pulse rounded-(--radius) bg-muted"
      style={{ height: props.height, width: props.width ?? "100%" }}
    />
  );
}

function ProfileSkeleton(): JSX.Element {
  return (
    <Card testID="loading-skeleton">
      <View class="flex-row items-center gap-3">
        <View class="size-10 animate-pulse rounded-full bg-muted" />
        <View class="flex-1 gap-2">
          <Pulse width={140} height={12} />
          <Pulse width={90} height={10} />
        </View>
      </View>
      <Pulse height={10} />
      <Pulse height={10} />
      <Pulse width={180} height={10} />
    </Card>
  );
}

function ProfileCard(): JSX.Element {
  return (
    <Card>
      <View class="flex-row items-center gap-3">
        <AvatarImage src={null} name="Grace Hopper" size={40} />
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
    <View class="w-full items-center gap-2 rounded-lg border border-border px-4 py-6">
      <View class="size-11 items-center justify-center rounded-full bg-muted">
        <Body>∅</Body>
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
          <Spinner size={16} />
          <Spinner size={24} />
          <Spinner size={32} />
          <Button variant="primary" name="Save changes" disabled={saving()} onPress={save}>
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
            <Button variant="ghost" size="small" onPress={reload}>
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
