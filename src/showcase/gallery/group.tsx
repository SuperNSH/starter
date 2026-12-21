import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { groupOf } from "./view/groups";
import { GallerySections } from "./view";

export function groupTitle(id: number): string {
  const group = groupOf(id);
  return group === null ? t("gallery.page.title") : t(group.titleKey);
}

export function GalleryGroupPage(props: { id: number }): JSX.Element {
  return <GallerySections heading={groupTitle(props.id)} titles={groupOf(props.id)?.sections ?? []} />;
}
