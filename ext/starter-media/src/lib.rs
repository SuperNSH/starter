//! The nsh-starter showcase's heavy kernels, imported from `starter-media`:
//! the audio DSP, the decoded clip, the live input, the music synthesizer, and
//! the image codecs and filters.

mod bitmap;
mod clip;
mod dsp;
mod live;
mod source;
mod synth;

use nsh_core::prelude::*;

pub use bitmap::{Adjust, Bitmap};
pub use clip::{Clip, Column};
pub use dsp::{Dsp, Meter};
pub use live::{Live, SourceKind, Span};
pub use synth::Synth;

/// What the nshm exports to TSX.
#[native_module("starter-media")]
fn native(registry: &mut Registry) {
    registry
        .module::<Dsp>()
        .module::<Synth>()
        .class::<Meter>()
        .class::<Clip>()
        .class::<Live>()
        .class::<Bitmap>();
}
