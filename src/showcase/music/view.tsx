import { Text, View, computed, effect, signal, token } from "nsh";
import type { JSX } from "nsh";
import { text } from "../../store/locale";
import { frost } from "../../ui/Glass";
import { PageBody, PageScroll, pageBottom, wideLayout } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { attachMusicSpeaker, correctDrift } from "./output";
import { LibraryPane } from "./library";
import { PlaylistPanel } from "./playlist";
import { QueuePanel } from "./queue";
import { NowPlayingBar } from "./bar";
import { createMusic } from "./state";
import * as design from "../../ui/Design";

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
  const summary = text("music.summary");
  const dock = signal(0);
  return (
    <View class="flex-1 flex-col bg-background">
      <PageScroll top={0}>
        <PageBody style={{ paddingBottom: (wideLayout() ? design.space.page.bottom : pageBottom(design.space.page.bottom)) + dock() }}>
          <PageIntro summary={<Text>{summary()}</Text>} />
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
      <View
        testID="music-dock"
        class="absolute left-0 right-0 border-t border-border"
        style={[{ bottom: wideLayout() ? 0 : pageBottom(8), paddingBottom: wideLayout() ? pageBottom(0) : 0 }, frost(token("card"))]}
        onLayout={(event) => dock.set(event.bounds.size.height)}
      >
        <NowPlayingBar music={music} />
      </View>
    </View>
  );
}
