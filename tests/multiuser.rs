//! The multiuser canvas page's tests, on a manual clock: the local tools
//! and undo, the demo peers, the network simulator (latency, loss,
//! offline), the conflict demo, following a peer and the op log.

use std::time::Duration;

use nsh_core::{Size, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::showcase::multiuser::multiuser_page;
use nsh_testing::{DragOptions, Headless};

#[component]
fn PageRoot() -> impl IntoElement {
    multiuser_page()
}

fn start(width: f32) -> Headless {
    Headless::start(EngineConfig {
        viewport: Size::new(px(width), px(2400.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(Root::of::<PageRoot>())
    })
    .expect("the engine starts")
}

fn app() -> Headless {
    let mut app = start(1024.0);
    app.wait_for("id:mu-board").expect("the board renders");
    app
}

/// The page with the demo peers paused, so only the test edits.
fn quiet() -> Result<Headless, String> {
    let mut app = app();
    app.press("role:switch[Demo peers live]")?;
    Ok(app)
}

/// A press on the board's center, moved by `dx, dy`: a tap when small.
fn drag_board(app: &mut Headless, dx: f32, dy: f32) -> Result<(), String> {
    app.drag("id:mu-board", point(px(dx), px(dy)), DragOptions::default())
}

fn text_with(app: &mut Headless, prefix: &str) -> String {
    app.screen()
        .texts()
        .into_iter()
        .find(|t| t.starts_with(prefix))
        .unwrap_or_default()
        .to_owned()
}

#[test]
fn the_page_opens_with_the_seeded_board_and_everyone_present() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:A shared whiteboard with live peers, cursors and conflict-free edits.")?;
    app.wait_for("text:/^4 objects · Select tool/")?;
    for name in ["You", "Ada", "Ben", "Cy"] {
        app.wait_for(&format!("text:{name} · idle"))?;
    }
    app.wait_for("text:All 4 replicas agree")?;
    app.wait_for("text:No ops yet. Draw something, or wait for a peer.")?;
    Ok(())
}

#[test]
fn a_note_tap_adds_a_note_and_undo_takes_it_back() -> Result<(), String> {
    let mut app = quiet()?;
    app.press("label:Note tool")?;
    drag_board(&mut app, 0.0, 0.0)?;
    app.wait_for("text:/^5 objects · Note tool/")?;
    app.wait_for("text:selected: note “New note” at -60, -40")?;
    app.wait_for("text:You added a note “New note”")?;
    app.wait_for("text:You · active")?;
    app.press("label:Undo")?;
    app.wait_for("text:/^4 objects/")?;
    app.wait_for("text:You deleted a note")?;
    Ok(())
}

#[test]
fn the_move_tool_moves_by_world_units_and_undo_moves_back() -> Result<(), String> {
    let mut app = quiet()?;
    app.press("label:Rect tool")?;
    drag_board(&mut app, 0.0, 0.0)?;
    app.wait_for("text:selected: rect at -60, -40")?;
    app.press("label:Move tool")?;
    // 40 screen points at 80 % zoom is 50 world points.
    drag_board(&mut app, 40.0, 0.0)?;
    app.wait_for("text:selected: rect at -10, -40")?;
    app.wait_for("text:You moved a rect")?;
    drag_board(&mut app, 40.0, 0.0)?;
    app.wait_for("text:selected: rect at 40, -40")?;
    // Two undos in a row: the second still finds its own write current.
    app.press("label:Undo")?;
    app.wait_for("text:selected: rect at -10, -40")?;
    app.press("label:Undo")?;
    app.wait_for("text:selected: rect at -60, -40")?;
    Ok(())
}

#[test]
fn the_inspector_edits_text_color_and_deletes() -> Result<(), String> {
    let mut app = quiet()?;
    app.press("label:Note tool")?;
    drag_board(&mut app, 0.0, 0.0)?;
    app.wait_for("id:mu-inspector")?;
    app.clear("text:New note")?;
    app.type_text("text:Note text", "Agenda")?;
    app.press("text:Apply text")?;
    app.wait_for("text:selected: note “Agenda” at -60, -40")?;
    app.wait_for("text:You wrote “Agenda” on a note")?;
    app.press("label:Color 2")?;
    app.wait_for("text:You recolored a note")?;
    app.press("text:Larger")?;
    app.wait_for("text:You resized a note")?;
    app.press("label:Delete selected")?;
    app.wait_for("text:/^4 objects/")?;
    app.wait_for("text:selected: none")?;
    Ok(())
}

#[test]
fn the_pen_and_connector_make_ops_and_delete_leaves_a_tombstone() -> Result<(), String> {
    let mut app = quiet()?;
    app.press("label:Pen tool")?;
    drag_board(&mut app, 60.0, 30.0)?;
    app.wait_for("text:You added a stroke")?;
    app.wait_for("text:/^5 objects/")?;
    // Join the stroke to a new note above it, dragging from one to the
    // other.
    app.press("label:Note tool")?;
    drag_board(&mut app, -1.0, -60.0)?;
    app.press("label:Connect tool")?;
    drag_board(&mut app, 0.0, -70.0)?;
    app.wait_for("text:You added a connector")?;
    app.wait_for("text:/^7 objects/")?;
    // Deleting the stroke hides the connector that needs it: a tombstone,
    // not a removal, so undo brings both back.
    app.press("label:Delete tool")?;
    drag_board(&mut app, 0.0, 1.0)?;
    app.wait_for("text:You deleted a stroke")?;
    app.wait_for("text:/^5 objects/")?;
    app.press("label:Undo")?;
    app.wait_for("text:You restored a stroke")?;
    app.wait_for("text:/^7 objects/")?;
    Ok(())
}

#[test]
fn the_demo_peers_draw_on_the_clock_and_their_ops_reach_the_log() -> Result<(), String> {
    let mut app = app();
    app.run_for(Duration::from_secs(12))?;
    // A row of the op log itself, not the presence bar's names.
    app.wait_for("id:mu-log >> text:/^(Ada|Ben|Cy) /")?;
    app.wait_for("text:/^(Ada|Ben|Cy) · active$/")?;
    // Ops keep merging into every replica, so they all hold the board.
    app.press("role:switch[Demo peers live]")?;
    app.run_for(Duration::from_secs(2))?;
    app.wait_for("text:All 4 replicas agree")?;
    Ok(())
}

#[test]
fn latency_delays_the_peers_copies_until_it_passes() -> Result<(), String> {
    let mut app = quiet()?;
    app.press("label:1500 ms")?;
    app.wait_for("text:Latency 1500 ms")?;
    app.press("label:Note tool")?;
    drag_board(&mut app, 0.0, 0.0)?;
    app.wait_for("text:Online · 3 messages in flight")?;
    // Most of a second later the copies are still on the wire.
    app.run_for(Duration::from_millis(900))?;
    app.wait_for("text:3 of 4 replicas differ from yours · syncing")?;
    app.run_for(Duration::from_millis(1200))?;
    app.wait_for("text:All 4 replicas agree")?;
    Ok(())
}

#[test]
fn offline_edits_queue_and_merge_on_reconnect() -> Result<(), String> {
    let mut app = quiet()?;
    app.press("role:switch[Work offline]")?;
    app.wait_for("text:Ada · unreachable")?;
    app.press("label:Note tool")?;
    drag_board(&mut app, 0.0, 0.0)?;
    drag_board(&mut app, 0.0, 80.0)?;
    app.wait_for("text:Offline · 2 local ops queued · 0 incoming held")?;
    app.run_for(Duration::from_secs(3))?;
    app.wait_for("text:3 of 4 replicas differ from yours · syncing")?;
    app.press("role:switch[Work offline]")?;
    app.run_for(Duration::from_millis(500))?;
    app.wait_for("text:All 4 replicas agree")?;
    app.wait_for("text:/· 6 replayed$/")?;
    Ok(())
}

#[test]
fn packet_loss_is_resent_and_the_replicas_still_converge() -> Result<(), String> {
    let mut app = quiet()?;
    app.press("label:30 % loss")?;
    app.wait_for("text:Packet loss 30 %")?;
    app.press("label:Note tool")?;
    for y in [-160.0, -80.0, 0.0, 80.0, 160.0] {
        drag_board(&mut app, 0.0, y)?;
    }
    app.run_for(Duration::from_secs(4))?;
    app.wait_for("text:All 4 replicas agree")?;
    let stats = text_with(&mut app, "15 sent");
    assert!(
        !stats.contains(" 0 dropped"),
        "some ops were lost and resent: {stats}"
    );
    Ok(())
}

#[test]
fn the_conflict_demo_resolves_the_same_way_everywhere() -> Result<(), String> {
    let mut app = quiet()?;
    app.press("text:Run conflict demo")?;
    app.wait_for("text:/^Ada wrote “Ship Friday” \\(L\\d+·p1\\) while Ben wrote “Ship Monday”/")?;
    app.wait_for("text:Resolving: the writes are still on their way to some replicas.")?;
    app.run_for(Duration::from_millis(600))?;
    app.wait_for("text:/^Resolved on every replica: “Ship (Friday|Monday)” wins/")?;
    let outcome = text_with(&mut app, "Resolved on every replica");
    let winner = if outcome.contains("Ship Friday") {
        "Ship Friday"
    } else {
        "Ship Monday"
    };
    // The local board shows the winner, and both non-text edits.
    app.wait_for(&format!("text:/^selected: note “{winner}” at /"))?;
    app.wait_for("text:Ben recolored a note")?;
    app.wait_for("text:Ada moved a note")?;
    app.wait_for("text:All 4 replicas agree")?;
    Ok(())
}

#[test]
fn following_a_peer_moves_the_view_and_a_drag_stops_it() -> Result<(), String> {
    let mut app = app();
    app.run_for(Duration::from_secs(3))?;
    app.press("label:Follow Ada")?;
    app.wait_for("text:/^Following Ada/")?;
    app.run_for(Duration::from_secs(2))?;
    let status = app
        .screen()
        .texts()
        .into_iter()
        .find(|t| t.contains(" tool · view "))
        .unwrap_or_default()
        .to_owned();
    assert!(!status.contains("view 0, 0"), "the view moved: {status}");
    drag_board(&mut app, 30.0, 0.0)?;
    app.wait_for("text:Follow a peer to keep their cursor in view.")?;
    Ok(())
}

#[test]
fn the_page_works_at_phone_width() -> Result<(), String> {
    let mut app = start(390.0);
    app.wait_for("id:mu-board")?;
    app.press("role:switch[Demo peers live]")?;
    app.press("label:Ellipse tool")?;
    drag_board(&mut app, 0.0, 0.0)?;
    app.wait_for("text:selected: ellipse at -60, -40")?;
    app.wait_for("text:You added an ellipse")?;
    Ok(())
}

// Live mode, against an in-memory relay that answers as
// `tools/collab-server` does; each test has a room of its own.

#[path = "multiuser/relay.rs"]
mod relay;

/// The page, quiet, connected to `room` as `name` through the relay.
fn joined(room: &str, name: &str) -> Result<Headless, String> {
    relay::hub();
    let mut app = quiet()?;
    app.press("role:switch[Live mode]")?;
    app.clear("id:mu-live-url")?;
    app.type_text(
        "id:mu-live-url",
        &format!("ws://127.0.0.1:8787/room/{room}"),
    )?;
    app.clear("id:mu-live-name")?;
    app.type_text("id:mu-live-name", name)?;
    app.press("label:Connect to server")?;
    app.wait_for("text:/^Connected · /")?;
    Ok(app)
}

/// Lets both engines' ticks run, so each hears what the other sent.
fn both_run(a: &mut Headless, b: &mut Headless, ms: u64) -> Result<(), String> {
    for _ in 0..ms / 100 {
        a.run_for(Duration::from_millis(100))?;
        b.run_for(Duration::from_millis(100))?;
    }
    Ok(())
}

#[test]
fn two_instances_in_one_room_see_each_others_edits_and_cursors() -> Result<(), String> {
    let mut ana = joined("pair", "Ana")?;
    let mut bo = joined("pair", "Bo")?;
    both_run(&mut ana, &mut bo, 300)?;
    ana.wait_for("text:Connected · 1 other person in the room")?;
    ana.wait_for("text:/^Bo · /")?;
    ana.press("label:Note tool")?;
    drag_board(&mut ana, 0.0, 0.0)?;
    both_run(&mut ana, &mut bo, 300)?;
    bo.wait_for("text:Ana added a note “New note”")?;
    bo.wait_for("text:/^5 objects/")?;
    // The press was at the board's center: world 0, 0.
    bo.wait_for("text:Ana · active · pointing at 0, 0")?;
    // Back the other way: Bo's delete reaches Ana.
    bo.press("label:Delete tool")?;
    drag_board(&mut bo, 0.0, 0.0)?;
    both_run(&mut ana, &mut bo, 300)?;
    ana.wait_for("text:Bo deleted a note")?;
    ana.wait_for("text:/^4 objects/")?;
    Ok(())
}

#[test]
fn a_late_joiner_catches_up_from_the_room_log() -> Result<(), String> {
    let mut ana = joined("late", "Ana")?;
    ana.press("label:Rect tool")?;
    drag_board(&mut ana, 0.0, 0.0)?;
    drag_board(&mut ana, 0.0, 80.0)?;
    ana.run_for(Duration::from_millis(300))?;
    ana.wait_for("text:0 queued · 2 sent · 0 received · 0 replayed")?;
    let mut cy = joined("late", "Cy")?;
    cy.wait_for("text:/^6 objects/")?;
    cy.wait_for("text:/ · 2 received · /")?;
    Ok(())
}

#[test]
fn an_outage_queues_edits_backs_off_and_replays_them() -> Result<(), String> {
    let mut ana = joined("outage", "Ana")?;
    relay::set_down("outage", true);
    ana.run_for(Duration::from_millis(200))?;
    ana.wait_for("text:/^Reconnecting in .* \\(attempt 1\\)/")?;
    ana.press("label:Note tool")?;
    drag_board(&mut ana, 0.0, 0.0)?;
    drag_board(&mut ana, 0.0, 80.0)?;
    ana.wait_for("text:/^2 queued · /")?;
    // Each failed try waits twice as long as the one before.
    ana.run_for(Duration::from_millis(700))?;
    ana.wait_for("text:/\\(attempt 2\\) · connection refused$/")?;
    relay::set_down("outage", false);
    ana.run_for(Duration::from_millis(1_200))?;
    ana.wait_for("text:/^Connected · /")?;
    ana.wait_for("text:/^0 queued · 2 sent · 0 received · 2 replayed$/")?;
    let mut bo = joined("outage", "Bo")?;
    bo.wait_for("text:/^6 objects/")?;
    Ok(())
}

#[test]
fn a_host_missing_from_the_capabilities_is_refused() -> Result<(), String> {
    relay::hub();
    let mut app = Headless::start(EngineConfig {
        viewport: Size::new(px(1024.0), px(2400.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(
            Root::of::<PageRoot>().capabilities_json(r#"{"network":{"hosts":["example.com"]}}"#),
        )
    })
    .map_err(|e| e.to_string())?;
    app.wait_for("id:mu-board")?;
    app.press("role:switch[Live mode]")?;
    app.press("label:Connect to server")?;
    let refused = "text:/^Cannot connect: ws:.* is not granted: add its host to capabilities.network.hosts in nsh.json$/";
    app.wait_for(refused)?;
    // The reason stays after the next ticks.
    app.run_for(Duration::from_secs(1))?;
    assert!(app.screen().matches(refused)?);
    Ok(())
}

/// End to end against a running `tools/collab-server` (no relay override:
/// run it alone, `COLLAB_URL=ws://127.0.0.1:8787/room/e2e cargo test
/// --test multiuser real_server -- --ignored`).
#[test]
#[ignore = "needs `just collab-server` running"]
fn real_server_carries_an_op_between_two_engines() -> Result<(), String> {
    let url = std::env::var("COLLAB_URL").map_err(|_| "set COLLAB_URL".to_owned())?;
    let connect = |name: &str| -> Result<Headless, String> {
        let mut app = quiet()?;
        app.press("role:switch[Live mode]")?;
        app.clear("id:mu-live-url")?;
        app.type_text("id:mu-live-url", &url)?;
        app.clear("id:mu-live-name")?;
        app.type_text("id:mu-live-name", name)?;
        app.press("label:Connect to server")?;
        Ok(app)
    };
    // Real sockets answer in real time: tick both engines, then let the
    // socket threads work, until `done` shows on `b`.
    let settle = |a: &mut Headless, b: &mut Headless, done: &str| -> Result<(), String> {
        for _ in 0..100 {
            a.run_for(Duration::from_millis(100))?;
            b.run_for(Duration::from_millis(100))?;
            if b.screen().texts().contains(&done) {
                return Ok(());
            }
            std::thread::sleep(Duration::from_millis(30));
        }
        Err(format!("never saw `{done}` on the second engine"))
    };
    let mut ana = connect("Ana")?;
    let mut bo = connect("Bo")?;
    settle(&mut ana, &mut bo, "Connected · 1 other person in the room")?;
    ana.press("label:Note tool")?;
    drag_board(&mut ana, 0.0, 0.0)?;
    settle(&mut ana, &mut bo, "Ana added a note “New note”")?;
    Ok(())
}

#[test]
fn work_offline_closes_the_live_socket_until_it_is_off() -> Result<(), String> {
    let mut ana = joined("away", "Ana")?;
    let mut bo = joined("away", "Bo")?;
    both_run(&mut ana, &mut bo, 200)?;
    ana.press("role:switch[Work offline]")?;
    both_run(&mut ana, &mut bo, 200)?;
    ana.wait_for("text:Working offline · edits wait for the room")?;
    bo.wait_for("text:Connected · nobody else in the room yet")?;
    ana.press("label:Note tool")?;
    drag_board(&mut ana, 0.0, 0.0)?;
    both_run(&mut ana, &mut bo, 300)?;
    ana.wait_for("text:/^1 queued · 0 sent · /")?;
    assert!(bo.screen().matches("text:/^4 objects/")?);
    ana.press("role:switch[Work offline]")?;
    both_run(&mut ana, &mut bo, 300)?;
    ana.wait_for("text:/^Connected · /")?;
    bo.wait_for("text:/^5 objects/")?;
    Ok(())
}

/// Runs the clock a tick at a time until `sel` shows, for at most `max`.
fn ticks_until(app: &mut Headless, sel: &str, max: Duration) -> Result<(), String> {
    for _ in 0..max.as_millis() / 100 {
        if app.screen().matches(sel)? {
            return Ok(());
        }
        app.run_for(Duration::from_millis(100))?;
    }
    app.wait_for(sel)
}

#[test]
fn a_silent_server_is_dropped_and_a_stuck_join_times_out() -> Result<(), String> {
    let mut ana = joined("silent", "Ana")?;
    // A quiet but healthy room stays up: its pings get answers.
    for _ in 0..150 {
        ana.run_for(Duration::from_millis(100))?;
        assert!(ana.screen().matches("text:/^Connected · /")?);
    }
    relay::set_silent("silent", true);
    let dropped = "text:/\\(attempt 1\\) · no answer from the server$/";
    ticks_until(&mut ana, dropped, Duration::from_secs(11))?;
    let stuck = "text:/\\(attempt 2\\) · timed out joining the room$/";
    ticks_until(&mut ana, stuck, Duration::from_secs(6))?;
    relay::set_silent("silent", false);
    ana.run_for(Duration::from_secs(2))?;
    ana.wait_for("text:/^Connected · /")?;
    Ok(())
}

#[test]
fn undo_leaves_a_newer_remote_edit_alone() -> Result<(), String> {
    let mut ana = joined("undo", "Ana")?;
    let mut bo = joined("undo", "Bo")?;
    ana.press("label:Rect tool")?;
    drag_board(&mut ana, 0.0, 0.0)?;
    ana.press("label:Move tool")?;
    drag_board(&mut ana, 40.0, 0.0)?;
    ana.wait_for("text:selected: rect at -10, -40")?;
    both_run(&mut ana, &mut bo, 300)?;
    bo.press("label:Move tool")?;
    drag_board(&mut bo, 40.0, 0.0)?;
    both_run(&mut ana, &mut bo, 300)?;
    ana.wait_for("text:selected: rect at 40, -40")?;
    ana.press("label:Undo")?;
    ana.wait_for("text:Not undone: someone changed it since")?;
    ana.run_for(Duration::from_millis(300))?;
    assert!(ana.screen().shows("selected: rect at 40, -40"));
    Ok(())
}

#[test]
fn the_demo_peers_edits_stay_on_this_board() -> Result<(), String> {
    let mut ana = joined("bots", "Ana")?;
    ana.press("role:switch[Demo peers live]")?;
    ana.run_for(Duration::from_secs(12))?;
    ana.wait_for("id:mu-log >> text:/^(Ada|Ben|Cy) /")?;
    ana.wait_for("text:0 queued · 0 sent · 0 received · 0 replayed")?;
    let mut bo = joined("bots", "Bo")?;
    bo.wait_for("text:/^4 objects/")?;
    Ok(())
}
