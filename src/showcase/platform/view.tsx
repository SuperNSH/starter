import { keyboardFrame } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { PageBody, PageScroll, pageTop } from "../../ui/Layout";
import { PageHeading as Heading } from "../../ui/Text";
import { ClipboardCard } from "./clipboard";
import { DesktopSection } from "./desktop";
import { FilesSection } from "./files";
import { KeyboardCard } from "./keyboard";
import { LanguageCard } from "./i18n";
import { NotificationsCard } from "./notifications";
import { PickerCard } from "./picker";
import { SafeAreaCard } from "./safe_area";
import { SpeechCard } from "./speech";
import { TabBarCard } from "./tabbar";

export function PlatformPage(): JSX.Element {
  return (
    <PageScroll top={pageTop()} testID="platform-page-scroll">
      <PageBody style={{ paddingBottom: keyboardFrame().height + 24 }}>
        <Heading>{t("platform.title")}</Heading>
        <SafeAreaCard />
        <ClipboardCard />
        <PickerCard />
        <SpeechCard />
        <NotificationsCard />
        <FilesSection />
        <LanguageCard />
        <DesktopSection />
        <TabBarCard />
        <KeyboardCard />
      </PageBody>
    </PageScroll>
  );
}
