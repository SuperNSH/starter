import { expect, open, test } from "nsh/test";

test("render_time_calls_answer_on_macos_without_a_reactive_runtime", async () => {
  const app = await open("./native_app.tsx", { clock: {}, platform: "macos" });
  expect(app.texts()).toContain("mac:true ios:false platform:macOS");
});
