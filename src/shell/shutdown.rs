use std::{
    cell::RefCell,
    future::poll_fn,
    rc::Rc,
    task::{Poll, Waker},
};

use nsh_core::{element::desktop::on_app_quit, prelude::*};

use crate::store::{
    nav, session,
    tasks::{self, TaskState},
};

fn running() -> usize {
    tasks::tasks().with_untracked(|log| {
        log.0
            .iter()
            .filter(|task| task.state == TaskState::Running)
            .count()
    })
}

pub fn install() {
    on_app_quit(|| {
        nav::flush_last_route();
        session::pause_refresh();
        let waker: Rc<RefCell<Option<Waker>>> = Rc::new(RefCell::new(None));
        let done = Rc::new(RefCell::new(running() == 0));
        effect({
            let (waker, done) = (waker.clone(), done.clone());
            move || {
                let idle = tasks::tasks().with(|log| {
                    log.0
                        .iter()
                        .all(|task| task.state != TaskState::Running)
                });
                if idle {
                    *done.borrow_mut() = true;
                    if let Some(waker) = waker.borrow_mut().take() {
                        waker.wake();
                    }
                }
            }
        });
        poll_fn(move |cx| {
            if *done.borrow() {
                Poll::Ready(())
            } else {
                *waker.borrow_mut() = Some(cx.waker().clone());
                Poll::Pending
            }
        })
    });
}
