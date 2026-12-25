import { View, platform, signal } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { AvatarImage } from "../../../ui/Avatar";
import { Button } from "../../../ui/Button";
import { HoverCardOf, TooltipOf } from "../../../ui/Popups";
import { Body, Caption as SmallText, Muted, RowLabel, SectionTitle } from "../../../ui/Text";
import { readSaid, sayOf, sayWith, type Said } from "../said";
import { Caption, Readout, Row, SaidLine, StatusLine, commandKey } from "./common";
import { hoverReasonKey, popupNote } from "./reasons";

export function HoverSection(): JSX.Element {
  const following = signal(false);
  const status = signal<Said>(sayOf("overlays.status.closed"));
  return (
    <View class="flex-col gap-3">
      <View class="flex-row items-center gap-3">
        <HoverCardOf
          placement="bottom"
          align="start"
          openDelay={150}
          closeDelay={200}
          onOpenChange={(open, reason) => status.set(popupNote(open, hoverReasonKey(reason)))}
          trigger={
            <View testID="hover-card-trigger" accessible role={platform.desktop ? undefined : "button"} accessibilityLabel="@mchen" class="flex-row items-center gap-2">
              <AvatarImage src={null} name="Mira Chen" size={32} />
              <RowLabel>@mchen</RowLabel>
            </View>
          }
        >
          <View class="w-[280px] flex-col gap-3 p-4">
            <View class="flex-row items-center gap-3">
              <AvatarImage src={null} name="Mira Chen" size={44} />
              <View class="flex-col gap-1">
                <SectionTitle class="text-popover-foreground">Mira Chen</SectionTitle>
                <SmallText>{t("overlays.hover.role")}</SmallText>
              </View>
            </View>
            <Body class="text-popover-foreground">{t("overlays.hover.bio")}</Body>
            <Button variant={following() ? "outline" : "primary"} onPress={() => following.set(!following())}>
              {following() ? t("overlays.hover.unfollow") : t("overlays.hover.follow")}
            </Button>
          </View>
        </HoverCardOf>
        <Muted>{t("overlays.hover.mentioned")}</Muted>
      </View>
      <Caption note="overlays.hover.note" />
      <Row>
        <SaidLine note={status} />
        <StatusLine>{following() ? t("overlays.hover.following") : t("overlays.hover.not_following")}</StatusLine>
      </Row>
    </View>
  );
}

export function TooltipSection(): JSX.Element {
  const shown = signal(false);
  const saves = signal(0);
  const status = signal<Said>(sayOf("overlays.tooltip.hidden"));
  const show = (next: boolean) => {
    shown.set(next);
    status.set(sayOf(next ? "overlays.tooltip.shown" : "overlays.tooltip.hidden"));
  };
  return (
    <View class="flex-col gap-3">
      <Row>
        <Button
          testID="save-chip"
          variant="primary"
          onPress={() => saves.set(saves() + 1)}
          tooltip={
            <TooltipOf placement="top" open={shown} onOpenChange={show}>
              {t("overlays.tooltip.hint", { keys: commandKey("S") })}
            </TooltipOf>
          }
        >
          {t("overlays.save")}
        </Button>
        <Button variant="outline" onPress={() => show(!shown())}>
          {t("overlays.tooltip.toggle")}
        </Button>
        <Readout>
          <SaidLine note={status} />
          <StatusLine>{readSaid(sayWith("overlays.tooltip.saves", String(saves())))}</StatusLine>
        </Readout>
      </Row>
      <Caption note="overlays.tooltip.note" />
    </View>
  );
}
