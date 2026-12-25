use nsh_platform_macos::objc2::{DefinedClass, msg_send, rc::Retained, runtime::AnyObject};
use nsh_platform_macos::objc2_foundation::NSSize;

use super::super::objc::{REGULAR, attributed, font};
use super::Controller;
use super::views::{
    ALIGN_RIGHT, channels, class, clear, label, ns_string, paint_color, rect, set_text, svg_image,
};

const STATUS_MARK: f64 = 22.0;
const HINT_GAP: f64 = 16.0;

impl Controller {
    pub(super) fn paint(&self) {
        self.retitle();
        let parts = {
            let state = self.ivars().borrow();
            state.views.as_ref().map(|v| {
                (
                    v.clone(),
                    state.look.clone(),
                    state.metrics,
                    state.words.clone(),
                )
            })
        };
        let Some((views, look, m, words)) = parts else {
            return;
        };
        let body = font(&look.font, m.body, REGULAR);
        let caption = font(&look.font, m.caption, REGULAR);
        let ink = paint_color(&look.ink);
        let muted = paint_color(&look.muted);
        let line = paint_color(&look.line);
        let (w, h) = (m.width, m.height);
        let bar = m.search_bar();
        let (r, g, b, _) = channels(&look.ink);
        let appearance = if r + g + b > 1.5 {
            "NSAppearanceNameDarkAqua"
        } else {
            "NSAppearanceNameAqua"
        };
        // SAFETY: NSWindow, NSView, NSImageView, NSTextField, NSBox and
        // NSAppearance's documented setters on the views `views()` made.
        unsafe {
            let appearance: Option<Retained<AnyObject>> = msg_send![
                class(c"NSAppearance"),
                appearanceNamed: &*ns_string(appearance)
            ];
            let _: () = msg_send![&*views.panel, setAppearance: appearance.as_deref()];
            let _: () = msg_send![&*views.panel, setContentSize: NSSize::new(w, h)];
            let _: () = msg_send![&*views.content, setFrame: rect(0.0, 0.0, w, h)];

            let side = m.search_icon;
            let _: () = msg_send![
                &*views.icon,
                setFrame: rect(m.search_side, h - (bar + side) / 2.0, side, side)
            ];
            if let Some(image) = svg_image(&look.search_icon, side) {
                let _: () = msg_send![&*views.icon, setImage: &*image];
            }
            let _: () = msg_send![&*views.icon, setContentTintColor: &*muted];

            let _: () = msg_send![&*views.field, setFont: &*body];
            let _: () = msg_send![&*views.field, setTextColor: &*ink];
            let placeholder = attributed(&words.placeholder, &body, &muted);
            let _: () = msg_send![&*views.field, setPlaceholderAttributedString: &*placeholder];
            let fitting: NSSize = msg_send![&*views.field, fittingSize];
            let tall = fitting.height.ceil();
            let x = m.search_side + side + 2.0 * m.search_inset;
            let _: () = msg_send![
                &*views.field,
                setFrame: rect(x, h - (bar + tall) / 2.0, w - x - m.search_side, tall)
            ];

            for (rule, y) in views
                .rules
                .iter()
                .zip([h - bar - m.line, m.footer - m.line])
            {
                let _: () = msg_send![&**rule, setFrame: rect(0.0, y, w, m.line)];
                let _: () = msg_send![&**rule, setFillColor: &*line];
            }

            let _: () = msg_send![
                &*views.scroll,
                setFrame: rect(0.0, m.footer, w, m.list_height())
            ];

            let room = m.footer - m.line;
            let half = w / 2.0 - m.footer_side;
            let _: () = msg_send![&*views.hints, setFrame: rect(m.footer_side, 0.0, half, room)];
            clear(&views.hints);
            let mut x = 0.0;
            for hint in words
                .hints
                .split("  ")
                .map(str::trim)
                .filter(|h| !h.is_empty())
            {
                let item = label();
                let size = set_text(&item, hint, &caption, &muted);
                let y = (room - size.height) / 2.0;
                let _: () = msg_send![&*item, setFrame: rect(x, y, size.width, size.height)];
                let _: () = msg_send![&*views.hints, addSubview: &*item];
                x += size.width + HINT_GAP;
            }
            let size = set_text(&views.anywhere, &words.anywhere, &caption, &muted);
            let _: () = msg_send![
                &*views.anywhere,
                setFrame: rect(w / 2.0, (room - size.height) / 2.0, half, size.height)
            ];
            let _: () = msg_send![&*views.anywhere, setAlignment: ALIGN_RIGHT];
        }
        views.ground.shape(w, h, m.corner, m.line, &line);
        self.refilter();
    }

    fn retitle(&self) {
        let (status, menu, words, mark) = {
            let state = self.ivars().borrow();
            (
                state.status.clone(),
                state.menu.clone(),
                state.words.clone(),
                state.look.mark.clone(),
            )
        };
        let (Some(status), Some(menu)) = (status, menu) else {
            return;
        };
        // SAFETY: NSStatusItem's `button`, NSButton's `setImage:` and NSMenuItem's `setTitle:`.
        unsafe {
            let button: Option<Retained<AnyObject>> = msg_send![&*status, button];
            if let Some(button) = button {
                let _: () = msg_send![&*button, setToolTip: &*ns_string(&words.name)];
                if let Some(image) = svg_image(&mark, STATUS_MARK) {
                    let _: () = msg_send![&*button, setImage: &*image];
                }
            }
            for (entry, title) in menu.iter().zip([&words.open, &words.show, &words.quit]) {
                let _: () = msg_send![&**entry, setTitle: &*ns_string(title)];
            }
        }
    }
}
