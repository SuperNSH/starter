//! Wavefront OBJ: a parser for the subset a low-poly model needs (`v`
//! and `f`, with `v/vt/vn` indexes, negative indexes and polygons fanned
//! into triangles), and the built-in models as OBJ text.

/// A triangle mesh: positions and counter-clockwise (outward) triangles.
#[derive(Clone, PartialEq, Debug)]
pub(crate) struct Mesh {
    pub vertices: Vec<[f32; 3]>,
    pub triangles: Vec<[usize; 3]>,
}

/// A cube, its faces as quads.
pub(crate) const CUBE: &str = "\
# cube: 8 vertices, 6 quads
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
";

/// A square pyramid, with `v//vn` style indexes on its sides.
pub(crate) const PYRAMID: &str = "\
# pyramid: a quad base and four sides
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
";

/// An icosahedron: 12 vertices on three golden rectangles.
pub(crate) const ICOSAHEDRON: &str = "\
# icosahedron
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
";

/// The built-in models, by name.
pub(crate) const MODELS: [(&str, &str); 3] = [
    ("Cube", CUBE),
    ("Icosahedron", ICOSAHEDRON),
    ("Pyramid", PYRAMID),
];

/// Parses OBJ text; an error names the line it stopped at.
pub(crate) fn parse(source: &str) -> Result<Mesh, String> {
    let mut mesh = Mesh {
        vertices: Vec::new(),
        triangles: Vec::new(),
    };
    for (n, line) in source.lines().enumerate() {
        let line = line.split('#').next().unwrap_or_default().trim();
        let mut words = line.split_whitespace();
        let fail = |what: &str| format!("line {}: {what}", n + 1);
        match words.next() {
            Some("v") => {
                let xyz: Vec<f32> = words
                    .take(3)
                    .map(|w| w.parse::<f32>().map_err(|_| fail("a vertex needs numbers")))
                    .collect::<Result<_, _>>()?;
                let [x, y, z] = xyz[..] else {
                    return Err(fail("a vertex needs three numbers"));
                };
                mesh.vertices.push([x, y, z]);
            }
            Some("f") => {
                let count = mesh.vertices.len() as i64;
                let corners: Vec<usize> = words
                    .map(|w| {
                        let index: i64 = w
                            .split('/')
                            .next()
                            .and_then(|i| i.parse().ok())
                            .ok_or_else(|| fail("a face needs vertex numbers"))?;
                        // 1-based; negative counts back from the last vertex.
                        let at = if index < 0 { count + index } else { index - 1 };
                        if (0..count).contains(&at) {
                            Ok(at as usize)
                        } else {
                            Err(fail("a face names a vertex that does not exist"))
                        }
                    })
                    .collect::<Result<_, _>>()?;
                if corners.len() < 3 {
                    return Err(fail("a face needs three corners"));
                }
                for i in 1..corners.len() - 1 {
                    mesh.triangles
                        .push([corners[0], corners[i], corners[i + 1]]);
                }
            }
            // Normals, texture coordinates, groups and materials are not
            // drawn: flat shading computes its own normals.
            _ => {}
        }
    }
    if mesh.triangles.is_empty() {
        return Err("no faces".to_owned());
    }
    Ok(mesh)
}

/// The mesh's extent along x, y and z (zero for no vertices).
pub(crate) fn extent(mesh: &Mesh) -> [f32; 3] {
    let mut lo = [f32::INFINITY; 3];
    let mut hi = [f32::NEG_INFINITY; 3];
    for v in &mesh.vertices {
        for ((lo, hi), x) in lo.iter_mut().zip(hi.iter_mut()).zip(v) {
            *lo = lo.min(*x);
            *hi = hi.max(*x);
        }
    }
    std::array::from_fn(|axis| (hi[axis] - lo[axis]).max(0.0))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_extent_spans_every_axis() {
        assert_eq!(extent(&parse(CUBE).unwrap()), [2.0, 2.0, 2.0]);
        assert_eq!(extent(&parse(PYRAMID).unwrap()), [2.0, 2.0, 2.0]);
        let empty = Mesh {
            vertices: Vec::new(),
            triangles: Vec::new(),
        };
        assert_eq!(extent(&empty), [0.0, 0.0, 0.0]);
    }

    fn sub(a: [f32; 3], b: [f32; 3]) -> [f32; 3] {
        [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
    }

    #[test]
    fn quads_fan_into_triangles() {
        let cube = parse(CUBE).expect("parses");
        assert_eq!(cube.vertices.len(), 8);
        assert_eq!(cube.triangles.len(), 12);
        assert_eq!(cube.triangles[0], [4, 5, 6]);
        assert_eq!(cube.triangles[1], [4, 6, 7]);
    }

    #[test]
    fn slashed_and_negative_indexes_resolve() {
        let mesh = parse("v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1/1/1 2//1 -1\n").expect("parses");
        assert_eq!(mesh.triangles, vec![[0, 1, 2]]);
    }

    #[test]
    fn bad_input_names_its_line() {
        assert_eq!(
            parse("v 0 0 0\nf 1 2 3\n").unwrap_err(),
            "line 2: a face names a vertex that does not exist"
        );
        assert_eq!(
            parse("v 0 x 0\n").unwrap_err(),
            "line 1: a vertex needs numbers"
        );
        assert_eq!(
            parse("v 0 0\n").unwrap_err(),
            "line 1: a vertex needs three numbers"
        );
        assert_eq!(parse("v 0 0 0\n").unwrap_err(), "no faces");
    }

    #[test]
    fn every_built_in_model_winds_outward() {
        for (name, source) in MODELS {
            let mesh = parse(source).expect(name);
            let n = mesh.vertices.len() as f32;
            let centroid = mesh.vertices.iter().fold([0.0; 3], |c, v| {
                [c[0] + v[0] / n, c[1] + v[1] / n, c[2] + v[2] / n]
            });
            for t in &mesh.triangles {
                let [a, b, c] = t.map(|i| mesh.vertices[i]);
                let (u, v) = (sub(b, a), sub(c, a));
                let normal = [
                    u[1] * v[2] - u[2] * v[1],
                    u[2] * v[0] - u[0] * v[2],
                    u[0] * v[1] - u[1] * v[0],
                ];
                let out = sub(a, centroid);
                let dot = normal[0] * out[0] + normal[1] * out[1] + normal[2] * out[2];
                assert!(dot > 0.0, "{name}: {t:?} faces inward");
            }
        }
    }
}
