use nsh_platform_macos::{
    objc2::{DefinedClass, msg_send, rc::Retained, runtime::AnyObject, sel},
    objc2_foundation::{NSPoint, NSSize},
};

use super::super::objc::{MEDIUM, REGULAR, font};
use super::views::{
    class, clear, fill_box, label, ns_string, paint_color, rect, set_text, string_value, svg_image,
};
use super::{Controller, Item};

impl Controller {
    pub(super) fn refilter(&self) {
        let field = self
            .ivars()
            .borrow()
            .views
            .as_ref()
            .map(|v| v.field.clone());
        // SAFETY: the field is an NSTextField.
        let query = field.map_or_else(String::new, |f| unsafe { string_value(&f) });
        {
            let mut state = self.ivars().borrow_mut();
            let entries: Vec<(String, String)> = state
                .items
                .iter()
                .map(|i| (i.title.clone(), i.group.clone()))
                .collect();
            state.shown = command_bar_rank(&query, &entries);
            state.selected = 0;
        }
        self.draw_rows();
    }

    pub(super) fn draw_rows(&self) {
        let (list, shown, items, look, m, empty) = {
            let state = self.ivars().borrow();
            let Some(views) = &state.views else { return };
            (
                views.list.clone(),
                state.shown.clone(),
                state.items.clone(),
                state.look.clone(),
                state.metrics,
                state.words.empty.clone(),
            )
        };
        let body_font = font(&look.font, m.body, REGULAR);
        let title_font = font(&look.font, m.body, MEDIUM);
        let caption = font(&look.font, m.caption, REGULAR);
        let mono = font(&look.mono, m.caption, REGULAR);
        let ink = paint_color(&look.ink);
        let muted = paint_color(&look.muted);
        let mut rows = Vec::new();
        // SAFETY: NSView, NSBox, NSImageView, NSTextField and NSButton's
        // documented initializers and setters.
        unsafe {
            clear(&list);
            let full = shown.len() as f64 * m.pitch() - m.list_gap + 2.0 * m.list_padding;
            let height = full.max(m.list_height());
            let _: () = msg_send![&*list, setFrameSize: NSSize::new(m.width, height)];
            if shown.is_empty() {
                let none = label();
                let size = set_text(&none, &empty, &body_font, &muted);
                let x = m.list_padding + m.row_side;
                let y = m.list_padding + (m.row - size.height) / 2.0;
                let _: () = msg_send![
                    &*none,
                    setFrame: rect(x, y, m.width - 2.0 * x, size.height)
                ];
                let _: () = msg_send![&*list, addSubview: &*none];
            }
            let w = m.width - 2.0 * m.list_padding;
            for (at, index) in shown.iter().enumerate() {
                let item = &items[*index];
                let y = m.list_padding + at as f64 * m.pitch();
                let row = fill_box(
                    rect(m.list_padding, y, w, m.row),
                    m.row_corner,
                    &look.highlight,
                );
                let _: () = msg_send![&*row, setTransparent: true];
                let body: Retained<AnyObject> = msg_send![&*row, contentView];
                if let Some(image) = self.icon(item, m.icon) {
                    let icon: Retained<AnyObject> =
                        msg_send![class(c"NSImageView"), imageViewWithImage: &*image];
                    let y = (m.row - m.icon) / 2.0;
                    let _: () = msg_send![&*icon, setFrame: rect(m.row_side, y, m.icon, m.icon)];
                    let _: () = msg_send![&*icon, setContentTintColor: &*muted];
                    let _: () = msg_send![&*body, addSubview: &*icon];
                }
                let hint = label();
                let mut end = w - m.row_side;
                if item.shortcut.is_empty() {
                    let size = set_text(&hint, &item.group, &caption, &muted);
                    end -= size.width;
                    let y = (m.row - size.height) / 2.0;
                    let _: () = msg_send![&*hint, setFrame: rect(end, y, size.width, size.height)];
                } else {
                    let size = set_text(&hint, &item.shortcut, &mono, &muted);
                    let chip_w = size.width + 2.0 * m.chip_side;
                    let chip_h = size.height + 2.0 * m.chip_block;
                    end -= chip_w;
                    let chip = fill_box(
                        rect(end, (m.row - chip_h) / 2.0, chip_w, chip_h),
                        m.chip_corner,
                        &look.keycap,
                    );
                    let _: () = msg_send![&*body, addSubview: &*chip];
                    let y = (m.row - size.height) / 2.0;
                    let _: () = msg_send![
                        &*hint,
                        setFrame: rect(end + m.chip_side, y, size.width, size.height)
                    ];
                }
                let _: () = msg_send![&*body, addSubview: &*hint];
                let title = label();
                let size = set_text(&title, &item.title, &title_font, &ink);
                let x = m.row_side + m.icon + m.row_gap;
                let y = (m.row - size.height) / 2.0;
                let room = (end - m.row_gap - x).max(0.0);
                let _: () = msg_send![&*title, setFrame: rect(x, y, room, size.height)];
                let _: () = msg_send![&*body, addSubview: &*title];
                let hit: Retained<AnyObject> = msg_send![
                    msg_send![class(c"NSButton"), alloc],
                    initWithFrame: rect(0.0, 0.0, w, m.row)
                ];
                let _: () = msg_send![&*hit, setTitle: &*ns_string("")];
                let _: () = msg_send![&*hit, setBordered: false];
                let _: () = msg_send![&*hit, setTransparent: true];
                let _: () = msg_send![&*hit, setTag: at as isize];
                let _: () = msg_send![&*hit, setTarget: self];
                let _: () = msg_send![&*hit, setAction: sel!(pick:)];
                let _: () = msg_send![&*body, addSubview: &*hit];
                let _: () = msg_send![&*list, addSubview: &*row];
                rows.push(row);
            }
        }
        self.ivars().borrow_mut().rows = rows;
        self.highlight(true);
    }

    fn icon(&self, item: &Item, points: f64) -> Option<Retained<AnyObject>> {
        let key = (item.icon.clone(), points.to_bits());
        if let Some(image) = self.ivars().borrow().icons.get(&key) {
            return Some(image.clone());
        }
        let image = svg_image(&item.icon, points)?;
        self.ivars().borrow_mut().icons.insert(key, image.clone());
        Some(image)
    }

    pub(super) fn highlight(&self, reveal: bool) {
        let (rows, selected, list, m) = {
            let state = self.ivars().borrow();
            let Some(views) = &state.views else { return };
            (
                state.rows.clone(),
                state.selected,
                views.list.clone(),
                state.metrics,
            )
        };
        // SAFETY: the rows are NSBoxes in the flipped list.
        unsafe {
            for (at, row) in rows.iter().enumerate() {
                let _: () = msg_send![&**row, setTransparent: at != selected];
            }
            if reveal && rows.get(selected).is_some() {
                let y = selected as f64 * m.pitch();
                let frame = rect(0.0, y, m.width, m.row + 2.0 * m.list_padding);
                let _: bool = msg_send![&*list, scrollRectToVisible: frame];
            }
        }
    }

    pub(super) fn step(&self, by: isize) {
        {
            let mut state = self.ivars().borrow_mut();
            let count = state.shown.len() as isize;
            if count == 0 {
                return;
            }
            state.selected = (state.selected as isize + by).rem_euclid(count) as usize;
        }
        self.highlight(true);
    }

    pub(super) fn hover(&self, event: &AnyObject) {
        let Some(list) = self.ivars().borrow().views.as_ref().map(|v| v.list.clone()) else {
            return;
        };
        let window: Option<&AnyObject> = None;
        // SAFETY: NSEvent and NSView's documented API; a nil view means the window's space.
        let at: NSPoint = unsafe {
            let at: NSPoint = msg_send![event, locationInWindow];
            msg_send![&*list, convertPoint: at, fromView: window]
        };
        let m = self.ivars().borrow().metrics;
        let row = ((at.y - m.list_padding) / m.pitch()).floor();
        {
            let mut state = self.ivars().borrow_mut();
            if row < 0.0 || row as usize >= state.shown.len() || row as usize == state.selected {
                return;
            }
            state.selected = row as usize;
        }
        self.highlight(false);
    }

    pub(super) fn run(&self, at: usize) {
        let picked = {
            let state = self.ivars().borrow();
            state
                .shown
                .get(at)
                .and_then(|i| state.items.get(*i))
                .cloned()
                .zip(state.context.clone())
        };
        self.hide();
        let Some((item, context)) = picked else {
            return;
        };
        if item.front {
            self.show_main();
        }
        context.emit("run", serde_json::json!({ "id": item.id }));
    }
}

fn command_bar_rank(query: &str, entries: &[(String, String)]) -> Vec<usize> {
    crate::command_bar::rank::rank(query, entries)
}
