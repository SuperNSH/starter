use nsh_core::prelude::*;

use super::sign_up::sign_up_page;

pub fn forms_page() -> impl IntoElement {
    sign_up_page()
}
