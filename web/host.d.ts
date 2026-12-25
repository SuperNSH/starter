export function bendAt(x: number, y: number, width: number, height: number, radii: readonly number[], edge: number): { x: number; y: number };
export function createHost(player: { registerComponent(name: string, factory: () => unknown): void }): { call(name: string): never };
