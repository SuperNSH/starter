//! The model viewer's CPU pipeline: an orbit camera, perspective
//! projection to the canvas, back-face culling, flat Lambert shading and
//! a painter's sort (far faces first).

use super::obj::Mesh;

type V3 = [f32; 3];

fn sub(a: V3, b: V3) -> V3 {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

fn dot(a: V3, b: V3) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

fn cross(a: V3, b: V3) -> V3 {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}

fn normalize(a: V3) -> V3 {
    let l = dot(a, a).sqrt().max(1e-6);
    [a[0] / l, a[1] / l, a[2] / l]
}

/// Where the camera is: angles around the model (radians) and distance
/// from its center, in model radii.
#[derive(Clone, Copy, PartialEq, Debug)]
pub(crate) struct Camera {
    pub yaw: f32,
    pub pitch: f32,
    pub distance: f32,
}

/// How far up or down the camera may tilt: short of the poles, where the
/// view's up direction would flip.
pub(crate) const PITCH_LIMIT: f32 = 1.45;

impl Camera {
    fn eye(&self) -> V3 {
        let (cp, sp) = (self.pitch.cos(), self.pitch.sin());
        [
            self.distance * cp * self.yaw.sin(),
            self.distance * sp,
            self.distance * cp * self.yaw.cos(),
        ]
    }
}

/// One triangle on the canvas: its corners, its light (0..1), its depth
/// and whether it faces the camera.
#[derive(Clone, Copy, PartialEq, Debug)]
pub(crate) struct Face {
    pub points: [(f32, f32); 3],
    pub light: f32,
    pub depth: f32,
    pub front: bool,
}

/// The mesh centered on the origin and scaled to radius 1.
pub(crate) fn normalized(mesh: &Mesh) -> Vec<V3> {
    let n = mesh.vertices.len().max(1) as f32;
    let c = mesh.vertices.iter().fold([0.0; 3], |c, v| {
        [c[0] + v[0] / n, c[1] + v[1] / n, c[2] + v[2] / n]
    });
    let r = mesh
        .vertices
        .iter()
        .map(|v| dot(sub(*v, c), sub(*v, c)).sqrt())
        .fold(1e-6, f32::max);
    mesh.vertices
        .iter()
        .map(|v| sub(*v, c).map(|x| x / r))
        .collect()
}

/// The faces to paint on a `w` × `h` canvas, far ones first; with `cull`
/// the faces turned away are left out.
pub(crate) fn project(mesh: &Mesh, cam: Camera, w: f32, h: f32, cull: bool) -> Vec<Face> {
    let verts = normalized(mesh);
    let eye = cam.eye();
    let forward = normalize(sub([0.0; 3], eye));
    let right = normalize(cross(forward, [0.0, 1.0, 0.0]));
    let up = cross(right, forward);
    // A light over the viewer's right shoulder, fixed to the camera.
    let light = normalize([
        -forward[0] + 0.6 * up[0] + 0.4 * right[0],
        -forward[1] + 0.6 * up[1] + 0.4 * right[1],
        -forward[2] + 0.6 * up[2] + 0.4 * right[2],
    ]);
    let focal = 0.5 * w.min(h) / (0.5_f32).tan();
    let to_view = |p: V3| {
        let d = sub(p, eye);
        (dot(d, right), dot(d, up), dot(d, forward))
    };
    let mut faces: Vec<Face> = mesh
        .triangles
        .iter()
        .filter_map(|t| {
            let [a, b, c] = t.map(|i| verts[i]);
            let normal = normalize(cross(sub(b, a), sub(c, a)));
            let front = dot(normal, sub(eye, a)) > 0.0;
            if cull && !front {
                return None;
            }
            let view = [a, b, c].map(to_view);
            if view.iter().any(|v| v.2 <= 0.05) {
                return None;
            }
            let points = view.map(|(x, y, z)| (w / 2.0 + x / z * focal, h / 2.0 - y / z * focal));
            Some(Face {
                points,
                light: 0.25 + 0.75 * dot(normal, light).max(0.0),
                depth: (view[0].2 + view[1].2 + view[2].2) / 3.0,
                front,
            })
        })
        .collect();
    faces.sort_by(|a, b| b.depth.total_cmp(&a.depth));
    faces
}

#[cfg(test)]
mod tests {
    use super::super::obj::{CUBE, ICOSAHEDRON, parse};
    use super::*;

    fn cam(yaw: f32, pitch: f32) -> Camera {
        Camera {
            yaw,
            pitch,
            distance: 4.0,
        }
    }

    #[test]
    fn a_cube_seen_from_a_corner_shows_three_sides() {
        let cube = parse(CUBE).expect("parses");
        let faces = project(&cube, cam(0.6, 0.5), 400.0, 300.0, true);
        assert_eq!(faces.len(), 6);
        assert!(faces.iter().all(|f| f.front));
        assert_eq!(project(&cube, cam(0.6, 0.5), 400.0, 300.0, false).len(), 12);
    }

    #[test]
    fn head_on_a_cube_shows_one_side_centered() {
        let cube = parse(CUBE).expect("parses");
        let faces = project(&cube, cam(0.0, 0.0), 400.0, 400.0, true);
        assert_eq!(faces.len(), 2);
        let xs: Vec<f32> = faces.iter().flat_map(|f| f.points.map(|p| p.0)).collect();
        let (min, max) = xs
            .iter()
            .fold((f32::MAX, f32::MIN), |(a, b), &x| (a.min(x), b.max(x)));
        assert!(((min + max) / 2.0 - 200.0).abs() < 0.01);
    }

    #[test]
    fn faces_are_sorted_far_to_near() {
        let ico = parse(ICOSAHEDRON).expect("parses");
        let faces = project(&ico, cam(1.1, -0.3), 300.0, 300.0, false);
        assert!(faces.windows(2).all(|w| w[0].depth >= w[1].depth));
        // The far ones are the back faces.
        assert!(!faces[0].front);
        assert!(faces.last().is_some_and(|f| f.front));
    }

    #[test]
    fn moving_closer_draws_the_model_larger() {
        let cube = parse(CUBE).expect("parses");
        let width = |d: f32| {
            let faces = project(
                &cube,
                Camera {
                    yaw: 0.3,
                    pitch: 0.2,
                    distance: d,
                },
                400.0,
                400.0,
                true,
            );
            let xs: Vec<f32> = faces.iter().flat_map(|f| f.points.map(|p| p.0)).collect();
            xs.iter().cloned().fold(f32::MIN, f32::max)
                - xs.iter().cloned().fold(f32::MAX, f32::min)
        };
        assert!(width(3.0) > width(6.0));
    }

    #[test]
    fn faces_toward_the_light_are_brighter() {
        let cube = parse(CUBE).expect("parses");
        let faces = project(&cube, cam(0.0, 0.0), 400.0, 400.0, false);
        let front = faces
            .iter()
            .filter(|f| f.front)
            .map(|f| f.light)
            .fold(0.0, f32::max);
        let back = faces
            .iter()
            .filter(|f| !f.front)
            .map(|f| f.light)
            .fold(1.0, f32::min);
        assert!(front > back);
        assert!(faces.iter().all(|f| (0.25..=1.0).contains(&f.light)));
    }
}
