import { expect, open, test } from "nsh/test";

test("render_time_calls_answer_on_macos_without_a_reactive_runtime", async () => {
  const app = await open("./native_app.tsx", { clock: {}, platform: "macos" });
  const host = { macos: "mac:true ios:false platform:macOS", windows: "mac:false ios:false platform:Windows", linux: "mac:false ios:false platform:Linux" };
  expect(app.texts()).toContain(host[process.platform as keyof typeof host]);
});
