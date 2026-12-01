//! The web build's link: the browser's own WebSocket. Its callbacks queue
//! events that the page drains on its tick, as the native thread's do.

use std::cell::RefCell;
use std::collections::VecDeque;
use std::rc::Rc;

use nsh_core::websocket::{WebSocketData, WebSocketEvent};
use wasm_bindgen::JsCast;
use wasm_bindgen::closure::Closure;
use web_sys::{BinaryType, CloseEvent, Event, MessageEvent, WebSocket};

use super::transport::Link;

type Events = Rc<RefCell<VecDeque<WebSocketEvent>>>;

struct BrowserLink {
    socket: WebSocket,
    events: Events,
    // Kept alive while the socket may call them.
    _on_open: Closure<dyn FnMut(Event)>,
    _on_message: Closure<dyn FnMut(MessageEvent)>,
    _on_error: Closure<dyn FnMut(Event)>,
    _on_close: Closure<dyn FnMut(CloseEvent)>,
}

impl Link for BrowserLink {
    /// The page sends only after the open event; the browser throws before.
    fn send(&mut self, text: String) {
        if let Err(e) = self.socket.send_with_str(&text) {
            self.events
                .borrow_mut()
                .push_back(WebSocketEvent::Error(describe(&e)));
        }
    }

    fn poll(&mut self) -> Vec<WebSocketEvent> {
        self.events.borrow_mut().drain(..).collect()
    }
}

impl Drop for BrowserLink {
    fn drop(&mut self) {
        self.socket.set_onopen(None);
        self.socket.set_onmessage(None);
        self.socket.set_onerror(None);
        self.socket.set_onclose(None);
        let _ = self.socket.close();
    }
}

fn describe(value: &wasm_bindgen::JsValue) -> String {
    value.as_string().unwrap_or_else(|| format!("{value:?}"))
}

pub(super) fn connect(url: &str) -> Result<Box<dyn Link>, String> {
    let socket = WebSocket::new(url).map_err(|e| describe(&e))?;
    socket.set_binary_type(BinaryType::Arraybuffer);
    let events = Events::default();

    let queue = events.clone();
    let on_open = Closure::<dyn FnMut(Event)>::new(move |_| {
        queue.borrow_mut().push_back(WebSocketEvent::Open {
            protocol: String::new(),
        });
    });
    let queue = events.clone();
    let on_message = Closure::<dyn FnMut(MessageEvent)>::new(move |e: MessageEvent| {
        // Binary frames carry nothing this app reads.
        if let Some(text) = e.data().as_string() {
            let data = WebSocketData::Text(text);
            queue.borrow_mut().push_back(WebSocketEvent::Message(data));
        }
    });
    let queue = events.clone();
    let on_error = Closure::<dyn FnMut(Event)>::new(move |_| {
        // The browser hides why a socket failed; its close event follows.
        let why = "the connection failed".to_owned();
        queue.borrow_mut().push_back(WebSocketEvent::Error(why));
    });
    let queue = events.clone();
    let on_close = Closure::<dyn FnMut(CloseEvent)>::new(move |e: CloseEvent| {
        queue.borrow_mut().push_back(WebSocketEvent::Close {
            code: e.code(),
            reason: e.reason(),
            was_clean: e.was_clean(),
        });
    });
    socket.set_onopen(Some(on_open.as_ref().unchecked_ref()));
    socket.set_onmessage(Some(on_message.as_ref().unchecked_ref()));
    socket.set_onerror(Some(on_error.as_ref().unchecked_ref()));
    socket.set_onclose(Some(on_close.as_ref().unchecked_ref()));

    Ok(Box::new(BrowserLink {
        socket,
        events,
        _on_open: on_open,
        _on_message: on_message,
        _on_error: on_error,
        _on_close: on_close,
    }))
}
