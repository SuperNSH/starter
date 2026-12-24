import { HoverCard, Tooltip } from "nsh/base";
import { Text, View, signal, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button, focusRing } from "../../../ui/Button";
import { popupSurface, popupSurfaceProps } from "../../../ui/Popups";
import { sayOf, type Said } from "../said";
import { Caption, SaidLine, StatusLine } from "./common";
import { hoverReasonKey, popupNote } from "./reasons";
import * as design from "../../../ui/Design";
import { PopupGlass } from "../../../ui/LiquidGlass";

function Initials(props: { text: string; size: number }): JSX.Element {
  return (
    <View
      class="items-center justify-center bg-primary"
      style={{ width: props.size, height: props.size, borderRadius: props.size / 2 }}
    >
      <Text class="text-sm font-semibold text-primary-foreground">{props.text}</Text>
    </View>
  );
}

export function HoverSection(): JSX.Element {
  const open = signal(false);
  const following = signal(false);
  const status = signal<Said>(sayOf("overlays.status.closed"));
  return (
    <View class="flex-col gap-3">
      <View class="flex-row items-center gap-3">
        <HoverCard
          {...popupSurfaceProps()}
          open={open()}
          placement="bottom"
          align="start"
          offset={6}
          margin={design.space.popup.margin}
          openDelay={150}
          closeDelay={200}
          onOpenChange={(e) => {
            open.set(e.open);
            status.set(popupNote(e.open, hoverReasonKey(e.reason)));
          }}
          trigger={
            <View class="flex-row items-center gap-2">
              <View
                testID="hover-card-trigger"
                role="button"
                class="min-h-9 flex-row items-center rounded-full bg-accent px-3 py-2"
                hoverStyle={{ opacity: design.opacity.buttonHover }}
                activeStyle={{ backgroundColor: token("muted") }}
                focusVisibleStyle={focusRing()}
              >
                <Text class="text-sm font-medium text-accent-foreground">@mchen</Text>
              </View>
              <Initials text="MC" size={32} />
            </View>
          }
        >
          <PopupGlass />
          <View class="w-[280px] flex-col gap-3 p-4">
            <View class="flex-row items-center gap-3">
              <Initials text="MC" size={44} />
              <View class="flex-col gap-1">
                <Text class="text-base font-semibold text-popover-foreground">Mira Chen</Text>
                <Text class="text-xs text-muted-foreground">{t("overlays.hover.role")}</Text>
              </View>
            </View>
            <Text class="text-sm text-popover-foreground">{t("overlays.hover.bio")}</Text>
            <Button variant="primary" onPress={() => following.set(!following())}>
              {t("overlays.hover.follow")}
            </Button>
          </View>
        </HoverCard>
        <Text class="text-sm text-muted-foreground">{t("overlays.hover.mentioned")}</Text>
      </View>
      <Caption note="overlays.hover.note" />
      <SaidLine note={status} />
      <StatusLine>{following() ? t("overlays.hover.following") : t("overlays.hover.not_following")}</StatusLine>
    </View>
  );
}

export function TooltipSection(): JSX.Element {
  const shown = signal(false);
  const status = signal<Said>(sayOf("overlays.tooltip.hidden"));
  return (
    <View class="flex-col gap-3">
      <View class="flex-row flex-wrap items-center gap-3">
        <View
          testID="save-chip"
          class="min-h-9 flex-row items-center rounded-(--radius) bg-primary px-4 py-2 transition-colors active:opacity-85"
          tooltip={
            <Tooltip
              placement="top"
              open={shown()}
              startingStyle={{ opacity: 0 }}
              onOpenChange={(e) => {
                shown.set(e.open);
                status.set(sayOf(e.open ? "overlays.tooltip.shown" : "overlays.tooltip.hidden"));
              }}
            >
              <View class="max-w-[240px] rounded-lg border border-border px-3 py-1.5 shadow-lg" style={popupSurface()}>
                <PopupGlass radius={design.radius.control} />
                <Text class="text-xs text-popover-foreground">{t("overlays.tooltip.hint")}</Text>
              </View>
            </Tooltip>
          }
        >
          <Text class="text-sm font-medium text-primary-foreground">{t("overlays.save")}</Text>
        </View>
        <Button
          variant="outline"
          onPress={() => {
            const next = !shown();
            shown.set(next);
            status.set(sayOf(next ? "overlays.tooltip.shown" : "overlays.tooltip.hidden"));
          }}
        >
          {t("overlays.tooltip.toggle")}
        </Button>
      </View>
      <Caption note="overlays.tooltip.note" />
      <SaidLine note={status} />
    </View>
  );
}
