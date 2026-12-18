import { open, test } from "nsh/test";

const OUT = "docs/evidence/remote-screen";

async function capture(app: Awaited<ReturnType<typeof open>>, path: string) {
  try {
    await app.screenshot(`${OUT}/${path}`);
  } catch (error) {
    console.log(`skipped ${path}: ${error}`);
  }
}

test("the remote screen page in both appearances", async () => {
  const app = await open("../..", { colorScheme: "light" });
  await app.press("text:Remote screen");
  await app.waitFor("text:/Delivery status/");
  await capture(app, "page-light.png");
  await app.setColorScheme("dark");
  await app.waitFor("text:/Delivery status/");
  await capture(app, "page-dark.png");
});
