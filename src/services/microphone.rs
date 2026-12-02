//! The microphone, through `nsh-microphone`: AVAudioEngine on Apple
//! platforms, AudioRecord on Android, cpal on Windows and Linux. Tests give
//! the process a fake recorder so no test opens a real device.

use std::sync::OnceLock;

use nsh_microphone::Recorder;

/// A recorder every engine in this process uses instead of the platform's.
static PROCESS_RECORDER: OnceLock<Recorder> = OnceLock::new();

/// Routes every recording of this process to `recorder` (first call wins).
pub fn use_recorder_for_process(recorder: Recorder) {
    let _ = PROCESS_RECORDER.set(recorder);
}

/// The recorder the app records with: one per process, shared.
pub fn recorder() -> Recorder {
    PROCESS_RECORDER
        .get()
        .cloned()
        .unwrap_or_else(Recorder::new)
}
