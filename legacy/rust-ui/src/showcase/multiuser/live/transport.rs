use std::sync::{Arc, OnceLock};

use nsh_core::websocket::{WebSocketData, WebSocketEvent};

pub trait Link {
    fn send(&mut self, text: String);
    fn poll(&mut self) -> Vec<WebSocketEvent>;
}

pub trait Connector: Send + Sync {
    fn connect(&self, url: &str) -> Result<Box<dyn Link>, String>;
}

static PROCESS_CONNECTOR: OnceLock<Arc<dyn Connector>> = OnceLock::new();

pub fn use_connector_for_process(connector: Arc<dyn Connector>) {
    let _ = PROCESS_CONNECTOR.set(connector);
}

pub(super) fn connector() -> Arc<dyn Connector> {
    PROCESS_CONNECTOR
        .get()
        .cloned()
        .unwrap_or_else(|| Arc::new(Native))
}

pub(super) fn granted(url: &str) -> Result<(), String> {
    match nsh_core::element::access() {
        Some(access) if !access.allows_websocket(url) => Err(format!(
            "{url} is not granted: add its host to capabilities.network.hosts in nsh.json"
        )),
        _ => Ok(()),
    }
}

pub(super) fn text_of(event: &WebSocketEvent) -> Option<&str> {
    match event {
        WebSocketEvent::Message(WebSocketData::Text(text)) => Some(text),
        _ => None,
    }
}

struct Native;

#[cfg(target_arch = "wasm32")]
impl Connector for Native {
    fn connect(&self, url: &str) -> Result<Box<dyn Link>, String> {
        super::browser::connect(url)
    }
}

#[cfg(not(target_arch = "wasm32"))]
impl Connector for Native {
    fn connect(&self, url: &str) -> Result<Box<dyn Link>, String> {
        native::connect(url)
    }
}

#[cfg(not(target_arch = "wasm32"))]
mod native {
    use std::io::ErrorKind;
    use std::sync::mpsc::{self, Receiver, Sender, TryRecvError};
    use std::time::Duration;

    use nsh_core::websocket::{WebSocketData, WebSocketEvent};
    use tungstenite::stream::MaybeTlsStream;
    use tungstenite::{Error, Message};

    use super::Link;

    const READ_SLICE: Duration = Duration::from_millis(20);

    struct NativeLink {
        outbox: Sender<String>,
        events: Receiver<WebSocketEvent>,
    }

    impl Link for NativeLink {
        fn send(&mut self, text: String) {
            let _ = self.outbox.send(text);
        }

        fn poll(&mut self) -> Vec<WebSocketEvent> {
            self.events.try_iter().collect()
        }
    }

    fn abnormal(error: String) -> [WebSocketEvent; 2] {
        [
            WebSocketEvent::Error(error),
            WebSocketEvent::Close {
                code: 1006,
                reason: String::new(),
                was_clean: false,
            },
        ]
    }

    pub(super) fn connect(url: &str) -> Result<Box<dyn Link>, String> {
        if !url.starts_with("ws://") {
            return Err("the demo transport speaks ws:// only".into());
        }
        let (outbox, out_rx) = mpsc::channel::<String>();
        let (events_tx, events) = mpsc::channel();
        let url = url.to_owned();
        std::thread::Builder::new()
            .name("multiuser-live".into())
            .spawn(move || run(&url, &out_rx, &events_tx))
            .map_err(|e| e.to_string())?;
        Ok(Box::new(NativeLink { outbox, events }))
    }

    fn run(url: &str, out_rx: &Receiver<String>, events: &Sender<WebSocketEvent>) {
        let emit = |e: WebSocketEvent| events.send(e).is_ok();
        let mut socket = match tungstenite::connect(url) {
            Ok((socket, _)) => socket,
            Err(e) => {
                abnormal(e.to_string()).into_iter().for_each(|e| {
                    emit(e);
                });
                return;
            }
        };
        if let MaybeTlsStream::Plain(stream) = socket.get_mut() {
            let _ = stream.set_read_timeout(Some(READ_SLICE));
        }
        if !emit(WebSocketEvent::Open {
            protocol: String::new(),
        }) {
            return;
        }
        loop {
            loop {
                match out_rx.try_recv() {
                    Ok(text) => {
                        if let Err(e) = socket.send(Message::text(text)) {
                            abnormal(e.to_string()).into_iter().for_each(|e| {
                                emit(e);
                            });
                            return;
                        }
                    }
                    Err(TryRecvError::Empty) => break,
                    Err(TryRecvError::Disconnected) => {
                        let _ = socket.close(None);
                        let _ = socket.flush();
                        return;
                    }
                }
            }
            let alive = match socket.read() {
                Ok(Message::Text(text)) => emit(WebSocketEvent::Message(WebSocketData::Text(
                    text.to_string(),
                ))),
                Ok(Message::Close(frame)) => {
                    let (code, reason) = frame.map_or((1005, String::new()), |f| {
                        (u16::from(f.code), f.reason.to_string())
                    });
                    emit(WebSocketEvent::Close {
                        code,
                        reason,
                        was_clean: true,
                    });
                    return;
                }
                Ok(_) => true,
                Err(Error::Io(e))
                    if matches!(e.kind(), ErrorKind::WouldBlock | ErrorKind::TimedOut) =>
                {
                    true
                }
                Err(e) => {
                    abnormal(e.to_string()).into_iter().for_each(|e| {
                        emit(e);
                    });
                    return;
                }
            };
            if !alive {
                return;
            }
        }
    }
}
