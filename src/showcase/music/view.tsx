import { View, computed, effect, signal, token } from "nsh";
import type { JSX } from "nsh";
import { text } from "../../store/locale";
import { popoverGround } from "../../ui/Glass";
import { GlassPanel } from "../../ui/LiquidGlass";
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
        <PageBody style={{ paddingBottom: (wideLayout() ? design.space.xl : pageBottom(design.space.xl)) + dock() }}>
          <PageIntro summary={summary()} />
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
        class="absolute left-0 right-0 bottom-0"
        style={[
          popoverGround(),
          {
            borderTopWidth: design.border.hairline,
            borderTopColor: token("border"),
            paddingBottom: wideLayout() ? 0 : pageBottom(design.space.sm),
          },
        ]}
      >
        <GlassPanel surface="popover" radius={0} />
        <View testID="music-dock" style={{ paddingBottom: wideLayout() ? pageBottom(0) : 0 }} onLayout={(event) => dock.set(event.bounds.size.height)}>
          <NowPlayingBar music={music} />
        </View>
      </View>
    </View>
  );
}
