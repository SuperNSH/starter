import { Image, linkedSignal, platform, Text, token, View } from "nsh";
import type { Accessor, ImageStyle, JSX } from "nsh";
import { t } from "nsh/i18n";
import { focusRing } from "../GlassButton";
import { BACK, CHEVRON_RIGHT, svgUri } from "../Icons";
import { withAlpha } from "../Tokens";
import { dayTitle, monthTitle, parseIso, shiftMonth, todayIso, weekdayNames, weeks } from "./dates";
import type { MonthOf } from "./dates";

export function dayCell(): number {
  return platform.desktop ? 36 : 44;
}

function child(testID: string | undefined, part: string): string | undefined {
  return testID ? `${testID}-${part}` : undefined;
}

interface ChevronProps {
  svg: string;
  name: string;
  onPress: () => void;
  testID?: string;
}

function Chevron(props: ChevronProps): JSX.Element {
  const side = () => (platform.desktop ? 18 : 22);
  return (
    <View
      accessible
      role="button"
      accessibilityLabel={props.name}
      testID={props.testID}
      onPress={props.onPress}
      class="items-center justify-center rounded-full"
      style={{ width: dayCell(), height: dayCell(), borderRadius: dayCell() / 2 }}
      hoverStyle={{ backgroundColor: withAlpha(token("foreground"), 0.08) }}
      activeStyle={{ opacity: 0.6 }}
      focusVisibleStyle={focusRing()}
    >
      <Image src={svgUri(props.svg)} style={{ width: side(), height: side(), tintColor: token("primary") } as ImageStyle} />
    </View>
  );
}

interface DayProps {
  iso: string | null;
  selected: boolean;
  today: boolean;
  onPick: (iso: string) => void;
  testID?: string;
}

function DayButton(props: DayProps): JSX.Element {
  const ink = () => (props.selected ? token("primary-foreground") : token("foreground"));
  return (
    <If when={props.iso !== null} else={<View style={{ width: dayCell(), height: dayCell() }} />}>
      {() => (
        <View
          accessible
          role="button"
          testID={props.testID}
          accessibilityLabel={dayTitle(props.iso ?? "")}
          accessibilityState={{ selected: props.selected }}
          onPress={() => props.onPick(props.iso ?? "")}
          class="items-center justify-center"
          style={{ width: dayCell(), height: dayCell(), borderRadius: dayCell() / 2, borderWidth: props.today && !props.selected ? 1 : 0, borderColor: token("primary"), backgroundColor: props.selected ? token("primary") : "transparent" }}
          hoverStyle={props.selected ? undefined : { backgroundColor: withAlpha(token("foreground"), 0.08) }}
          focusVisibleStyle={focusRing()}
        >
          <Text style={{ fontSize: platform.desktop ? 15 : 20, fontWeight: props.selected || props.today ? 600 : 400, color: ink() }}>
            {String(parseIso(props.iso)?.day ?? "")}
          </Text>
        </View>
      )}
    </If>
  );
}

export interface MonthCalendarProps {
  value: Accessor<string | null>;
  onPick: (iso: string) => void;
  testID?: string;
}

export function MonthCalendar(props: MonthCalendarProps): JSX.Element {
  const shown = linkedSignal<MonthOf>(() => {
    const day = parseIso(props.value()) ?? parseIso(todayIso());
    return { year: day?.year ?? 1970, month: day?.month ?? 1 };
  });
  const today = todayIso();
  return (
    <View testID={props.testID} class="flex-col" style={{ width: dayCell() * 7, gap: 4 }}>
      <View class="flex-row items-center" style={{ height: dayCell() }}>
        <Text testID={child(props.testID, "title")} style={{ flex: 1, paddingLeft: 8, fontSize: platform.desktop ? 15 : 17, fontWeight: 600, color: token("foreground") }}>
          {monthTitle(shown())}
        </Text>
        <Chevron svg={BACK} name={t("ui.pickers.previous_month")} onPress={() => shown.set(shiftMonth(shown(), -1))} testID={child(props.testID, "previous")} />
        <Chevron svg={CHEVRON_RIGHT} name={t("ui.pickers.next_month")} onPress={() => shown.set(shiftMonth(shown(), 1))} testID={child(props.testID, "next")} />
      </View>
      <View class="flex-row">
        <Each of={weekdayNames()} key="index">
          {(name) => (
            <Text style={{ width: dayCell(), textAlign: "center", fontSize: platform.desktop ? 11 : 13, fontWeight: 600, color: token("muted-foreground") }}>{name()}</Text>
          )}
        </Each>
      </View>
      <Each of={weeks(shown())} key="index">
        {(week) => (
          <View class="flex-row">
            <Each of={week()} key="index">
              {(iso) => (
                <DayButton
                  iso={iso()}
                  selected={iso() !== null && iso() === props.value()}
                  today={iso() === today}
                  onPick={props.onPick}
                  testID={iso() === null ? undefined : child(props.testID, `day-${iso()}`)}
                />
              )}
            </Each>
          </View>
        )}
      </Each>
    </View>
  );
}
