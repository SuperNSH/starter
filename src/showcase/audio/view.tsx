import { View } from "nsh";
import type { JSX } from "nsh";
import { text } from "../../store/locale";
import { Columns, Stack } from "../../ui/Columns";
import { PageBody, PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import * as design from "../../ui/Design";
import { ClipPlayer } from "./clip";
import { LiveInput } from "./live";

export function AudioPage(): JSX.Element {
  const summary = text("audio.summary");
  return (
    <View class="flex-1 bg-background">
      <PageScroll top={0}>
        <PageBody>
          <PageIntro summary={summary()} />
          <Columns min={design.layout.listPane}>
            <Stack testID="audio-clip-column">
              <ClipPlayer />
            </Stack>
            <Stack testID="audio-live-column">
              <LiveInput />
            </Stack>
          </Columns>
        </PageBody>
      </PageScroll>
    </View>
  );
}
