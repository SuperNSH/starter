//! The microphone as an [`InputSource`]: the recorder's chunks land in a
//! buffer from its own thread, and each tick drains what arrived since.

use std::collections::VecDeque;
use std::sync::{Arc, Mutex, PoisonError};

use nsh_microphone::{AudioChunk, ChunkSink, Encoder, Output, RecordConfig};

use super::live::RATE;
use super::source::InputSource;

/// The most samples kept between ticks (half a second): a stalled tick
/// drops the oldest rather than growing.
const MAX_BUFFERED: usize = RATE as usize / 2;

pub type Buffer = Arc<Mutex<VecDeque<f32>>>;

/// The recording the page asks for: 16 kHz mono PCM, streamed.
pub fn config() -> RecordConfig {
    let mut config = RecordConfig::default();
    config.sample_rate = RATE;
    config.channels = 1;
    config.bit_rate = 0;
    config.encoder = Encoder::Pcm16bits;
    config.output = Output::Stream;
    config
}

/// The recorder's sink: the first channel of each chunk, as -1..1 at
/// [`RATE`] (a device that ignored the asked rate is stepped through).
pub fn sink(buffer: Buffer) -> ChunkSink {
    Arc::new(move |chunk: AudioChunk| {
        let channels = usize::from(chunk.channels.max(1));
        let step = chunk.sample_rate.max(1) as f32 / RATE as f32;
        let frames = chunk.data.len() / channels;
        let mut buffer = buffer.lock().unwrap_or_else(PoisonError::into_inner);
        let mut at = 0.0_f32;
        while (at as usize) < frames {
            buffer.push_back(f32::from(chunk.data[at as usize * channels]) / 32_768.0);
            at += step;
        }
        let over = buffer.len().saturating_sub(MAX_BUFFERED);
        buffer.drain(..over);
    })
}

/// What the live section pulls from while the microphone is the source.
pub struct MicSource {
    buffer: Buffer,
}

impl MicSource {
    pub fn new(buffer: Buffer) -> Self {
        Self { buffer }
    }
}

impl InputSource for MicSource {
    fn sample_rate(&self) -> u32 {
        RATE
    }

    fn pull(&mut self, _frames: usize, out: &mut Vec<f32>) {
        out.extend(
            self.buffer
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
                .drain(..),
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn chunk(data: Vec<i16>, sample_rate: u32, channels: u16) -> AudioChunk {
        AudioChunk {
            data,
            sample_rate,
            channels,
        }
    }

    #[test]
    fn the_first_channel_is_kept_and_scaled() {
        let buffer = Buffer::default();
        sink(buffer.clone())(chunk(vec![16_384, -1, -16_384, -1], RATE, 2));
        let mut out = Vec::new();
        MicSource::new(buffer).pull(0, &mut out);
        assert_eq!(out, [0.5, -0.5]);
    }

    #[test]
    fn a_faster_device_is_stepped_down_and_the_buffer_is_capped() {
        let buffer = Buffer::default();
        sink(buffer.clone())(chunk(vec![0; 3_200], 2 * RATE, 1));
        assert_eq!(buffer.lock().unwrap().len(), 1_600);
        sink(buffer.clone())(chunk(vec![0; RATE as usize], RATE, 1));
        assert_eq!(buffer.lock().unwrap().len(), MAX_BUFFERED);
    }
}
