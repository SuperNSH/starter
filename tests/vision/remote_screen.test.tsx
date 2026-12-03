import { open, test } from "nsh/test";

test("the remote screen page in both appearances", async () => {
  const app = await open("../..", { colorScheme: "light" });
  await app.press("text:Remote screen");
  await app.waitFor("text:/Delivery status/");

  await app.screenshot("docs/evidence/remote-screen/page-light.png");
  await app.setColorScheme("dark");
  await app.waitFor("text:/Delivery status/");
  await app.screenshot("docs/evidence/remote-screen/page-dark.png");
});
