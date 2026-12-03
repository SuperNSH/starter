pub fn nice_ceiling(value: f64) -> f64 {
    if value <= 0.0 {
        return 1.0;
    }
    let power = 10_f64.powf(value.log10().floor());
    [1.0, 2.0, 5.0, 10.0]
        .into_iter()
        .map(|step| step * power)
        .find(|top| *top >= value)
        .unwrap_or(10.0 * power)
}

pub fn thousands(n: u64) -> String {
    let digits = n.to_string();
    let mut out = String::new();
    for (at, ch) in digits.chars().enumerate() {
        if at > 0 && (digits.len() - at).is_multiple_of(3) {
            out.push(',');
        }
        out.push(ch);
    }
    out
}

pub fn money(dollars: f64) -> String {
    format!("${}", thousands(dollars.round().max(0.0) as u64))
}

pub fn cents(cents: u64) -> String {
    format!("${}.{:02}", thousands(cents / 100), cents % 100)
}

pub fn delta_label(delta: f64) -> String {
    signed(delta, "%")
}

pub fn points_label(delta: f64) -> String {
    signed(delta, " pp")
}

fn signed(delta: f64, unit: &str) -> String {
    let digits = format!("{:.1}", delta.abs());
    let sign = if delta < 0.0 && digits != "0.0" {
        "−"
    } else {
        "+"
    };
    format!("{sign}{digits}{unit}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn numbers_format_for_reading() {
        assert_eq!(thousands(1_234_567), "1,234,567");
        assert_eq!(money(999.6), "$1,000");
        assert_eq!(cents(123_450), "$1,234.50");
        assert_eq!(delta_label(-3.25), "−3.2%");
        assert_eq!(delta_label(4.0), "+4.0%");
        assert_eq!(delta_label(-0.04), "+0.0%");
        assert_eq!(points_label(-1.25), "−1.2 pp");
        assert_eq!(nice_ceiling(3_400.0), 5_000.0);
        assert_eq!(nice_ceiling(1_000.0), 1_000.0);
        assert_eq!(nice_ceiling(0.0), 1.0);
    }
}
