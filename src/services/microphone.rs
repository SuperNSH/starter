use std::sync::OnceLock;

use nsh_microphone::Recorder;

static PROCESS_RECORDER: OnceLock<Recorder> = OnceLock::new();

pub fn use_recorder_for_process(recorder: Recorder) {
    let _ = PROCESS_RECORDER.set(recorder);
}

pub fn recorder() -> Recorder {
    PROCESS_RECORDER
        .get()
        .cloned()
        .unwrap_or_else(Recorder::new)
}
