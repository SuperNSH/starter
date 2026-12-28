import { context, signal } from "nsh";
import type { Route } from "../app/routes";
import * as config from "./config";

export const SIDEBAR_DEFAULT_WIDTH = 232;
export const SIDEBAR_MIN_WIDTH = 180;
export const SIDEBAR_MAX_WIDTH = 420;

const width = signal(SIDEBAR_DEFAULT_WIDTH);

export function sidebarWidth(): number {
  return width();
}

export function setSidebarWidth(next: number): void {
  width.set(Math.max(SIDEBAR_MIN_WIDTH, Math.min(SIDEBAR_MAX_WIDTH, Math.round(next))));
}

export function resetSidebarWidth(): void {
  width.set(SIDEBAR_DEFAULT_WIDTH);
}

const open = signal(true);

export function sidebarOpen(): boolean {
  return open();
}

export function toggleSidebar(): void {
  open.update((value) => !value);
}

const rail = signal(false);

export function sidebarRail(): boolean {
  return rail();
}

export function toggleRail(): void {
  const next = !rail();
  rail.set(next);
  const stored = config.peek();
  if (stored.sidebarCollapsed !== next) config.save({ ...stored, sidebarCollapsed: next });
}

export function restoreRail(): void {
  rail.set(config.peek().sidebarCollapsed);
}

const palette = signal(false);

export function paletteOpen(): boolean {
  return palette();
}

export function openPalette(): void {
  palette.set(true);
}

export function closePalette(): void {
  palette.set(false);
}

const TOGGLE_CLICK_MS = 400;
let paletteBlurredAt = -Infinity;

export function blurPalette(): void {
  closePalette();
  paletteBlurredAt = Date.now();
}

export function paletteJustBlurred(): boolean {
  return Date.now() - paletteBlurredAt < TOGGLE_CLICK_MS;
}

const exitPrompt = signal(false);

export function exitPromptOpen(): boolean {
  return exitPrompt();
}

export function showExitPrompt(): void {
  exitPrompt.set(true);
}

export function hideExitPrompt(): void {
  exitPrompt.set(false);
}

const welcome = signal(false);

export function welcomeOpen(): boolean {
  return welcome();
}

export function openWelcome(): void {
  welcome.set(true);
}

export function closeWelcome(): void {
  welcome.set(false);
}

const armed = signal(false);

export function exitArmed(): boolean {
  return armed();
}

export function armExit(on: boolean): void {
  armed.set(on);
}

const requests = signal(0);

export function commandBarRequests(): number {
  return requests();
}

export function requestCommandBar(): void {
  requests.update((count) => count + 1);
}

const settingsWin = signal(false);

export function settingsWindowOpen(): boolean {
  return settingsWin();
}

export function openSettingsWindow(): void {
  settingsWin.set(true);
}

export function closeSettingsWindow(): void {
  settingsWin.set(false);
}

const settingsDialog = signal(false);

export function settingsModalOpen(): boolean {
  return settingsDialog();
}

export function openSettingsModal(): void {
  settingsDialog.set(true);
}

export function closeSettingsModal(): void {
  settingsDialog.set(false);
}

const settingsAt = signal<{ route: Route }>({ route: "settings" });

export function settingsTarget(): Route {
  return settingsAt().route;
}

export function setSettingsTarget(route: Route): void {
  settingsAt.set({ route });
}

export const SettingsContained = context(false);

let settingsBack: (() => boolean) | null = null;

export function onSettingsBack(step: () => boolean): () => void {
  settingsBack = step;
  return () => {
    if (settingsBack === step) settingsBack = null;
  };
}

export function backInSettings(): boolean {
  return settingsBack?.() ?? false;
}
