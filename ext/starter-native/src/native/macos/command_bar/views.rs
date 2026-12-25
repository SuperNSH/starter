use nsh_core::{Color, Hsla};
use nsh_platform_macos::{
    objc2::{
        msg_send,
        rc::Retained,
        runtime::{AnyClass, AnyObject, Bool, ClassBuilder, Sel},
    },
    objc2_foundation::{NSPoint, NSRect, NSSize},
};

pub(super) use super::super::objc::{class, ns_string, string_value};

// why: AppKit numbers its text alignments differently on Intel and on Apple silicon (NSText.h).
pub(super) const ALIGN_RIGHT: isize = if cfg!(target_arch = "aarch64") { 2 } else { 1 };

// why: a Retina backing store holds two pixels per point.
const PIXELS_PER_POINT: f64 = 2.0;

pub(super) fn rect(x: f64, y: f64, w: f64, h: f64) -> NSRect {
    NSRect::new(NSPoint::new(x, y), NSSize::new(w, h))
}

pub(super) fn channels(hex: &str) -> (f64, f64, f64, f64) {
    Hsla::parse_hex(hex)
        .ok()
        .map_or((0.0, 0.0, 0.0, 0.0), |c| Color::from(c).to_f64())
}

pub(super) fn paint_color(hex: &str) -> Retained<AnyObject> {
    let (r, g, b, a) = channels(hex);
    // SAFETY: NSColor's documented factory.
    unsafe {
        msg_send![
            class(c"NSColor"),
            colorWithSRGBRed: r,
            green: g,
            blue: b,
            alpha: a
        ]
    }
}

pub(super) fn svg_image(markup: &str, points: f64) -> Option<Retained<AnyObject>> {
    let pixels = (points * PIXELS_PER_POINT).round() as u32;
    let raster = nsh_core::svg::rasterize(markup.as_bytes(), pixels).ok()?;
    let (width, height) = (raster.width as usize, raster.height as usize);
    if width == 0 || height == 0 {
        return None;
    }
    // SAFETY: NSBitmapImageRep allocates its own premultiplied RGBA rows
    // (null planes); each row is copied within `bytesPerRow * height`.
    unsafe {
        let rep: Option<Retained<AnyObject>> = msg_send![
            msg_send![class(c"NSBitmapImageRep"), alloc],
            initWithBitmapDataPlanes: std::ptr::null_mut::<*mut u8>(),
            pixelsWide: width as isize,
            pixelsHigh: height as isize,
            bitsPerSample: 8_isize,
            samplesPerPixel: 4_isize,
            hasAlpha: true,
            isPlanar: false,
            colorSpaceName: &*ns_string("NSDeviceRGBColorSpace"),
            bytesPerRow: (width * 4) as isize,
            bitsPerPixel: 32_isize
        ];
        let rep = rep?;
        let data: *mut u8 = msg_send![&*rep, bitmapData];
        if data.is_null() {
            return None;
        }
        let stride: isize = msg_send![&*rep, bytesPerRow];
        let stride = stride as usize;
        let rows = std::slice::from_raw_parts_mut(data, stride * height);
        for (row, source) in raster.pixels.chunks_exact(width * 4).enumerate() {
            rows[row * stride..row * stride + width * 4].copy_from_slice(source);
        }
        let size = NSSize::new(points, points);
        let image: Retained<AnyObject> =
            msg_send![msg_send![class(c"NSImage"), alloc], initWithSize: size];
        let _: () = msg_send![&*image, addRepresentation: &*rep];
        let _: () = msg_send![&*image, setTemplate: true];
        Some(image)
    }
}

pub(super) unsafe fn clear(view: &AnyObject) {
    // SAFETY: the caller's promise that `view` is an NSView.
    unsafe {
        let subviews: Retained<AnyObject> = msg_send![view, subviews];
        let count: usize = msg_send![&*subviews, count];
        let subviews: Vec<Retained<AnyObject>> = (0..count)
            .map(|at| msg_send![&*subviews, objectAtIndex: at])
            .collect();
        for subview in subviews {
            let _: () = msg_send![&*subview, removeFromSuperview];
        }
    }
}

pub(super) fn label() -> Retained<AnyObject> {
    // SAFETY: NSTextField's documented factory and setter.
    unsafe {
        let label: Retained<AnyObject> =
            msg_send![class(c"NSTextField"), labelWithString: &*ns_string("")];
        let _: () = msg_send![&*label, setLineBreakMode: 4_usize];
        label
    }
}

pub(super) unsafe fn set_text(
    label: &AnyObject,
    text: &str,
    font: &AnyObject,
    color: &AnyObject,
) -> NSSize {
    // SAFETY: the caller's promise that `label` is an NSTextField.
    unsafe {
        let _: () = msg_send![label, setStringValue: &*ns_string(text)];
        let _: () = msg_send![label, setFont: font];
        let _: () = msg_send![label, setTextColor: color];
        let size: NSSize = msg_send![label, fittingSize];
        NSSize::new(size.width.ceil(), size.height.ceil())
    }
}

pub(super) unsafe fn fill_box(frame: NSRect, corner: f64, hex: &str) -> Retained<AnyObject> {
    // SAFETY: NSBox's documented initializer and setters.
    unsafe {
        let made: Retained<AnyObject> =
            msg_send![msg_send![class(c"NSBox"), alloc], initWithFrame: frame];
        let _: () = msg_send![&*made, setBoxType: 4_usize];
        let _: () = msg_send![&*made, setTitlePosition: 0_usize];
        let _: () = msg_send![&*made, setBorderWidth: 0.0_f64];
        let _: () = msg_send![&*made, setCornerRadius: corner];
        let _: () = msg_send![&*made, setContentViewMargins: NSSize::new(0.0, 0.0)];
        let _: () = msg_send![&*made, setFillColor: &*paint_color(hex)];
        made
    }
}

pub(super) fn yes_subclass(
    name: &std::ffi::CStr,
    superclass: &std::ffi::CStr,
    selector: Sel,
) -> &'static AnyClass {
    if let Some(made) = AnyClass::get(name) {
        return made;
    }
    extern "C-unwind" fn yes(_this: &AnyObject, _cmd: Sel) -> Bool {
        Bool::YES
    }
    let mut builder =
        ClassBuilder::new(name, class(superclass)).expect("a new class name for the bar");
    // SAFETY: the method's signature is the getter's (`-(BOOL)x`).
    unsafe {
        builder.add_method(selector, yes as extern "C-unwind" fn(_, _) -> _);
    }
    builder.register()
}
