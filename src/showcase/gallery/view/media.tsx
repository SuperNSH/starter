import { Image, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import photo from "../../../../assets/canvas/photo.png";
import { ChoiceButton, IconSvgButton } from "../../../ui/Button";
import { CLOSE } from "../../../ui/Icons";
import { GroupCard, GroupRow } from "../../../ui/GroupCard";
import { AvatarGroupOf, AvatarImage } from "../../../ui/Avatar";
import { Section } from "../../../ui/Layout";
import { Caption, Label, Muted } from "../../../ui/Text";
import { success, warning } from "../../../ui/Tokens";
import * as design from "../../../ui/Design";

const TILES = [{"key":"gallery.media.tile.square","ratio":1},{"key":"gallery.media.tile.classic","ratio":1.3333333333333333},{"key":"gallery.media.tile.wide","ratio":1.7777777777777777},{"key":"gallery.media.tile.portrait","ratio":0.75},{"key":"gallery.media.tile.panorama","ratio":2.3333333333333335},{"key":"gallery.media.tile.photo","ratio":1.5}] as const;

const TILE_HEIGHT = 120;

const ATTACHMENTS = [
  { name: "roadmap.pdf", size: "2.4 MB", kind: "PDF" },
  { name: "hero.png", size: "860 KB", kind: "PNG" },
  { name: "notes.md", size: "4 KB", kind: "MD" },
];

const PEOPLE = ["Ada Lovelace", "Grace Hopper", "Alan Turing", "Edsger Dijkstra", "Barbara Liskov", "Ken Thompson"];

const GROUP_LIMIT = 4;

type Presence = "online" | "away" | "offline";

const PRESENT: { name: string; presence: Presence }[] = [
  { name: "Ada Lovelace", presence: "online" },
  { name: "Grace Hopper", presence: "away" },
  { name: "Alan Turing", presence: "offline" },
];

function presenceDot(presence: Presence): string {
  if (presence === "online") return success();
  return presence === "away" ? warning() : token("muted-foreground");
}

export function MediaSection(): JSX.Element {
  const selected = signal(0);
  const attachments = signal(ATTACHMENTS.map((item) => item.name));
  const tile = () => TILES[selected()];
  return (
    <Section title={t("gallery.media.title")}>
      <View class="flex-col gap-4">
        <Label>{t("gallery.media.tiles")}</Label>
        <View class="flex-row flex-wrap gap-2">
          {TILES.map((item, at) => (
            <ChoiceButton name={t(item.key)} selected={selected() === at} onPress={() => selected.set(at)}>
              {t(item.key)}
            </ChoiceButton>
          ))}
        </View>
        <Muted>
          {t("gallery.media.showing", { name: t(tile().key), at: selected() + 1, total: TILES.length, ratio: tile().ratio.toFixed(2) })}
        </Muted>
        <Image src={photo} testID="media-tile" style={{ width: Math.round(TILE_HEIGHT * tile().ratio), height: TILE_HEIGHT, borderRadius: design.radius.control, objectFit: "cover" }} />
        <Muted>{t("gallery.media.attachments", { n: attachments().length })}</Muted>
        <If when={attachments().length > 0}>
          <GroupCard>
            {ATTACHMENTS.filter((item) => attachments().includes(item.name)).map((item, index) => (
              <GroupRow
                first={index === 0}
                label={item.name}
                description={`${item.size} · ${item.kind}`}
                control={
                  <IconSvgButton
                    quiet
                    svg={CLOSE}
                    name={`Remove ${item.name}`}
                    onPress={() => attachments.update((list) => list.filter((name) => name !== item.name))}
                  />
                }
              />
            ))}
          </GroupCard>
        </If>
        <View class="flex-row flex-wrap items-center gap-4">
          {PRESENT.map((person) => (
            <View testID={`presence-${person.presence}`} style={{ width: design.height.strip, height: design.height.strip }}>
              <AvatarImage src={null} name={person.name} size={design.height.strip} />
              <View
                class="absolute right-0 bottom-0 rounded-full border-2 border-background"
                style={{ width: 10, height: 10, backgroundColor: presenceDot(person.presence) }}
              />
            </View>
          ))}
          <AvatarGroupOf limit={GROUP_LIMIT} size={design.height.strip} overflow={<Caption>{`+${PEOPLE.length - GROUP_LIMIT}`}</Caption>}>
            {PEOPLE.map((name) => (
              <AvatarImage src={null} name={name} size={design.height.strip} />
            ))}
          </AvatarGroupOf>
        </View>
        <Caption>{t("gallery.media.presence_note")}</Caption>
      </View>
    </Section>
  );
}
