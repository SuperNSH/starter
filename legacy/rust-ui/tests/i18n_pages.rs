use std::time::SystemTime;

use nsh_core::time::Clock;
use nsh_engine::{EngineConfig, Root};
use nsh_testing::{Headless, MemoryStorage};

fn open(app: &mut Headless, page: &str, marker: &str) -> Result<(), String> {
    app.press(&format!("id:page-{page}"))?;
    app.wait_for(marker)
}

fn pick_language(app: &mut Headless, choice: &str, done: &str) -> Result<(), String> {
    app.press("id:page-settings")?;
    app.wait_for("id:settings-appearance")?;
    app.press(&format!("role:button[{choice}]"))?;
    app.wait_for(done)?;
    app.back()
}

#[test]
fn the_pages_switch_to_chinese_and_back() -> Result<(), String> {
    let mut app = Headless::start(EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        storage: Some(MemoryStorage::new([])),
        ..EngineConfig::new(Root::of::<nsh_starter::App>())
    })
    .map_err(|e| e.to_string())?;
    app.wait_for("id:page-settings")?;

    pick_language(&mut app, "中文", "text:语言")?;
    app.wait_for("text:模板演示的所有内容，每项一页。")?;
    app.wait_for("text:页面")?;
    open(&mut app, "diagnostics", "text:能力")?;
    app.wait_for("text:启动示例任务")?;
    app.wait_for("text:还没有任务")?;
    app.back()?;
    open(&mut app, "analytics", "text:退款率")?;
    app.wait_for("text:按渠道")?;
    app.back()?;

    pick_language(&mut app, "English", "text:Language")?;
    app.wait_for("text:Everything the boilerplate demonstrates, one page each.")?;
    open(&mut app, "diagnostics", "text:Capabilities")?;
    app.wait_for("text:Start sample task")?;
    app.back()?;
    open(&mut app, "analytics", "text:Refund rate")?;
    app.wait_for("text:By channel")
}
