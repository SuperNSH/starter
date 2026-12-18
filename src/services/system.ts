let simulated = false;

export function useSimulatedForProcess(): void {
  simulated = true;
}

export function simulatedForProcess(): boolean {
  return simulated;
}
