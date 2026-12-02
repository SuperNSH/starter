use super::*;

fn note(x: f32) -> Change {
    Change::Create(Shape::new(Kind::Note, (x, 0.0), (120.0, 80.0), 0))
}

fn set(field: Field) -> Change {
    Change::Set(field)
}

/// Ops from `peers` replicas that each act on their own copy, seeing the
/// others' ops only now and then, so many writes are concurrent.
fn random_history(rng: &mut Rng, peers: u8, steps: usize) -> Vec<Op> {
    let mut replicas: Vec<Replica> = (0..peers).map(Replica::new).collect();
    let mut all = Vec::new();
    for _ in 0..steps {
        let who = rng.below(peers as u64) as usize;
        let ids: Vec<ObjId> = replicas[who].items().iter().map(|i| i.id).collect();
        let target = (!ids.is_empty()).then(|| ids[rng.below(ids.len() as u64) as usize]);
        let op = match (rng.below(7), target) {
            (0, _) | (_, None) => replicas[who].local(None, note(rng.range(-50.0, 50.0))),
            (1, Some(id)) => {
                let x = rng.range(-90.0, 90.0);
                replicas[who].local(Some(id), set(Field::Pos(x, x / 2.0)))
            }
            (2, Some(id)) => {
                let text = format!("t{}", rng.below(9));
                replicas[who].local(Some(id), set(Field::Text(text)))
            }
            (3, Some(id)) => {
                let color = rng.below(5) as u8;
                replicas[who].local(Some(id), set(Field::Color(color)))
            }
            (4, Some(id)) => replicas[who].local(Some(id), set(Field::Deleted(true))),
            (5, Some(id)) if ids.len() > 1 => {
                let other = ids[0];
                let mut shape = Shape::new(Kind::Connector, (0.0, 0.0), (0.0, 0.0), 1);
                shape.ends = Some((other, id));
                replicas[who].local(None, Change::Create(shape))
            }
            (_, Some(id)) => replicas[who].local(Some(id), set(Field::Size(60.0, 40.0))),
        };
        all.push(op);
        // Gossip: one random replica catches up on a random prefix.
        let to = rng.below(peers as u64) as usize;
        let upto = rng.below(all.len() as u64 + 1) as usize;
        for op in &all[..upto] {
            replicas[to].apply(op);
        }
    }
    all
}

fn shuffled(rng: &mut Rng, ops: &[Op]) -> Vec<Op> {
    let mut out = ops.to_vec();
    for i in (1..out.len()).rev() {
        let j = rng.below(i as u64 + 1) as usize;
        out.swap(i, j);
    }
    out
}

#[test]
fn random_delivery_orders_converge_on_every_replica() {
    for seed in 1..40 {
        let mut rng = Rng::new(seed);
        let history = random_history(&mut rng, 4, 60);
        let mut digests = BTreeSet::new();
        let mut boards = Vec::new();
        for replica in 0..5 {
            let mut order = shuffled(&mut rng, &history);
            // Retransmits: some ops arrive twice.
            let repeats: Vec<Op> = order.iter().step_by(7).cloned().collect();
            order.extend(repeats);
            let mut r = Replica::new(10 + replica);
            for op in &order {
                r.apply(op);
            }
            digests.insert(r.digest());
            boards.push(r.items());
        }
        assert_eq!(digests.len(), 1, "seed {seed}: replicas diverged");
        assert!(boards.windows(2).all(|w| w[0] == w[1]), "seed {seed}");
    }
}

#[test]
fn concurrent_writes_resolve_by_clock_then_peer() {
    let mut a = Replica::new(1);
    let mut b = Replica::new(2);
    let create = a.local(None, note(0.0));
    b.apply(&create);
    // Same clock on both sides: the higher peer id wins everywhere.
    let from_a = a.local(Some(create.obj), set(Field::Text("Friday".into())));
    let from_b = b.local(Some(create.obj), set(Field::Text("Monday".into())));
    assert_eq!(from_a.stamp.clock, from_b.stamp.clock);
    assert_eq!(a.apply(&from_b), Outcome::Applied);
    assert_eq!(b.apply(&from_a), Outcome::Superseded(from_b.stamp));
    assert_eq!(a.item(create.obj).map(|i| i.text), Some("Monday".into()));
    assert_eq!(a.digest(), b.digest());
}

#[test]
fn edits_to_different_fields_both_survive() {
    let mut a = Replica::new(1);
    let mut b = Replica::new(2);
    let create = a.local(None, note(0.0));
    b.apply(&create);
    let moved = a.local(Some(create.obj), set(Field::Pos(40.0, 10.0)));
    let colored = b.local(Some(create.obj), set(Field::Color(3)));
    a.apply(&colored);
    b.apply(&moved);
    let item = b.item(create.obj).expect("the note");
    assert_eq!((item.pos, item.color), ((40.0, 10.0), 3));
    assert_eq!(a.digest(), b.digest());
}

#[test]
fn a_tombstone_hides_the_object_and_a_stale_edit_does_not_revive_it() {
    let mut a = Replica::new(1);
    let mut b = Replica::new(2);
    let create = a.local(None, note(0.0));
    b.apply(&create);
    let edit = b.local(Some(create.obj), set(Field::Text("late".into())));
    let delete = a.local(Some(create.obj), set(Field::Deleted(true)));
    a.apply(&edit);
    b.apply(&delete);
    assert!(a.item(create.obj).is_none() && b.item(create.obj).is_none());
    assert_eq!(a.digest(), b.digest());
}

#[test]
fn a_write_before_its_create_still_lands() {
    let mut a = Replica::new(1);
    let create = a.local(None, note(0.0));
    let moved = a.local(Some(create.obj), set(Field::Pos(5.0, 6.0)));
    let mut c = Replica::new(3);
    assert_eq!(c.apply(&moved), Outcome::Applied);
    assert!(
        c.item(create.obj).is_none(),
        "nothing to draw before the create"
    );
    c.apply(&create);
    assert_eq!(c.item(create.obj).map(|i| i.pos), Some((5.0, 6.0)));
    assert_eq!(c.apply(&create), Outcome::Duplicate);
}

#[test]
fn the_inverse_undoes_a_local_op() {
    let mut a = Replica::new(0);
    let create = a.local(None, note(0.0));
    let change = set(Field::Pos(70.0, 0.0));
    let undo = a.inverse(create.obj, &change).expect("an inverse");
    a.local(Some(create.obj), change);
    a.local(Some(create.obj), undo);
    assert_eq!(a.item(create.obj).map(|i| i.pos), Some((0.0, 0.0)));
    let gone = a.inverse(create.obj, &note(0.0)).expect("a delete");
    a.local(Some(create.obj), gone);
    assert!(a.items().is_empty());
}

#[test]
fn a_connector_needs_both_ends() {
    let mut a = Replica::new(1);
    let one = a.local(None, note(0.0));
    let two = a.local(None, note(200.0));
    let mut shape = Shape::new(Kind::Connector, (0.0, 0.0), (0.0, 0.0), 1);
    shape.ends = Some((one.obj, two.obj));
    let link = a.local(None, Change::Create(shape));
    assert!(a.item(link.obj).is_some());
    a.local(Some(two.obj), set(Field::Deleted(true)));
    assert!(a.item(link.obj).is_none());
}

#[test]
fn a_clock_past_the_limit_is_refused_and_the_local_clock_keeps_counting() {
    let mut a = Replica::new(0);
    let mut far = Replica::new(1);
    far.clock = u64::MAX - 1;
    let op = far.local(None, note(0.0));
    assert_eq!(a.apply(&op), Outcome::Refused);
    assert!(!a.has(op.stamp));
    let mine = a.local(None, note(1.0));
    assert_eq!(mine.stamp.clock, 1);
}

#[test]
fn the_kept_digest_follows_every_merge() {
    let mut a = Replica::new(0);
    let mut b = Replica::new(1);
    let empty = a.digest();
    let op = b.local(None, note(0.0));
    a.apply(&op);
    assert_ne!(a.digest(), empty);
    assert_eq!(a.digest(), b.digest());
    let moved = b.local(Some(op.obj), set(Field::Pos(5.0, 5.0)));
    a.apply(&moved);
    assert_eq!(a.digest(), b.digest());
}
