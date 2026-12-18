import { signal } from "nsh";
import { t } from "nsh/i18n";
import { PageBody, PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { CalmMotion } from "./calm";
import { Composites } from "./composite";
import { DropReorder } from "./drag";
import { CollapsingHeader } from "./header";
import { Scrubber } from "./scrub";
import { SharedCard } from "./shared_card";
import { SpringTween } from "./springs";
import { RouteFlip } from "./transitions";
import { LayoutReorder } from "./reorder";
import { SwipeRows } from "./swipe";
import { PinchRotate } from "./transform";

export function MotionPage() {
  const calm = signal(false);
  return (
    <PageScroll
      top={0}
      testID="motion-page-scroll"
      class="bg-background"
      style={{ paddingLeft: "env(safe-area-inset-left)", paddingRight: "env(safe-area-inset-right)" }}
    >
      <PageBody>
        <PageIntro heading={t("motion.title")} summary={t("motion.summary")} />
        <CalmMotion calm={calm} />
        <SpringTween calm={calm} />
        <Composites calm={calm} />
        <RouteFlip />
        <LayoutReorder />
        <SwipeRows />
        <PinchRotate />
        <CollapsingHeader />
        <Scrubber />
        <DropReorder />
        <SharedCard />
      </PageBody>
    </PageScroll>
  );
}
