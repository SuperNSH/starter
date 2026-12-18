export interface Mesh {
  vertices: [number, number, number][];
  triangles: [number, number, number][];
}

export type Parsed = { ok: true; mesh: Mesh } | { ok: false; error: string };

export const CUBE = `# cube: 8 vertices, 6 quads
v -1 -1 -1
v 1 -1 -1
v 1 1 -1
v -1 1 -1
v -1 -1 1
v 1 -1 1
v 1 1 1
v -1 1 1
f 5 6 7 8
f 1 4 3 2
f 2 3 7 6
f 1 5 8 4
f 4 8 7 3
f 1 2 6 5
`;

export const PYRAMID = `# pyramid: a quad base and four sides
v -1 -1 -1
v 1 -1 -1
v 1 -1 1
v -1 -1 1
v 0 1 0
vn 0 1 0
f 1 2 3 4
f 4//1 3//1 5//1
f 3//1 2//1 5//1
f 2//1 1//1 5//1
f 1//1 4//1 5//1
`;

export const ICOSAHEDRON = `# icosahedron
v -1 1.618034 0
v 1 1.618034 0
v -1 -1.618034 0
v 1 -1.618034 0
v 0 -1 1.618034
v 0 1 1.618034
v 0 -1 -1.618034
v 0 1 -1.618034
v 1.618034 0 -1
v 1.618034 0 1
v -1.618034 0 -1
v -1.618034 0 1
f 1 12 6
f 1 6 2
f 1 2 8
f 1 8 11
f 1 11 12
f 2 6 10
f 6 12 5
f 12 11 3
f 11 8 7
f 8 2 9
f 4 10 5
f 4 5 3
f 4 3 7
f 4 7 9
f 4 9 10
f 5 10 6
f 3 5 12
f 7 3 11
f 9 7 8
f 10 9 2
`;

export const MODELS: [string, string][] = [
  ["Cube", CUBE],
  ["Icosahedron", ICOSAHEDRON],
  ["Pyramid", PYRAMID],
];

export function parse(source: string): Parsed {
  const vertices: [number, number, number][] = [];
  const triangles: [number, number, number][] = [];
  const lines = source.split("\n");
  for (let n = 0; n < lines.length; n++) {
    const line = (lines[n] ?? "").split("#")[0]?.trim() ?? "";
    const words = line.split(/\s+/).filter((w) => w !== "");
    const fail = (what: string): Parsed => ({ ok: false, error: "line " + (n + 1) + ": " + what });
    const head = words[0];
    if (head === "v") {
      const xyz: number[] = [];
      for (const w of words.slice(1, 4)) {
        const value = Number(w);
        if (w === "" || Number.isNaN(value)) return fail("a vertex needs numbers");
        xyz.push(value);
      }
      if (xyz.length !== 3) return fail("a vertex needs three numbers");
      vertices.push([xyz[0] ?? 0, xyz[1] ?? 0, xyz[2] ?? 0]);
    } else if (head === "f") {
      const count = vertices.length;
      const corners: number[] = [];
      for (const w of words.slice(1)) {
        const index = Number.parseInt(w.split("/")[0] ?? "", 10);
        if (Number.isNaN(index)) return fail("a face needs vertex numbers");
        const at = index < 0 ? count + index : index - 1;
        if (at < 0 || at >= count) return fail("a face names a vertex that does not exist");
        corners.push(at);
      }
      if (corners.length < 3) return fail("a face needs three corners");
      for (let i = 1; i < corners.length - 1; i++) {
        triangles.push([corners[0] ?? 0, corners[i] ?? 0, corners[i + 1] ?? 0]);
      }
    }
  }
  if (triangles.length === 0) return { ok: false, error: "no faces" };
  return { ok: true, mesh: { vertices, triangles } };
}

export function extent(mesh: Mesh): [number, number, number] {
  if (mesh.vertices.length === 0) return [0, 0, 0];
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const v of mesh.vertices) {
    for (let axis = 0; axis < 3; axis++) {
      lo[axis] = Math.min(lo[axis] ?? Infinity, v[axis] ?? 0);
      hi[axis] = Math.max(hi[axis] ?? -Infinity, v[axis] ?? 0);
    }
  }
  return [0, 1, 2].map((axis) => Math.max((hi[axis] ?? 0) - (lo[axis] ?? 0), 0)) as [number, number, number];
}
