import { Text, View, computed, effect } from "nsh";
import type { JSX } from "nsh";
import { text } from "../../store/locale";
import { PageBody, PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { attachMusicSpeaker, correctDrift } from "./output";
import { LibraryPane } from "./library";
import { PlaylistPanel } from "./playlist";
import { QueuePanel } from "./queue";
import { NowPlayingBar } from "./bar";
import { createMusic } from "./state";

const TICK_MS = 250;

export function MusicPage(): JSX.Element {
  const music = createMusic();
  attachMusicSpeaker(music.player, (heard) => music.act((p) => correctDrift(p, heard)));
  const playing = computed(() => music.player().playing());
  effect(() => {
    if (!playing()) return;
    const id = setInterval(() => music.act((p) => p.tick(TICK_MS)), TICK_MS);
    return () => clearInterval(id);
  });
  const title = text("music.title");
  const summary = text("music.summary");
  return (
    <View class="flex-1 flex-col bg-background">
      <PageScroll top={0}>
        <PageBody>
          <PageIntro heading={<Text>{title()}</Text>} summary={<Text>{summary()}</Text>} />
          <View class="flex-row flex-wrap gap-6">
            <View style={{ flexGrow: 2, flexBasis: 460, minWidth: 0 }}>
              <LibraryPane music={music} />
            </View>
            <View class="flex-col gap-6" style={{ flexGrow: 1, flexBasis: 300, minWidth: 0 }}>
              <PlaylistPanel music={music} />
              <QueuePanel music={music} />
            </View>
          </View>
        </PageBody>
      </PageScroll>
      <NowPlayingBar music={music} />
    </View>
  );
}
