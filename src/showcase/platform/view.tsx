import { keyboardFrame } from "nsh";
import { Lane, Lanes } from "../../ui/Columns";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { PageBody, PageScroll, pageBottom } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { ClipboardCard } from "./clipboard";
import { DesktopSection } from "./desktop";
import { FilesSection } from "./files";
import { KeyboardCard } from "./keyboard";
import { LanguageCard } from "./i18n";
import { NotificationsCard } from "./notifications";
import { PickerCard } from "./picker";
import { SafeAreaCard } from "./safe_area";
import { SpeechCard } from "./speech";
import * as design from "../../ui/Design";

export function PlatformPage(): JSX.Element {
  return (
    <PageScroll top={0} testID="platform-page-scroll">
      <PageBody style={{ paddingBottom: pageBottom(design.space.xl + keyboardFrame().height) }}>
        <PageIntro summary={t("platform.page_summary")} />
        <Lanes>
          <Lane>
            <NotificationsCard />
            <FilesSection />
            <KeyboardCard />
          </Lane>
          <Lane>
            <SafeAreaCard />
            <ClipboardCard />
            <PickerCard />
          </Lane>
          <Lane>
            <LanguageCard />
            <SpeechCard />
            <DesktopSection />
          </Lane>
        </Lanes>
      </PageBody>
    </PageScroll>
  );
}
