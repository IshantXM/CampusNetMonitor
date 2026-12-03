import { expect, test } from "@playwright/test";

const pauseForRecording = process.env.RECORD_DEMO === "1" ? 1700 : 0;

test.beforeEach(async ({ page, baseURL }, info) => {
  if (info.title.startsWith("landing")) return;
  const email = process.env.SMOKE_EMAIL, password = process.env.SMOKE_PASSWORD;
  if (!email || !password || !baseURL) throw new Error("Set SMOKE_EMAIL and SMOKE_PASSWORD to a provisioned test administrator");
  const session = await page.request.post("/api/auth/login", { headers: { origin: new URL(baseURL).origin }, data: { email, password } });
  expect(session.status()).toBe(200);
});

test("landing is a responsive, clearly labeled demo with working navigation", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await expect(page).toHaveTitle(/Campus Net Monitor/);
  await expect(page.getByRole("banner")).toHaveCSS("display", "grid");
  await expect(page.getByRole("heading", { level: 1, name: /Campus Infrastructure.*at Your Fingertips/i })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await expect(page.getByText("A Smarter Campus", { exact: true })).toBeInViewport();
  await expect(page.locator("body")).not.toContainText(/\blive\b|uptime|24\/7|real[- ]time/i);
  await expect(page.getByRole("link", { name: /Power & Water Incidents/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Hostel Maintenance/ })).toHaveAttribute("href", /category=hostel_maintenance/);
  if (process.env.LANDING_SCREENSHOT) await page.screenshot({ path: process.env.LANDING_SCREENSHOT, animations: "disabled" });
  await expect(page.getByText("Network Online", { exact: true })).toHaveCount(0);
  await page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/#about$/);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("link", { name: "View Dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Staff sign in" })).toBeVisible();
});

test("burger links reach each section and reduced motion disables fades", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [label, location, target] of [
    ["Home", "/", "Campus Infrastructure at Your Fingertips"], ["Network", "/dashboard?category=network_outage#incident-centre", "Incident centre"],
    ["Incidents", "/dashboard#incident-centre", "Incident centre"], ["Maintenance", "/dashboard?category=hostel_maintenance#incident-centre", "Incident centre"],
    ["About", "/#about", ""],
  ]) {
    await page.goto("/");
    await expect(page.locator(".route-frame")).toHaveCSS("animation-name", "none");
    await page.getByLabel("Open navigation").click();
    const nav = page.getByRole("navigation", { name: "Mobile navigation" });
    await nav.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(url => url.pathname + url.search + url.hash === location);
    if (target) await expect(page.getByRole("heading", { name: target, exact: true })).toBeVisible();
    else await expect(page.locator("#about")).toBeInViewport();
    await expect(nav).not.toBeVisible();
  }
  await page.goto("/dashboard");
  await expect(page.locator("header").getByText("RESEARCH DEMO", { exact: true })).toHaveCount(0);
  const nav = page.getByRole("navigation", { name: "Mobile navigation" });
  for (const [label, hash] of [["Overview", "overview"], ["Alerts", "alerts"], ["Devices", "devices"], ["Analytics", "model"], ["New report", "new-report"], ["User administration", "users"]]) {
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
  await expect(page.getByText("Synthetic campus records")).toBeVisible();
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
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await expect(page.getByRole("button", { name: "Submit report" })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
