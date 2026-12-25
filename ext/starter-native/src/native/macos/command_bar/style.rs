use nsh_core::JsonValue;

fn text(value: &JsonValue, key: &str) -> String {
    value[key].as_str().unwrap_or_default().to_owned()
}

#[derive(Clone, Default)]
pub(super) struct Look {
    pub font: String,
    pub mono: String,
    pub ink: String,
    pub muted: String,
    pub highlight: String,
    pub keycap: String,
    pub line: String,
    pub search_icon: String,
    pub mark: String,
}

impl Look {
    pub(super) fn read(value: &JsonValue) -> Self {
        Self {
            font: text(value, "font"),
            mono: text(value, "mono"),
            ink: text(value, "ink"),
            muted: text(value, "muted"),
            highlight: text(value, "highlight"),
            keycap: text(value, "keycap"),
            line: text(value, "line"),
            search_icon: text(value, "searchIcon"),
            mark: text(value, "mark"),
        }
    }
}

#[derive(Clone, Copy, Default)]
pub(super) struct Metrics {
    pub width: f64,
    pub height: f64,
    pub corner: f64,
    pub row_corner: f64,
    pub chip_corner: f64,
    pub row: f64,
    pub row_gap: f64,
    pub row_side: f64,
    pub list_padding: f64,
    pub list_gap: f64,
    pub icon: f64,
    pub search_icon: f64,
    pub search_side: f64,
    pub search_block: f64,
    pub search_height: f64,
    pub search_inset: f64,
    pub chip_side: f64,
    pub chip_block: f64,
    pub footer: f64,
    pub footer_side: f64,
    pub line: f64,
    pub body: f64,
    pub caption: f64,
}

impl Metrics {
    pub(super) fn read(value: &JsonValue) -> Self {
        let number = |key: &str| value[key].as_f64().unwrap_or_default();
        Self {
            width: number("width"),
            height: number("height"),
            corner: number("corner"),
            row_corner: number("rowCorner"),
            chip_corner: number("chipCorner"),
            row: number("row"),
            row_gap: number("rowGap"),
            row_side: number("rowSide"),
            list_padding: number("listPadding"),
            list_gap: number("listGap"),
            icon: number("icon"),
            search_icon: number("searchIcon"),
            search_side: number("searchSide"),
            search_block: number("searchBlock"),
            search_height: number("searchHeight"),
            search_inset: number("searchInset"),
            chip_side: number("chipSide"),
            chip_block: number("chipBlock"),
            footer: number("footer"),
            footer_side: number("footerSide"),
            line: number("line"),
            body: number("body"),
            caption: number("caption"),
        }
    }

    pub(super) fn search_bar(&self) -> f64 {
        self.search_height + 2.0 * self.search_block
    }

    pub(super) fn list_height(&self) -> f64 {
        (self.height - self.search_bar() - self.line - self.footer).max(0.0)
    }

    pub(super) fn pitch(&self) -> f64 {
        self.row + self.list_gap
    }
}

#[derive(Clone, Default)]
pub(super) struct Words {
    pub name: String,
    pub placeholder: String,
    pub open: String,
    pub show: String,
    pub quit: String,
    pub hints: String,
    pub anywhere: String,
    pub empty: String,
}

impl Words {
    pub(super) fn read(value: &JsonValue) -> Self {
        Self {
            name: text(value, "name"),
            placeholder: text(value, "placeholder"),
            open: text(value, "open"),
            show: text(value, "show"),
            quit: text(value, "quit"),
            hints: text(value, "hints"),
            anywhere: text(value, "anywhere"),
            empty: text(value, "empty"),
        }
    }
}
