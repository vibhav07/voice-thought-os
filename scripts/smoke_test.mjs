import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "/tmp/pw-runner/node_modules/playwright/index.mjs";

const APP_URL = process.env.APP_URL || "http://localhost:5173";
const OUT_DIR = path.resolve("docs/screenshots");

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      // Ignore optional service worker registration warnings in headless localhost if any
      consoleErrors.push(text);
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(String(err));
  });

  await page.goto(APP_URL, { waitUntil: "networkidle" });
  const demoBtn = page.locator('[data-testid="demo-guest-btn"]');
  if (await demoBtn.isVisible().catch(() => false)) {
    await page.screenshot({
      path: path.join(OUT_DIR, "08-auth-portal.png"),
      fullPage: false,
    });
    await demoBtn.click();
  }
  await page.waitForSelector('[data-testid="thought-card"]', { timeout: 10000 });
  // Allow Recharts & Mermaid SVGs to render cleanly
  await page.waitForTimeout(1500);

  const initialCount = await page.locator('[data-testid="thought-card"]').count();
  console.log(`Initial seeded thought cards: ${initialCount}`);

  // Screenshot 1: Full inbox dashboard
  await page.screenshot({
    path: path.join(OUT_DIR, "01-inbox-dashboard.png"),
    fullPage: false,
  });

  // Test Simulate Voice Input
  await page.click('[data-testid="simulate-voice-btn"]');
  await page.waitForTimeout(1000);
  const afterSimCount = await page.locator('[data-testid="thought-card"]').count();
  console.log(`Cards after Simulate Voice Input: ${afterSimCount}`);
  if (afterSimCount <= initialCount) {
    throw new Error("Simulate Voice Input did not add a new thought card");
  }

  // Screenshot 3: Newly simulated capture + toast / top of inbox
  await page.screenshot({
    path: path.join(OUT_DIR, "03-capture-and-export.png"),
    fullPage: false,
  });

  // Filter by Charts to showcase auto-rendered Recharts + Mermaid diagrams
  await page.click('[data-testid="filter-chart"]');
  await page.waitForTimeout(1200);
  const chartCount = await page.locator('[data-testid="thought-card"]').count();
  console.log(`Chart cards rendered: ${chartCount}`);
  if (chartCount < 2) {
    throw new Error("Expected at least 2 chart/mermaid cards when filtering by chart");
  }

  // Screenshot 2: Auto-generated charts & Mermaid workflow (scroll so full charts are visible)
  await page.evaluate(() => window.scrollTo(0, 460));
  await page.waitForTimeout(300);
  await page.screenshot({
    path: path.join(OUT_DIR, "02-chart-rendering.png"),
    fullPage: false,
  });

  // Switch to Unified Graph tab & capture screenshot
  await page.click('[data-testid="nav-graph"]');
  await page.waitForTimeout(600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: path.join(OUT_DIR, "04-unified-graph.png"),
    fullPage: false,
  });

  // Switch to Roll Dice tab, roll once, and capture screenshot
  await page.click('[data-testid="nav-dice"]');
  await page.waitForTimeout(400);
  const rollBtn = page.getByRole("button", { name: /Roll the Dice/i });
  await rollBtn.click();
  await page.waitForTimeout(1500);
  await page.screenshot({
    path: path.join(OUT_DIR, "05-dice-pomodoro.png"),
    fullPage: false,
  });

  // Switch to Structure Your Life MCQ + Voice Card Deck tab
  await page.click('[data-testid="nav-life"]');
  await page.waitForTimeout(450);
  await page.screenshot({
    path: path.join(OUT_DIR, "07-structure-life.png"),
    fullPage: false,
  });

  // Mobile phone viewport check (iPhone 14 Pro size)
  const mobilePage = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await mobilePage.goto(APP_URL, { waitUntil: "networkidle" });
  const mDemoBtn = mobilePage.locator('[data-testid="demo-guest-btn"]');
  if (await mDemoBtn.isVisible().catch(() => false)) {
    await mDemoBtn.click();
  }
  await mobilePage.waitForSelector('[data-testid="thought-card"]', { timeout: 10000 });
  await mobilePage.waitForTimeout(800);
  await mobilePage.screenshot({
    path: path.join(OUT_DIR, "06-mobile-app.png"),
    fullPage: false,
  });
  await mobilePage.close();

  await browser.close();

  console.log(`Console errors: ${consoleErrors.length}`);
  if (consoleErrors.length > 0) console.log(consoleErrors);
  console.log(`Page errors: ${pageErrors.length}`);
  if (pageErrors.length > 0) console.log(pageErrors);

  if (pageErrors.length > 0) {
    process.exit(1);
  }
  if (consoleErrors.length > 0) {
    process.exit(1);
  }
  console.log("Playwright smoke test PASSED with 0 console errors.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
