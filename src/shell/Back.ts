import { platform } from "nsh";
import { Application } from "nsh/desktop";
import { BackHandler } from "nsh/mobile";
import * as nav from "../store/nav";
import { armExit, closeWelcome, exitArmed, hideExitPrompt, showExitPrompt, welcomeOpen } from "../store/shell";
import { backStep } from "./backOrder";

export function installBack(): () => void {
  if (platform.os === "web") return () => {};
  return BackHandler.on("press", () => {
    if (welcomeOpen()) {
      closeWelcome();
      return true;
    }
    const step = backStep(nav.depth(), exitArmed());
    if (step === "popPage") {
      nav.pop();
      armExit(false);
      return true;
    }
    if (step === "askExit") showExitPrompt();
    return step !== "exit";
  });
}

export function exitApp(): void {
  armExit(true);
  hideExitPrompt();
  Application.quit();
}
