import { View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Columns, Stack } from "../../ui/Columns";
import { PageBody, PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import * as design from "../../ui/Design";
import { ShaderLab } from "./lab";
import { ModelViewer } from "./viewer";

export function ShadersPage(): JSX.Element {
  return (
    <View class="flex-1 bg-background">
      <PageScroll top={0}>
        <PageBody>
          <PageIntro summary={t("shaders.summary")} />
          <Columns min={design.layout.listPane}>
            <Stack testID="shaders-lab-column">
              <ShaderLab />
            </Stack>
            <Stack testID="shaders-model-column">
              <ModelViewer />
            </Stack>
          </Columns>
        </PageBody>
      </PageScroll>
    </View>
  );
}
