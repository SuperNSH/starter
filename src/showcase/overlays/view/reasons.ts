import type { Placement } from "nsh";
import type { OpenChangeReason } from "nsh/base";
import type { TranslationKey } from "nsh/i18n";
import { sayKeyed, type Said } from "../said";

export function sideKey(side: Placement): TranslationKey {
  switch (side) {
    case "bottom":
      return "overlays.side.bottom";
    case "top":
      return "overlays.side.top";
    case "left":
      return "overlays.side.left";
    case "right":
      return "overlays.side.right";
  }
}

export function sheetReasonKey(reason: OpenChangeReason): TranslationKey {
  switch (reason) {
    case "triggerPress":
      return "overlays.reason.trigger";
    case "pressOutside":
      return "overlays.reason.press_outside";
    case "backdropPress":
      return "overlays.reason.scrim";
    case "swipe":
      return "overlays.reason.swipe";
    case "cancel":
      return "overlays.reason.escape";
    case "select":
      return "overlays.reason.choice";
    default:
      return "overlays.reason.other";
  }
}

export function popupReasonKey(reason: OpenChangeReason): TranslationKey {
  switch (reason) {
    case "triggerPress":
      return "overlays.reason.trigger";
    case "pressOutside":
      return "overlays.reason.press_outside";
    case "backdropPress":
      return "overlays.reason.scrim";
    case "cancel":
      return "overlays.reason.escape";
    case "select":
      return "overlays.reason.choice";
    case "hover":
      return "overlays.reason.hover";
    case "focus":
      return "overlays.reason.focus";
    case "longPress":
      return "overlays.reason.long_press";
    case "contextMenu":
      return "overlays.reason.context_menu";
    default:
      return "overlays.reason.app";
  }
}

export function hoverReasonKey(reason: OpenChangeReason): TranslationKey {
  switch (reason) {
    case "hover":
      return "overlays.reason.hover";
    case "focus":
      return "overlays.reason.focus";
    case "triggerPress":
      return "overlays.reason.tap";
    default:
      return "overlays.reason.dismiss";
  }
}

export function popupNote(open: boolean, why: TranslationKey): Said {
  return sayKeyed(open ? "overlays.popup.opened" : "overlays.popup.closed", why);
}
