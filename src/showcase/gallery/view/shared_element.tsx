import { token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Section } from "../../../ui/Layout";
import * as design from "../../../ui/Design";
import * as nav from "../../../store/nav";
import { focusRing, pressDim } from "../../../ui/State";
import { sectionTitle } from "./navigator";
import { ART, ArtBlock, ArtName } from "./shared_art";

export function SharedElementSection(): JSX.Element {
  return (
    <Section title={sectionTitle("Shared element")}>
      <View class="flex-row gap-3">
        {ART.map((art) => (
          <Button
            testID={`gallery-shared-open-${art.id}`}
            name={t(art.nameKey)}
            variant="ghost"
            class="flex-1 min-w-0"
            style={{ height: "auto", paddingHorizontal: 0, paddingVertical: 0, borderRadius: design.radius.card, borderColor: token("border"), alignItems: "stretch" }}
            activeStyle={pressDim()}
            focusVisibleStyle={focusRing()}
            onPress={() => nav.push(`gallery/shared/${art.id}`)}
          >
            <View class="flex-1 flex-col gap-2">
              <ArtBlock art={art} height={design.height.navTile} />
              <ArtName art={art} />
            </View>
          </Button>
        ))}
      </View>
    </Section>
  );
}
