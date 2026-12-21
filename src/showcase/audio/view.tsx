import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { text } from "../../store/locale";
import { PageBody, PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { ClipPlayer } from "./clip";
import { LiveInput } from "./live";

export function AudioPage(): JSX.Element {
  const summary = text("audio.summary");
  return (
    <View class="flex-1 bg-background">
      <PageScroll top={0}>
        <PageBody>
          <PageIntro summary={<Text>{summary()}</Text>} />
          <ClipPlayer />
          <LiveInput />
        </PageBody>
      </PageScroll>
    </View>
  );
}
