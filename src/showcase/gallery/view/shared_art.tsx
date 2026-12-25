import { token, View } from "nsh";
import type { JSX } from "nsh";
import type { TranslationKey } from "nsh/i18n";
import { t } from "nsh/i18n";
import { Body, HeaderTitle } from "../../../ui/Text";
import * as design from "../../../ui/Design";

export interface Art {
  id: number;
  nameKey: TranslationKey;
  tint: "chart-1" | "chart-2" | "chart-3";
}

export const ART: readonly Art[] = [
  { id: 1, nameKey: "gallery_shared.art.dawn", tint: "chart-1" },
  { id: 2, nameKey: "gallery_shared.art.tide", tint: "chart-2" },
  { id: 3, nameKey: "gallery_shared.art.moss", tint: "chart-3" },
];

export function artOf(id: number): Art {
  return ART.find((art) => art.id === id) ?? ART[0];
}

export function ArtBlock(props: { art: Art; height: number }): JSX.Element {
  return (
    <View
      testID={`gallery-shared-art-${props.art.id}`}
      sharedElement={`gallery-art-${props.art.id}`}
      class="w-full"
      style={{ height: props.height, borderRadius: design.radius.card, backgroundColor: token(props.art.tint) }}
    />
  );
}

export function ArtName(props: { art: Art; large?: boolean }): JSX.Element {
  return (
    <View sharedElement={`gallery-name-${props.art.id}`} class="self-start">
      <If when={props.large} else={<Body>{t(props.art.nameKey)}</Body>}>
        {() => <HeaderTitle>{t(props.art.nameKey)}</HeaderTitle>}
      </If>
    </View>
  );
}
