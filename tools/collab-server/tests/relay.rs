//! The relay over real sockets on an ephemeral loopback port: joining,
//! ops and cursors reaching the room, catch-up for a late joiner, and the
//! leave on disconnect.

use std::time::Duration;

use futures_util::{SinkExt, StreamExt};
use serde_json::{Value, json};
use tokio::net::TcpStream;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::{MaybeTlsStream, WebSocketStream, connect_async};

type Client = WebSocketStream<MaybeTlsStream<TcpStream>>;

async fn server() -> String {
    server_with(collab_server::Limits::default()).await
}

async fn server_with(limits: collab_server::Limits) -> String {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(collab_server::serve_with(listener, limits));
    format!("ws://{addr}")
}

async fn send(client: &mut Client, msg: Value) {
    client.send(Message::text(msg.to_string())).await.unwrap();
}

/// The next message, within two seconds.
async fn next(client: &mut Client) -> Value {
    let msg = tokio::time::timeout(Duration::from_secs(2), client.next())
        .await
        .expect("a message arrives")
        .expect("the socket is open")
        .unwrap();
    serde_json::from_str(msg.to_text().unwrap()).unwrap()
}

/// Connects to `room` and joins as `id`; returns the socket and its welcome.
async fn join(base: &str, room: &str, id: &str) -> (Client, Value) {
    let (mut client, _) = connect_async(format!("{base}/room/{room}")).await.unwrap();
    let peer = json!({"id": id, "name": format!("Guest {id}"), "color": 1});
    send(&mut client, json!({"type": "join", "peer": peer})).await;
    let welcome = next(&mut client).await;
    assert_eq!(welcome["type"], "welcome");
    (client, welcome)
}

#[tokio::test]
async fn an_op_from_one_client_reaches_the_other() {
    let base = server().await;
    let (mut a, _) = join(&base, "r1", "a").await;
    let (mut b, welcome) = join(&base, "r1", "b").await;
    assert_eq!(welcome["peers"].as_array().unwrap().len(), 2);
    assert_eq!(next(&mut a).await["type"], "joined");

    let op = json!({"stamp": {"clock": 1, "peer": 0, "site": 7}, "change": "x"});
    send(&mut a, json!({"type": "op", "op": op})).await;
    let got = next(&mut b).await;
    assert_eq!(got, json!({"type": "op", "from": "a", "op": op}));

    send(&mut b, json!({"type": "cursor", "x": 3.0, "y": 4.0})).await;
    let cursor = next(&mut a).await;
    assert_eq!(
        cursor,
        json!({"type": "cursor", "from": "b", "x": 3.0, "y": 4.0})
    );
}

#[tokio::test]
async fn a_late_joiner_catches_up_and_a_replay_is_logged_once() {
    let base = server().await;
    let (mut a, _) = join(&base, "r2", "a").await;
    for clock in 1..=3 {
        send(&mut a, json!({"type": "op", "op": {"clock": clock}})).await;
    }
    // Ops no app writes are dropped, not logged for every later joiner.
    send(&mut a, json!({"type": "op", "op": {}})).await;
    send(&mut a, json!({"type": "op", "op": 5})).await;
    // The same op again, as an offline queue's replay sends it.
    send(&mut a, json!({"type": "op", "op": {"clock": 3}})).await;
    // A message after them, so the ops are logged before the late join.
    send(&mut a, json!({"type": "cursor", "x": 0.0, "y": 0.0})).await;
    tokio::time::sleep(Duration::from_millis(100)).await;
    let (_late, welcome) = join(&base, "r2", "late").await;
    let clocks: Vec<i64> = welcome["ops"]
        .as_array()
        .unwrap()
        .iter()
        .map(|op| op["clock"].as_i64().unwrap())
        .collect();
    assert_eq!(clocks, [1, 2, 3]);
}

#[tokio::test]
async fn rooms_are_apart_and_a_disconnect_is_a_leave() {
    let base = server().await;
    let (mut a, _) = join(&base, "r3", "a").await;
    let (mut other, _) = join(&base, "elsewhere", "z").await;
    let (b, _) = join(&base, "r3", "b").await;
    assert_eq!(next(&mut a).await["type"], "joined");
    drop(b);
    assert_eq!(next(&mut a).await, json!({"type": "left", "id": "b"}));
    // The other room heard nothing.
    let quiet = tokio::time::timeout(Duration::from_millis(200), other.next()).await;
    assert!(quiet.is_err(), "no message crossed rooms");
}

#[tokio::test]
async fn a_path_outside_rooms_is_refused() {
    let base = server().await;
    assert!(connect_async(format!("{base}/nowhere")).await.is_err());
}

#[tokio::test]
async fn a_ping_is_answered_to_the_pinger_alone() {
    let base = server().await;
    let (mut a, _) = join(&base, "r4", "a").await;
    let (mut b, _) = join(&base, "r4", "b").await;
    assert_eq!(next(&mut a).await["type"], "joined");
    send(&mut b, json!({"type": "ping"})).await;
    assert_eq!(next(&mut b).await, json!({"type": "pong"}));
    let quiet = tokio::time::timeout(Duration::from_millis(200), a.next()).await;
    assert!(quiet.is_err(), "the pong went to the pinger only");
}

#[tokio::test]
async fn a_full_log_refuses_ops_and_a_long_message_closes_the_socket() {
    let base = server_with(collab_server::Limits {
        max_ops: 2,
        max_message: 1024,
        ..collab_server::Limits::default()
    })
    .await;
    let (mut a, _) = join(&base, "r5", "a").await;
    for clock in 1..=2 {
        send(&mut a, json!({"type": "op", "op": {"clock": clock}})).await;
    }
    send(&mut a, json!({"type": "op", "op": {"clock": 3}})).await;
    let refused = next(&mut a).await;
    assert_eq!(refused["type"], "refused");
    let (_late, welcome) = join(&base, "r5", "late").await;
    assert_eq!(welcome["ops"].as_array().unwrap().len(), 2);
    let long = "x".repeat(2048);
    let _ = a
        .send(Message::text(
            json!({"type": "cursor", "pad": long}).to_string(),
        ))
        .await;
    let ended = tokio::time::timeout(Duration::from_secs(2), async {
        loop {
            match a.next().await {
                None | Some(Err(_)) => break,
                Some(Ok(msg)) if msg.is_close() => break,
                Some(Ok(_)) => {}
            }
        }
    })
    .await;
    assert!(ended.is_ok(), "the server closed the socket");
}

#[tokio::test]
async fn a_token_and_the_room_cap_gate_the_handshake() {
    let base = server_with(collab_server::Limits {
        token: Some("s3cret".into()),
        max_rooms: 1,
        ..collab_server::Limits::default()
    })
    .await;
    assert!(connect_async(format!("{base}/room/r6")).await.is_err());
    assert!(
        connect_async(format!("{base}/room/r6?token=wrong"))
            .await
            .is_err()
    );
    let first = connect_async(format!("{base}/room/r6?token=s3cret")).await;
    assert!(first.is_ok());
    assert!(
        connect_async(format!("{base}/room/r6?token=s3cret"))
            .await
            .is_ok()
    );
    assert!(
        connect_async(format!("{base}/room/r7?token=s3cret"))
            .await
            .is_err()
    );
}
