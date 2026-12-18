use std::cell::RefCell;
use std::future::Future;

use nsh_core::element::{SharedString, Signal, Spawned};
use nsh_core::prelude::*;

use super::event_bus;

pub const TASK_LOG_MAX: usize = 50;

#[derive(Clone, Default, PartialEq)]
pub struct TaskLog(pub Vec<TaskInfo>);

fn log() -> Signal<TaskLog> {
    global::<TaskLog>()
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TaskState {
    Running,
    Done,
    Cancelled,
}

impl TaskState {
    pub fn as_str(self) -> &'static str {
        match self {
            TaskState::Running => "running",
            TaskState::Done => "done",
            TaskState::Cancelled => "cancelled",
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct TaskInfo {
    pub id: u64,
    pub name: SharedString,
    pub state: TaskState,
    pub started_ms: f64,
    pub ended_ms: Option<f64>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct TaskHandle {
    pub id: u64,
}

impl TaskHandle {
    pub fn cancel(&self) {
        cancel(self.id);
    }
}

thread_local! {
    #[cfg_attr(target_os = "android", allow(clippy::missing_const_for_thread_local))]
    static LIVE: RefCell<Vec<(u64, Spawned<()>)>> = const { RefCell::new(Vec::new()) };
}

fn take_live(id: u64) -> Option<Spawned<()>> {
    LIVE.with(|live| {
        let mut live = live.borrow_mut();
        let at = live.iter().position(|(live_id, _)| *live_id == id)?;
        Some(live.remove(at).1)
    })
}

fn record(id: u64, state: TaskState, name: SharedString) {
    let ended = crate::services::time::now_ms();
    log().update(|tasks| {
        let tasks = &mut tasks.0;
        if let Some(info) = tasks.iter_mut().find(|info| info.id == id) {
            info.state = state;
            info.ended_ms = Some(ended);
        }
    });
    event_bus::publish(event_bus::TOPIC_TASK, format!("{} {name}", state.as_str()));
    crate::services::logging::log_info(&format!("task {id} {name} {}", state.as_str()));
}

fn complete(id: u64) {
    drop(take_live(id));
    let name = task_name(id);
    record(id, TaskState::Done, name);
}

pub fn spawn_task(
    name: impl Into<SharedString>,
    future: impl Future<Output = ()> + 'static,
) -> TaskHandle {
    let name = name.into();
    let info = TaskInfo {
        id: crate::services::id::next_id(),
        name: name.clone(),
        state: TaskState::Running,
        started_ms: crate::services::time::now_ms(),
        ended_ms: None,
    };
    let handle = TaskHandle { id: info.id };
    log().update(|tasks| {
        let tasks = &mut tasks.0;
        tasks.push(info);
        if tasks.len() > TASK_LOG_MAX {
            let drop_at = tasks
                .iter()
                .position(|task| task.state != TaskState::Running)
                .unwrap_or(0);
            tasks.remove(drop_at);
        }
    });
    event_bus::publish(event_bus::TOPIC_TASK, format!("running {name}"));
    crate::services::logging::log_info(&format!("task {} {name} started", handle.id));

    let spawned = Owner::detached().run(|| {
        spawn({
            let id = handle.id;
            async move {
                future.await;
                complete(id);
            }
        })
    });
    LIVE.with(|live| live.borrow_mut().push((handle.id, spawned)));
    handle
}

fn task_name(id: u64) -> SharedString {
    log()
        .with_untracked(|tasks| {
            tasks
                .0
                .iter()
                .find(|info| info.id == id)
                .map(|info| info.name.clone())
        })
        .unwrap_or_default()
}

pub fn cancel(id: u64) {
    let Some(spawned) = take_live(id) else {
        return;
    };
    let name = task_name(id);
    spawned.cancel();
    record(id, TaskState::Cancelled, name);
}

pub fn cancel_all() -> usize {
    let live = LIVE.with(|live| std::mem::take(&mut *live.borrow_mut()));
    let ids: Vec<u64> = live.iter().map(|(id, _)| *id).collect();
    let count = ids.len();
    for (_, spawned) in live {
        spawned.cancel();
    }
    for id in ids {
        record(id, TaskState::Cancelled, task_name(id));
    }
    crate::services::logging::log_info(&format!("drained {count} tasks"));
    count
}

pub fn tasks() -> Signal<TaskLog> {
    log()
}
