import { LayoutAnimation, Text, View, signal, token } from "nsh";
import type { LayoutAnimationAnimation, LayoutAnimationConfig } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { TabBar } from "../../ui/Tabs";
import { ApiLine, MotionSection, StatusLine, said } from "./parts";
import type { Said } from "./parts";
import * as design from "../../ui/Design";

const FITTED: LayoutAnimationAnimation = { type: "spring", springDamping: 0.7 };
const PRESETS: LayoutAnimationConfig[] = [
  { duration: 420, create: FITTED, update: FITTED, delete: FITTED },
  LayoutAnimation.Presets.easeInEaseOut,
  LayoutAnimation.Presets.linear,
];
const TILE_TOKENS = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;

function orderLine(items: number[]): string {
  return items.join(" · ");
}

function shuffle(items: number[]): number[] {
  const out = items.slice();
  for (let i = out.length - 1; i >= 1; i--) {
    const j = (i * 7 + 3) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function Tile(props: { id: number }) {
  return (
    <View
      class="items-center justify-center rounded-lg"
      style={{ width: 44, height: 44, backgroundColor: token(TILE_TOKENS[props.id - 1]) }}
    >
      <Text class="font-semibold text-card-foreground" style={{ fontSize: design.demo.text.row }}>
        {String(props.id)}
      </Text>
    </View>
  );
}

export function LayoutReorder() {
  const items = signal<number[]>([1, 2, 3, 4, 5]);
  const preset = signal(0);
  const status = signal<Said>(said(() => t("motion.status.idle")));
  const reverse = () => {
    LayoutAnimation.configureNext(PRESETS[preset()]);
    const list = items().slice().reverse();
    items.set(list);
    status.set(said(() => t("motion.layout.reversed", { order: orderLine(list) })));
  };
  const shuffleNow = () => {
    LayoutAnimation.configureNext(PRESETS[preset()]);
    const list = shuffle(items());
    items.set(list);
    status.set(said(() => t("motion.layout.shuffled", { order: orderLine(list) })));
  };
  return (
    <MotionSection title={t("motion.layout.title")} subtitle={t("motion.layout.subtitle")}>
      <View class="flex-col gap-3">
        <TabBar
          selected={preset}
          labels={[t("motion.layout.spring"), t("motion.layout.ease"), t("motion.layout.linear")]}
          onSelect={(at) => preset.set(at)}
        />
        <View class="flex-row flex-wrap gap-2">
          <Each of={items()} key={(id) => id}>
            {(id) => <Tile id={id()} />}
          </Each>
        </View>
        <View class="flex-row gap-2">
          <Button variant="secondary" size="small" name="Reverse" onPress={reverse}>
            {t("motion.layout.reverse")}
          </Button>
          <Button variant="secondary" size="small" name="Shuffle" onPress={shuffleNow}>
            {t("motion.layout.shuffle")}
          </Button>
        </View>
        <StatusLine testId="layout-status" status={status} />
        <ApiLine label={t("motion.layout.api")} api="animate_layout" />
      </View>
    </MotionSection>
  );
}
