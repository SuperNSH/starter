import { computed, effect, lifecycle as coreLifecycle, signal } from "nsh";
import { Crash } from "starter-native";
import { setPhase as setCrashPhase } from "./crash";

export type AppPhase = "starting" | "active" | "inactive" | "backgrounded";

export type AppEvent = "becameActive" | "resignedActive" | "enteredBackground";

export function phaseName(phase: AppPhase): string {
  switch (phase) {
    case "starting":
      return "Starting";
    case "active":
      return "Active";
    case "inactive":
      return "Inactive";
    case "backgrounded":
      return "Backgrounded";
  }
}

export function eventOf(lifecycle: "active" | "inactive" | "background"): AppEvent {
  switch (lifecycle) {
    case "active":
      return "becameActive";
    case "inactive":
      return "resignedActive";
    case "background":
      return "enteredBackground";
  }
}

export function transition(_phase: AppPhase, event: AppEvent): AppPhase {
  switch (event) {
    case "becameActive":
      return "active";
    case "resignedActive":
      return "inactive";
    case "enteredBackground":
      return "backgrounded";
  }
}

const watching = signal(false);

const phase = computed<AppPhase>(() => (watching() ? transition("starting", eventOf(coreLifecycle())) : "starting"));

export function currentPhase(): AppPhase {
  return phase();
}

export function watch(): void {
  watching.set(true);
  effect(() => setCrashPhase(phaseName(phase())));
}
