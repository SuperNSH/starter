import { effect, Image, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { ProgressControl, ProgressIndeterminate } from "../../../ui/Controls";
import { Card, Section, Skeleton, SkeletonOf } from "../../../ui/Layout";
import { Body, Muted, RowLabel } from "../../../ui/Text";
import { EmptyState } from "../../../ui/States";
import { sectionTitle } from "./navigator";
import { AvatarImage } from "../../../ui/Avatar";
import { lucide, svgUri } from "../../../ui/Icons";
import * as design from "../../../ui/Design";

const SPINNER = lucide('<path d="M21 12a9 9 0 1 1-6.219-8.56"/>');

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

function ProfileSkeleton(): JSX.Element {
  return (
    <Card testID="loading-skeleton">
      <View class="flex-row items-center gap-3">
        <Skeleton style={{ width: design.height.avatar, height: design.height.avatar, borderRadius: design.radius.pill }} />
        <View class="flex-1 gap-2">
          <Skeleton style={{ width: 140, height: 12 }} />
          <Skeleton style={{ width: 90, height: 12 }} />
        </View>
      </View>
      <SkeletonOf height={design.space.xl} />
    </Card>
  );
}

function ProfileCard(): JSX.Element {
  return (
    <Card>
      <View class="flex-row items-center gap-3">
        <AvatarImage src={null} name="Grace Hopper" size={design.height.avatar} />
        <View class="flex-1">
          <RowLabel>Grace Hopper</RowLabel>
          <Muted>{t("gallery.loading.profile_role")}</Muted>
        </View>
      </View>
      <Body>{t("gallery.loading.profile_bio")}</Body>
    </Card>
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
          <Spinner size={design.icon.medium} />
          <Spinner size={design.height.mini} />
          <Spinner size={design.height.strip} />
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
            <Button variant="ghost" size="small" style={{ marginRight: -design.sized(design.space.button.small) }} onPress={reload}>
              {t("gallery.loading.reload")}
            </Button>
          </View>
          <If when={loaded()} else={<ProfileSkeleton />}>
            <ProfileCard />
          </If>
        </View>
        <If when={reports() === 0}>
          <Card>
            <EmptyState
              title={t("gallery.loading.empty")}
              message={t("gallery.loading.empty_hint")}
              action={
                <Button variant="outline" size="small" onPress={() => reports.update((n) => n + 1)}>
                  {t("gallery.loading.run_report")}
                </Button>
              }
            />
          </Card>
        </If>
        <If when={reports() > 0}>
          <Body>{t("gallery.loading.reports", { n: reports() })}</Body>
        </If>
      </View>
    </Section>
  );
}
