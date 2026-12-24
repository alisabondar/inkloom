// Saves a full-page screenshot of every screen, to compare before and after a styling change.
// It only opens pages and switches tabs; it never submits a form.
//
//   node scripts/capture-screens.mjs --set signed-out --out shots/studio-table/before
//   node scripts/capture-screens.mjs --set signed-in  --out shots/studio-table/before
//
// signed-out needs a production build on port 3100. signed-in needs the dev server on port 3000 with
// DEV_AUTH_BYPASS=true and at least one saved template. --base <url> points either one elsewhere.
// --concepts <path> adds a concepts page, which needs real generation ids:
//   --concepts "/create/concepts?batch=<id>&ids=<id>,<id>"
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
};
const SET = option("--set");
const OUT = option("--out");
const CONCEPTS = option("--concepts");
if (!["signed-out", "signed-in"].includes(SET) || !OUT) {
  console.error("Usage: node scripts/capture-screens.mjs --set signed-out|signed-in --out <dir> [--base <url>] [--concepts <path>]");
  process.exit(1);
}
const BASE = option("--base", SET === "signed-out" ? "http://localhost:3100" : "http://localhost:3000").replace(/\/$/, "");

const VIEWPORTS = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };
const SCREENS = {
  "signed-out": [
    ["home", "/"],
    ["gallery", "/gallery"],
    ["signin", "/signin"],
    ["signin-error", "/signin?error=link"],
    ["signup", "/signup"],
    ["reset", "/reset"],
    ["create", "/create"],
    ["not-found", "/t/00000000-0000-4000-8000-000000000000"],
  ],
  "signed-in": [
    ["projects", "/projects"],
    ["settings", "/settings"],
    ["create-medium", "/create"],
    ["create-idea", "/create?medium=watercolor&idea=A%20river%20valley"],
    ...(CONCEPTS ? [["concepts", CONCEPTS]] : []),
  ],
};

const dir = join(OUT, SET);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
let missingTemplate = false;

async function captureAll([device, viewport]) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce", colorScheme: "light" });
  const page = await context.newPage();

  const shoot = async (name) => {
    // The dev server's badge isn't part of the screen.
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await page.evaluate(async () => {
      // The server prints the year in the footer; pin it so sets taken in different years match.
      const year = document.querySelector("footer span");
      if (year) year.textContent = year.textContent.replace(/© \d{4}/, "© 2026");
      // Lazy images only load once they are near the viewport.
      document.querySelectorAll("img[loading=lazy]").forEach((img) => { img.loading = "eager"; });
      await document.fonts.ready;
      await Promise.all([...document.images].map((img) => img.complete || new Promise((done) => { img.onload = img.onerror = done; })));
    });
    await page.screenshot({ path: join(dir, `${name}-${device}.png`), fullPage: true, animations: "disabled" });
    console.log(`${name}-${device}`);
  };
  const open = (path) => page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });

  for (const [name, path] of SCREENS[SET]) {
    await open(path);
    if (name === "concepts") await page.locator("li[data-status=succeeded]").first().waitFor();
    await shoot(name);
  }

  if (SET === "signed-in") {
    await open("/projects");
    const link = page.locator('a[href^="/t/"]').first();
    if (!(await link.count())) {
      missingTemplate = true;
    } else {
      // The workspace says when it's ready, so there's no need for the network to go quiet.
      await page.goto(`${BASE}${await link.getAttribute("href")}`);
      // Ready once the preset previews and the sheet have been drawn from the concept image.
      await page.getByRole("button", { name: "Download PNG", disabled: false }).waitFor();
      await page.getByText("redrawing…").waitFor({ state: "detached" });
      await shoot("workspace-sheet");
      await page.getByRole("tab", { name: "Plan" }).click();
      await shoot("workspace-plan");
      await page.emulateMedia({ media: "print" });
      await shoot("workspace-print");
    }
  }
  await context.close();
}

await Promise.all(Object.entries(VIEWPORTS).map(captureAll));
await browser.close();
if (missingTemplate) {
  console.error("No template to capture: workspace skipped");
  process.exit(1);
}
