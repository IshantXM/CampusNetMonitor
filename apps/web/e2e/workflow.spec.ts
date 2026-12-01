import { expect, test } from "@playwright/test";

const pauseForRecording = process.env.RECORD_DEMO === "1" ? 1700 : 0;

test("landing is a responsive, clearly labeled demo with working navigation", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await expect(page).toHaveTitle(/Campus Net Monitor/);
  await expect(page.getByRole("banner")).toHaveCSS("display", "grid");
  await expect(page.getByRole("heading", { level: 1, name: "Campus Net Monitor" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await expect(page.getByText("Reliable & Scalable", { exact: true })).toBeInViewport();
  await expect(page.getByText(/active devices|network uptime|avg latency/i)).toHaveCount(0);
  const illustration = page.getByRole("img", { name: /glowing emerald Wi-Fi links/i });
  await expect(illustration).toBeVisible();
  await expect(illustration).toHaveJSProperty("naturalWidth", 1086);
  if (process.env.LANDING_SCREENSHOT) await page.screenshot({ path: process.env.LANDING_SCREENSHOT, animations: "disabled" });
  await page.getByText("Network Online", { exact: true }).click();
  await expect(page.getByText("Simulated network status")).toBeVisible();
  await page.getByRole("link", { name: "Learn More" }).click();
  await expect(page).toHaveURL(/#about$/);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("link", { name: "View Dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Campus incident review" })).toBeVisible();
});

test("burger links reach each section and reduced motion disables fades", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [label, location, target] of [
    ["Home", "/", "Campus Net Monitor"], ["Analytics", "/dashboard#model", "Research model"],
    ["Alerts", "/dashboard#incident-centre", "Incident centre"], ["Devices", "/dashboard#topology", "Campus topology"],
    ["About", "/#about", ""],
  ]) {
    await page.goto("/");
    await expect(page.locator(".route-frame")).toHaveCSS("animation-name", "none");
    await page.getByLabel("Open navigation").click();
    const nav = page.getByRole("navigation", { name: "Mobile navigation" });
    await nav.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(url => url.pathname + url.hash === location);
    if (target) await expect(page.getByRole("heading", { name: target, exact: true })).toBeVisible();
    else await expect(page.locator("#about")).toBeInViewport();
    await expect(nav).not.toBeVisible();
  }
  await page.goto("/dashboard");
  await expect(page.locator("header").getByText("RESEARCH DEMO", { exact: true })).toHaveCount(0);
  const nav = page.getByRole("navigation", { name: "Mobile navigation" });
  for (const [label, hash] of [["Overview", "overview"], ["Alerts", "incident-centre"], ["Devices", "topology"], ["Analytics", "model"], ["New demo report", "new-report"]]) {
    await page.getByLabel("Open navigation").click();
    await nav.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(url => url.hash === `#${hash}`);
    await expect(nav).not.toBeVisible();
  }
  await expect(page.getByRole("table", { name: /mean average precision/i }).getByRole("row")).toHaveCount(8);
  await page.getByLabel("Open navigation").click();
  await nav.getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(url => url.pathname + url.hash === "/");
});

test("report, review, record a note, and score archived telemetry", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  if (pauseForRecording) await page.waitForTimeout(pauseForRecording);
  await page.getByRole("link", { name: "View Dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Campus incident review" })).toBeVisible();
  await expect(page.getByText("Two separate data sources")).toBeVisible();
  if (pauseForRecording) await page.waitForTimeout(pauseForRecording);
  await page.getByRole("link", { name: "New demo report" }).click();
  await page.getByLabel("Location").selectOption("library-1");
  const complaint = `Fictional lab report: slow Wi-Fi at the library demo desk (${Date.now()}).`;
  await page.getByLabel("Fictional complaint").fill(complaint);
  if (pauseForRecording) await page.waitForTimeout(pauseForRecording);
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page.getByText(complaint)).toBeVisible();
  if (pauseForRecording) await page.waitForTimeout(pauseForRecording);
  const next = page.getByRole("button", { name: /Move to/ });
  // A prior smoke may have already moved today's grouped synthetic incident.
  const target = (await next.allTextContents())[0]?.replace("Move to ", "");
  if (target) {
    await next.click();
    await expect(page.getByText(new RegExp(`→ ${target}`)).first()).toBeVisible();
  }
  await page.getByLabel("Technician note").fill("Checked synthetic incident; no campus equipment connected.");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByText("Checked synthetic incident; no campus equipment connected.").first()).toBeVisible();
  await page.getByRole("checkbox", { name: "traffic" }).uncheck();
  await page.getByRole("button", { name: "Run inference" }).click();
  const result = page.getByRole("article", { name: "Latest research prediction" });
  await expect(result.getByText(/Missing: traffic/)).toBeVisible();
  await expect(result.getByText(/Dataset sample mesh-event/)).toBeVisible();
  await expect(result.getByText(/Not a probability/)).toBeVisible();
  if (pauseForRecording) { await result.scrollIntoViewIfNeeded(); await page.waitForTimeout(pauseForRecording * 2); }
  expect(errors).toEqual([]);
});

test("mobile layout and keyboard skip link", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await expect(page.getByRole("button", { name: "Submit report" })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
