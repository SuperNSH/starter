import { View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { PageBody, PageScroll, pageBottom, pageTop } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { ShaderLab } from "./lab";
import { ModelViewer } from "./viewer";

export function ShadersPage(): JSX.Element {
  return (
    <View class="flex-1 bg-background">
      <PageScroll top={pageTop()}>
        <PageBody>
          <PageIntro heading={t("shaders.title")} summary={t("shaders.summary")} />
          <ShaderLab />
          <ModelViewer />
        </PageBody>
        <View style={{ height: pageBottom(0) }} />
      </PageScroll>
    </View>
  );
}
