import { Image, linkedSignal, signal, Text, token, View } from "nsh";
import type { Accessor, ImageStyle, JSX } from "nsh";
import { t } from "nsh/i18n";
import { BACK, CHEVRON_DOWN, CHEVRON_RIGHT, CHEVRON_UP, svgUri } from "../Icons";
import { disabledDim, focusRing, hoverDim, hoverWash, pressDim, pressWash } from "../State";
import { dayTitle, monthNames, monthTitle, parseIso, shiftMonth, todayIso, weekdayNames, weeks } from "./dates";
import type { MonthOf } from "./dates";
import { WheelColumn, WheelPair } from "./Wheel";
import * as design from "../Design";

export function dayCell(): number {
  return design.sized(design.height.cell);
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
  const side = () => design.sized(design.icon.control);
  return (
    <View
      accessible
      role="button"
      accessibilityLabel={props.name}
      testID={props.testID}
      onPress={props.onPress}
      class="items-center justify-center rounded-full"
      style={{ width: dayCell(), height: dayCell(), borderRadius: dayCell() / 2 }}
      hoverStyle={hoverWash()}
      activeStyle={pressWash()}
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
  disabled: boolean;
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
          accessibilityState={{ selected: props.selected, disabled: props.disabled }}
          onPress={() => {
            if (!props.disabled) props.onPick(props.iso ?? "");
          }}
          class="items-center justify-center"
          style={{ width: dayCell(), height: dayCell(), borderRadius: dayCell() / 2, borderWidth: props.today && !props.selected ? design.border.hairline : 0, borderColor: token("primary"), backgroundColor: props.selected ? token("primary") : "transparent", ...(props.disabled ? disabledDim() : {}) }}
          hoverStyle={props.disabled ? {} : props.selected ? hoverDim() : hoverWash()}
          activeStyle={props.disabled ? {} : props.selected ? pressDim() : pressWash()}
          focusVisibleStyle={focusRing()}
        >
          <Text style={{ fontSize: design.sized(design.font.control), fontWeight: design.weight.regular, color: ink() }}>
            {String(parseIso(props.iso)?.day ?? "")}
          </Text>
        </View>
      )}
    </If>
  );
}

const FIRST_YEAR = 1900;
const LAST_YEAR = 2100;
const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, at) => String(FIRST_YEAR + at));
const GRID_ROWS = 6;

interface MonthTitleProps {
  shown: MonthOf;
  choosing: boolean;
  onPress: () => void;
  testID?: string;
}

function MonthTitle(props: MonthTitleProps): JSX.Element {
  const side = () => design.sized(design.icon.mark);
  return (
    <View
      accessible
      role="button"
      testID={props.testID}
      accessibilityLabel={t("ui.pickers.choose_month")}
      accessibilityValue={{ text: monthTitle(props.shown) }}
      accessibilityState={{ expanded: props.choosing }}
      onPress={props.onPress}
      class="flex-row items-center"
      style={{ height: dayCell(), paddingHorizontal: design.space.sm, gap: design.space.xs, borderRadius: design.radius.control }}
      hoverStyle={hoverWash()}
      activeStyle={pressWash()}
      focusVisibleStyle={focusRing()}
    >
      <Text style={{ fontSize: design.font.heading, fontWeight: design.weight.semibold, color: token("foreground") }}>{monthTitle(props.shown)}</Text>
      <Image src={svgUri(props.choosing ? CHEVRON_UP : CHEVRON_DOWN)} style={{ width: side(), height: side(), tintColor: token("primary") } as ImageStyle} />
    </View>
  );
}

interface MonthWheelsProps {
  shown: MonthOf;
  onPick: (next: MonthOf) => void;
  testID?: string;
}

function MonthWheels(props: MonthWheelsProps): JSX.Element {
  return (
    <View class="flex-col justify-center" style={{ height: dayCell() * GRID_ROWS }}>
      <WheelPair>
        <WheelColumn
          labels={monthNames()}
          value={props.shown.month - 1}
          width={design.sized(design.layout.wheelMonth)}
          onPick={(at) => props.onPick({ year: props.shown.year, month: at + 1 })}
          name={(month) => month}
          testID={child(props.testID, "month")}
        />
        <WheelColumn
          labels={YEARS}
          value={props.shown.year - FIRST_YEAR}
          width={design.sized(design.layout.wheelYear)}
          onPick={(at) => props.onPick({ year: FIRST_YEAR + at, month: props.shown.month })}
          name={(year) => year}
          testID={child(props.testID, "year")}
        />
      </WheelPair>
    </View>
  );
}

export interface MonthCalendarProps {
  value: Accessor<string | null>;
  onPick: (iso: string) => void;
  isDisabled?: (iso: string) => boolean;
  testID?: string;
}

export function MonthCalendar(props: MonthCalendarProps): JSX.Element {
  const shown = linkedSignal<MonthOf>(() => {
    const day = parseIso(props.value()) ?? parseIso(todayIso());
    return { year: day?.year ?? 1970, month: day?.month ?? 1 };
  });
  const choosing = signal(false);
  const today = todayIso();
  return (
    <View testID={props.testID} class="flex-col" style={{ width: dayCell() * 7, gap: design.space.xs }}>
      <View class="flex-row items-center" style={{ height: dayCell() }}>
        <MonthTitle shown={shown()} choosing={choosing()} onPress={() => choosing.set(!choosing())} testID={child(props.testID, "title")} />
        <View class="flex-1" />
        <If when={!choosing()}>
          <Chevron svg={BACK} name={t("ui.pickers.previous_month")} onPress={() => shown.set(shiftMonth(shown(), -1))} testID={child(props.testID, "previous")} />
          <Chevron svg={CHEVRON_RIGHT} name={t("ui.pickers.next_month")} onPress={() => shown.set(shiftMonth(shown(), 1))} testID={child(props.testID, "next")} />
        </If>
      </View>
      <If when={!choosing()} else={<MonthWheels shown={shown()} onPick={(next) => shown.set(next)} testID={props.testID} />}>
        <View class="flex-row">
          <Each of={weekdayNames()} key="index">
            {(name) => (
              <Text style={{ width: dayCell(), textAlign: "center", fontSize: design.font.caption, fontWeight: design.weight.semibold, color: token("muted-foreground") }}>{name()}</Text>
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
                    disabled={iso() !== null && (props.isDisabled?.(iso() ?? "") ?? false)}
                    onPick={props.onPick}
                    testID={iso() === null ? undefined : child(props.testID, `day-${iso()}`)}
                  />
                )}
              </Each>
            </View>
          )}
        </Each>
      </If>
    </View>
  );
}
