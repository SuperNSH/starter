use std::cell::Cell;
use std::rc::Rc;

use nsh_base::ColorPickerEvent;
use nsh_base::rich_editor::view::{RichEditor, RichEditorApi, RichEditorChange, RichEditorElement};
use nsh_base::{
    CalendarElement, CalendarValue, CheckboxElement, ColorPickerElement, ComboboxElement, Date,
    DatePickerElement, DatePickerValue, DateTime, EditorElement, Input, NumberInputElement,
    OtpInputElement, PickedDate, RadioElement, SelectElement, SliderElement, SliderValue,
    SwitchElement, TimeFieldElement, TimeOfDay, ToggleElement,
};
use nsh_core::JsonValue;
use nsh_core::prelude::*;

use crate::field::Field;

pub trait BindField {
    fn bind(self, input: Input) -> Input;
}

impl<H: Clone + PartialEq + 'static> BindField for Field<H, String> {
    fn bind(self, input: Input) -> Input {
        let reference = element_ref();
        self.bind_input(reference);
        input
            .element_ref(&reference)
            .value(move || self.value())
            .on_change(move |text: &str| self.handle_change(text.to_owned()))
            .on_blur(move || self.handle_blur())
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, bool> {
    pub fn bind_switch(self, switch: SwitchElement) -> SwitchElement {
        switch
            .checked(move || self.value())
            .on_change(move |next: &bool| self.handle_change(*next))
    }

    pub fn bind_checkbox(self, checkbox: CheckboxElement) -> CheckboxElement {
        checkbox
            .checked(move || self.value())
            .on_change(move |next: &bool| self.handle_change(*next))
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, Option<SharedString>> {
    pub fn bind_select(self, select: SelectElement) -> SelectElement {
        select
            .value(move || self.value())
            .on_change(move |next: &Option<SharedString>| self.handle_change(next.clone()))
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, Option<f64>> {
    pub fn bind_number_input(self, input: NumberInputElement) -> NumberInputElement {
        input
            .value(move || self.value())
            .on_change(move |next: &Option<f64>| self.handle_change(*next))
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, bool> {
    pub fn bind_toggle(self, toggle: ToggleElement) -> ToggleElement {
        toggle
            .pressed(move || self.value())
            .on_change(move |next: &bool| self.handle_change(*next))
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, Option<Vec<SharedString>>> {
    pub fn bind_combobox(self, combobox: ComboboxElement) -> ComboboxElement {
        combobox
            .value(move || self.value())
            .on_change(move |next: &Vec<SharedString>| self.handle_change(Some(next.clone())))
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, Option<SharedString>> {
    pub fn bind_editor(self, editor: EditorElement) -> EditorElement {
        editor
            .value(move || self.value())
            .on_change(move |next: &SharedString| self.handle_change(Some(next.clone())))
    }
}

impl<H: Clone + PartialEq + 'static, T: Clone + PartialEq + 'static> Field<H, Vec<T>> {
    pub fn bind_toggle_item(self, item: T, toggle: ToggleElement) -> ToggleElement {
        let shown = item.clone();
        toggle
            .pressed(move || self.value().contains(&shown))
            .on_change(move |next: &bool| {
                let mut list = self.value_untracked();
                list.retain(|value| value != &item);
                if *next {
                    list.push(item.clone());
                }
                self.handle_change(list);
            })
    }
}

impl<H: Clone + PartialEq + 'static, T: Clone + PartialEq + 'static> Field<H, T> {
    pub fn bind_radio(self, option: T, radio: RadioElement) -> RadioElement {
        let shown = option.clone();
        radio
            .checked(move || self.value() == shown)
            .on_change(move |next: &bool| {
                if *next {
                    self.handle_change(option.clone());
                }
            })
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, Option<SharedString>> {
    pub fn bind_otp_input(self, otp: OtpInputElement) -> OtpInputElement {
        otp.value(move || self.value())
            .on_change(move |next: &SharedString| self.handle_change(Some(next.clone())))
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, Option<SliderValue>> {
    pub fn bind_slider(self, slider: SliderElement) -> SliderElement {
        slider
            .value(move || self.value())
            .on_change(move |next: &SliderValue| self.handle_change(Some(*next)))
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, Date> {
    pub fn bind_calendar(self, calendar: CalendarElement) -> CalendarElement {
        calendar
            .value(move || CalendarValue::from(self.value()))
            .on_change(move |next: &Date| self.handle_change(*next))
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, DateTime> {
    pub fn bind_date_picker(self, picker: DatePickerElement) -> DatePickerElement {
        picker
            .value(move || DatePickerValue::from(self.value()))
            .on_change(move |picked: &PickedDate| self.handle_change(picked.value))
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, Option<TimeOfDay>> {
    pub fn bind_time_field(self, time: TimeFieldElement) -> TimeFieldElement {
        time.value(move || self.value())
            .on_change(move |next: &TimeOfDay| self.handle_change(Some(*next)))
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, Option<Hsla>> {
    pub fn bind_color_picker(self, picker: ColorPickerElement) -> ColorPickerElement {
        picker
            .value(move || self.value())
            .on_change(move |event: &ColorPickerEvent| {
                if let ColorPickerEvent::Change(color, _formatted) = event {
                    self.handle_change(Some(*color));
                }
            })
    }
}

impl<H: Clone + PartialEq + 'static> Field<H, Option<JsonValue>> {
    pub fn bind_rich_editor(self, editor: RichEditorElement) -> RichEditorElement {
        let reference = component_ref::<RichEditor>();
        let newest = Rc::new(Cell::new(0u64));
        editor
            .component_ref(&reference)
            .content(move || self.value())
            .on_change(move |change: &RichEditorChange| {
                if change.revision < newest.get() {
                    return;
                }
                newest.set(change.revision);
                if let Some(api) = reference.api::<RichEditorApi>() {
                    self.handle_change(Some(api.doc_json()));
                }
            })
    }
}
