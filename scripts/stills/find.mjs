#!/usr/bin/env node
// Lists the video files a project page plays, for the daily run in
// docs/THE-STILLS.md. Most studio sites load the film with JavaScript, so it
// isn't in the HTML: this opens the page and watches what it asks for.
//
//   node scripts/stills/find.mjs <project page>
//
// Read the site's robots.txt before using it. If the page asks to confirm a
// person is there, that is a no: report it and stop.
// Playwright is not a dependency; it uses the one the session comes with.

import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const page = process.argv[2];
if (!page) {
  console.error("Give it the address of a project page.");
  process.exit(1);
}
const globals = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
const { chromium } = createRequire(path.join(globals, "x.js"))("playwright");

const found = new Set();
const browser = await chromium.launch();
try {
  const tab = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  tab.on("request", (request) => {
    const url = request.url();
    if (/\.(mp4|webm|mov|m3u8)(\?|$)/i.test(url) && !/\/manifest-|manifest-.*mux\.com/.test(url)) {
      found.add(url);
    }
  });
  await tab.goto(page, { waitUntil: "domcontentloaded", timeout: 20000 });
  await tab.waitForTimeout(4000);
  for (let i = 0; i < 4; i++) {
    await tab.mouse.wheel(0, 1200);
    await tab.waitForTimeout(1000);
  }
  for (const src of await tab.locator("iframe").evaluateAll((els) => els.map((el) => el.src))) {
    if (/player\.vimeo\.com|youtube/.test(src)) console.log(`embed (needs a file): ${src}`);
  }
  console.log(`title: ${await tab.title()}`);
} finally {
  await browser.close();
}
for (const url of found) console.log(url);
if (!found.size) console.log("No open video on that page.");
