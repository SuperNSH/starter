import { View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { PageBody, PageScroll } from "../../ui/Layout";
import { Body } from "../../ui/Text";
import * as design from "../../ui/Design";
import { ArtBlock, ArtName, artOf } from "./view/shared_art";

export function sharedTitle(id: number): string {
  return t(artOf(id).nameKey);
}

export function GallerySharedPage(props: { id: number }): JSX.Element {
  const art = artOf(props.id);
  return (
    <View class="flex-1 bg-background text-foreground">
      <PageScroll top={0} testID="gallery-shared-scroll">
        <PageBody>
          <ArtBlock art={art} height={design.height.navTile * 3} />
          <ArtName art={art} large />
          <Body>{t("gallery_shared.body")}</Body>
        </PageBody>
      </PageScroll>
    </View>
  );
}
