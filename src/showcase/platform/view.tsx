import { keyboardFrame } from "nsh";
import type { JSX } from "nsh";
import { PageBody, PageScroll, pageBottom } from "../../ui/Layout";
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
import * as design from "../../ui/Design";

export function PlatformPage(): JSX.Element {
  return (
    <PageScroll top={0} testID="platform-page-scroll">
      <PageBody style={{ paddingBottom: pageBottom(design.space.page.bottom + keyboardFrame().height) }}>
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
