import { batch, effect, signal, untracked } from "nsh";
import { Board, Rng, SIZES } from "./content";
import {
  Camera,
  Rect,
  Vec,
  centeredCam,
  camCenter,
  fitCam,
  fromCorners,
  panned,
  toWorld,
  toward,
  zoomedAt,
} from "../../store/viewport";

export const HOME_ZOOM = 0.64;
export const ZOOM_STEP = 1.25;
const FLIGHT_MS = 700;
const FRAME_MS = 16;
const ARROW_PAN = 80;

export type Tool = "pan" | "select";

interface Flight {
  from: Camera;
  to: Camera;
  elapsed: number;
}

export interface Stage {
  board: () => Board;
  rev: () => number;
  sizeIx: () => number;
  camera: () => Camera;
  view: () => Vec;
  selection: () => number[];
  band: () => Rect | null;
  tool: () => Tool;
  hud: () => boolean;
  flying: () => boolean;
  setHud: (on: boolean) => void;
  setTool: (tool: Tool) => void;
  setBand: (band: Rect | null) => void;
  resize: (size: Vec) => void;
  centerOn: (w: Vec) => void;
  zoomBy: (factor: number) => void;
  zoomAt: (at: Vec, factor: number) => void;
  panBy: (d: Vec) => void;
  reset: () => void;
  fit: () => void;
  setSize: (ix: number) => void;
  tap: (w: Vec, shift: boolean) => void;
  selectBand: (band: Rect, add: boolean) => void;
  moveSelection: (d: Vec) => void;
  deleteSelection: () => void;
  addAt: (w: Vec) => void;
  addCentered: () => void;
  renameSelected: (title: string) => void;
  flyToRandom: () => void;
  nextCluster: () => void;
  key: (key: string) => boolean;
}

export function createStage(): Stage {
  const board = signal(Board.generate(SIZES[1] ?? 5000));
  const rev = signal(0);
  const sizeIx = signal(1);
  const camera = signal<Camera>({ x: 0, y: 0, zoom: HOME_ZOOM });
  const view = signal<Vec>([0, 0]);
  const selection = signal<number[]>([]);
  const band = signal<Rect | null>(null);
  const tool = signal<Tool>("pan");
  const hud = signal(true);
  const flight = signal<Flight | null>(null);
  const rng = new Rng(BigInt(7));
  let cluster = 0;

  const touch = (): void => rev.set(rev() + 1);
  const mutate = (fn: () => void): void =>
    batch(() => {
      fn();
      touch();
    });

  effect(() => {
    if (!flight()) return;
    const id = setInterval(() => stepFlight(), FRAME_MS);
    return () => clearInterval(id);
  });

  const setCamera = (cam: Camera): void =>
    batch(() => {
      flight.set(null);
      camera.set(cam);
    });

  const stepFlight = (): void => {
    const f = untracked(() => flight());
    if (!f) return;
    f.elapsed += FRAME_MS;
    const t = f.elapsed / FLIGHT_MS;
    const size = untracked(() => view());
    batch(() => {
      if (t >= 1) {
        camera.set(f.to);
        flight.set(null);
      } else {
        camera.set(toward(f.from, f.to, t, size));
      }
    });
  };

  const flyTo = (to: Camera): void => {
    flight.set({ from: camera(), to, elapsed: 0 });
  };

  const zoomAt = (at: Vec, factor: number): void => setCamera(zoomedAt(camera(), at, factor));

  const zoomBy = (factor: number): void => {
    const v = view();
    zoomAt([v[0] / 2, v[1] / 2], factor);
  };

  const panBy = (d: Vec): void => setCamera(panned(camera(), d));

  const centerOn = (w: Vec): void => setCamera(centeredCam(w, camera().zoom, view()));

  const reset = (): void => flyTo(centeredCam([0, 0], HOME_ZOOM, view()));

  const fit = (): void => {
    const all = board().bounds();
    if (all) flyTo(fitCam(all, view(), 32));
  };

  const resize = (size: Vec): void => {
    const old = untracked(() => view());
    if (old[0] === size[0] && old[1] === size[1]) return;
    const cam = camera();
    const c = camCenter(cam, old);
    batch(() => {
      view.set(size);
      camera.set(centeredCam(c, cam.zoom, size));
    });
  };

  const setSize = (ix: number): void => {
    if (sizeIx() === ix) return;
    const v = view();
    batch(() => {
      sizeIx.set(ix);
      board.set(Board.generate(SIZES[ix] ?? 5000));
      touch();
      selection.set([]);
      cluster = 0;
      setCamera(centeredCam([0, 0], HOME_ZOOM, v));
    });
  };

  const tap = (w: Vec, shift: boolean): void => {
    const hit = board().hit(w);
    const sel = selection();
    let next: number[];
    if (hit !== null && shift) {
      const at = sel.indexOf(hit);
      next = at >= 0 ? sel.filter((_, i) => i !== at) : [...sel, hit];
    } else if (hit !== null) {
      next = [hit];
    } else if (shift) {
      next = sel;
    } else {
      next = [];
    }
    selection.set(next);
  };

  const selectBand = (b: Rect, add: boolean): void => {
    const cam = camera();
    const world = fromCorners(toWorld(cam, [b.x, b.y]), toWorld(cam, [b.x + b.w, b.y + b.h]));
    const found = board().within(world);
    const base = add ? selection() : [];
    const had = new Set(base);
    const extra = found.filter((id) => {
      if (had.has(id)) return false;
      had.add(id);
      return true;
    });
    selection.set([...base, ...extra]);
  };

  const moveSelection = (d: Vec): void => {
    const z = camera().zoom;
    const ids = selection();
    mutate(() => {
      for (const id of ids) board().translate(id, [d[0] / z, d[1] / z]);
    });
  };

  const deleteSelection = (): void => {
    const ids = selection();
    if (ids.length === 0) return;
    batch(() => {
      mutate(() => board().delete(ids));
      selection.set([]);
    });
  };

  const addAt = (w: Vec): void => {
    let id = 0;
    batch(() => {
      mutate(() => {
        id = board().add(w);
      });
      selection.set([id]);
    });
  };

  const addCentered = (): void => addAt(camCenter(camera(), view()));

  const renameSelected = (title: string): void => {
    const ids = selection();
    const [only] = ids;
    if (ids.length === 1 && only !== undefined) mutate(() => board().rename(only, title));
  };

  const flyToRandom = (): void => {
    const count = board().length;
    if (count === 0) return;
    const nth = rng.below(count);
    const target = board().nthLive(nth);
    if (target) {
      const c: Vec = [target.x + target.w / 2, target.y + target.h / 2];
      flyTo(centeredCam(c, HOME_ZOOM, view()));
    }
  };

  const nextCluster = (): void => {
    const b = board();
    const n = b.clusters.length;
    let found: Rect | undefined;
    for (let i = 0; i < n && !found; i++) {
      const at = cluster % n;
      cluster = at + 1;
      found = b.clusterBounds(at);
    }
    if (found) flyTo(fitCam(found, view(), 48));
  };

  const key = (k: string): boolean => {
    switch (k) {
      case "+":
      case "=":
        zoomBy(ZOOM_STEP);
        break;
      case "-":
      case "_":
        zoomBy(1 / ZOOM_STEP);
        break;
      case "0":
        reset();
        break;
      case "f":
        fit();
        break;
      case "ArrowLeft":
        panBy([ARROW_PAN, 0]);
        break;
      case "ArrowRight":
        panBy([-ARROW_PAN, 0]);
        break;
      case "ArrowUp":
        panBy([0, ARROW_PAN]);
        break;
      case "ArrowDown":
        panBy([0, -ARROW_PAN]);
        break;
      case "Delete":
      case "Backspace":
        deleteSelection();
        break;
      case "Escape":
        selection.set([]);
        break;
      default:
        return false;
    }
    return true;
  };

  return {
    board: () => board(),
    rev: () => rev(),
    sizeIx: () => sizeIx(),
    camera: () => camera(),
    view: () => view(),
    selection: () => selection(),
    band: () => band(),
    tool: () => tool(),
    hud: () => hud(),
    flying: () => flight() !== null,
    setHud: (on) => hud.set(on),
    setTool: (t) => tool.set(t),
    setBand: (b) => band.set(b),
    resize,
    centerOn,
    zoomBy,
    zoomAt,
    panBy,
    reset,
    fit,
    setSize,
    tap,
    selectBand,
    moveSelection,
    deleteSelection,
    addAt,
    addCentered,
    renameSelected,
    flyToRandom,
    nextCluster,
    key,
  };
}

