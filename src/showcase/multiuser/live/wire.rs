//! The Live mode's wire format: one JSON object per WebSocket text
//! message, as `tools/collab-server` relays it. Ops travel in the model's
//! own serde encoding, which the server stores without reading.

use serde::{Deserialize, Serialize};

use super::super::model::Op;

/// One person in the room: their app instance's site, in hex, is the id.
#[derive(Clone, PartialEq, Debug, Serialize, Deserialize)]
pub struct Peer {
    pub id: String,
    pub name: String,
    pub color: u8,
}

/// What the app sends.
#[derive(Clone, PartialEq, Debug, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ToServer<'a> {
    Join {
        peer: &'a Peer,
    },
    Op {
        op: &'a Op,
    },
    Cursor {
        x: f32,
        y: f32,
    },
    /// Asks for a pong, so a half-open socket is noticed.
    Ping,
}

/// What the server sends. Anything it adds later is skipped, not fatal.
#[derive(Clone, PartialEq, Debug, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum FromServer {
    /// The answer to a join: who is here and the room's whole op log.
    Welcome {
        peers: Vec<Peer>,
        #[serde(deserialize_with = "good_ops")]
        ops: Vec<Op>,
    },
    Joined {
        peer: Peer,
    },
    Op {
        from: String,
        op: Op,
    },
    Cursor {
        from: String,
        x: f32,
        y: f32,
    },
    Left {
        id: String,
    },
    Pong,
}

/// The log's ops one at a time: one this app cannot read is skipped, so it
/// cannot keep every later joiner out of the room.
fn good_ops<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Vec<Op>, D::Error> {
    let raw = Vec::<serde_json::Value>::deserialize(d)?;
    Ok(raw
        .into_iter()
        .filter_map(|op| serde_json::from_value(op).ok())
        .collect())
}

pub fn encode(msg: &ToServer) -> String {
    serde_json::to_string(msg).expect("the wire types serialize")
}

/// A message from the server; `None` for one this app does not know.
pub fn decode(text: &str) -> Option<FromServer> {
    serde_json::from_str(text).ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::showcase::multiuser::model::{Change, Field, Kind, Replica, Shape};

    #[test]
    fn an_op_survives_the_wire_unchanged() {
        let mut replica = Replica::new(2);
        replica.site = 0xabc;
        let mut shape = Shape::new(Kind::Stroke, (1.5, -2.0), (10.0, 4.0), 3);
        shape.points = vec![(0.0, 1.0), (2.0, 3.0)];
        let create = replica.local(None, Change::Create(shape));
        let edit = replica.local(Some(create.obj), Change::Set(Field::Text("hi".into())));
        for op in [create, edit] {
            let sent: serde_json::Value =
                serde_json::from_str(&encode(&ToServer::Op { op: &op })).expect("valid JSON");
            assert_eq!(sent["type"], "op");
            let echoed = serde_json::json!({"type": "op", "from": "x", "op": sent["op"]});
            assert_eq!(
                decode(&echoed.to_string()),
                Some(FromServer::Op {
                    from: "x".into(),
                    op
                })
            );
        }
    }

    #[test]
    fn the_envelope_matches_the_server() {
        let peer = Peer {
            id: "00000abc".into(),
            name: "Guest".into(),
            color: 1,
        };
        assert_eq!(
            encode(&ToServer::Join { peer: &peer }),
            r#"{"type":"join","peer":{"id":"00000abc","name":"Guest","color":1}}"#
        );
        assert_eq!(
            encode(&ToServer::Cursor { x: 1.0, y: 2.5 }),
            r#"{"type":"cursor","x":1.0,"y":2.5}"#
        );
        assert_eq!(
            decode(r#"{"type":"left","id":"a"}"#),
            Some(FromServer::Left { id: "a".into() })
        );
        assert_eq!(decode(r#"{"type":"later_feature"}"#), None);
    }

    #[test]
    fn a_bad_op_in_the_log_is_skipped_not_fatal() {
        let mut replica = Replica::new(2);
        let op = replica.local(
            None,
            Change::Create(Shape::new(Kind::Stroke, (0.0, 0.0), (1.0, 1.0), 0)),
        );
        let good = serde_json::to_value(&op).expect("an op serializes");
        let welcome = serde_json::json!({"type": "welcome", "peers": [], "ops": [{}, good, 5]});
        assert_eq!(
            decode(&welcome.to_string()),
            Some(FromServer::Welcome {
                peers: vec![],
                ops: vec![op]
            })
        );
    }
}
