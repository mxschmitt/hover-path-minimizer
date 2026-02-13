/**
 * CDP recording + frame-diff analysis tool using Playwright.
 *
 * Mouse events stream to Node.js in real-time via exposeFunction.
 * Frame diffs are computed on-the-fly as screencast frames arrive.
 * Navigations are tracked via CDP Page.navigatedWithinDocument (SPA)
 * and Playwright's framenavigated (full page loads).
 *
 * Outputs:
 *   recordings/<session>/
 *     frames/        — JPEG screencast frames
 *     events.json    — all mouse events with relevant: true/false
 *     analysis.json  — frame diff results
 *     replay.ts      — standalone Playwright script that replays
 *                       only the relevant hovers, clicks, and navigations
 *
 * Usage:
 *   npm run record
 *   npm run record -- --scenario apple-menu
 *   npm run record -- --url https://apple.com
 */

import { chromium } from "playwright";
import sharp from "sharp";
import fs from "fs/promises";
import path from "path";
import type {
  RecordedMouseEvent,
  FrameDiff,
  AnalysisResult,
} from "./types";

// ── Thresholds ──

const CURSOR_RADIUS = 150;
const MIN_CURSOR_CHANGE = 800;
const PIXEL_NOISE_FLOOR = 25;

// ── CLI ──

function arg(flag: string, fallback: string): string {
  const i = process.argv.indexOf(flag);
  return i !== -1 && i + 1 < process.argv.length
    ? process.argv[i + 1]
    : fallback;
}

const scenarioId = arg("--scenario", "");
const baseUrl = arg("--url", "http://localhost:5173");
const TARGET_URL = scenarioId
  ? `${baseUrl}/example/${scenarioId}`
  : baseUrl;
const OUTPUT_DIR = arg("--output", "recordings");
const VIEWPORT_W = 1280;
const VIEWPORT_H = 800;

// ── Frame diff ──

async function diffFrames(
  prevB64: string,
  currB64: string,
  cursorX: number,
  cursorY: number,
): Promise<{ cursorRegionChange: number }> {
  // Compute crop box around cursor, clamped to viewport
  const left = Math.max(0, cursorX - CURSOR_RADIUS);
  const top = Math.max(0, cursorY - CURSOR_RADIUS);
  const right = Math.min(VIEWPORT_W, cursorX + CURSOR_RADIUS);
  const bottom = Math.min(VIEWPORT_H, cursorY + CURSOR_RADIUS);
  const cropW = right - left;
  const cropH = bottom - top;

  if (cropW <= 0 || cropH <= 0) return { cursorRegionChange: 0 };

  const extractRegion = { left, top, width: cropW, height: cropH };

  const { data: raw1, info } = await sharp(Buffer.from(prevB64, "base64"))
    .resize(VIEWPORT_W, VIEWPORT_H, { fit: "fill" })
    .extract(extractRegion)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const raw2 = await sharp(Buffer.from(currB64, "base64"))
    .resize(VIEWPORT_W, VIEWPORT_H, { fit: "fill" })
    .extract(extractRegion)
    .raw()
    .toBuffer();

  const pixels = info.width * info.height;
  const ch = info.channels;
  let cursorRegionChange = 0;

  for (let i = 0; i < pixels; i++) {
    const idx = i * ch;
    const dr = Math.abs(raw1[idx] - raw2[idx]);
    const dg = Math.abs(raw1[idx + 1] - raw2[idx + 1]);
    const db = Math.abs(raw1[idx + 2] - raw2[idx + 2]);
    if (dr < PIXEL_NOISE_FLOOR && dg < PIXEL_NOISE_FLOOR && db < PIXEL_NOISE_FLOOR) continue;
    cursorRegionChange += dr + dg + db;
  }

  return { cursorRegionChange };
}

// ── Replay script generation ──

interface ReplayAction {
  type: "goto" | "move" | "click";
  timestamp: number;
  x?: number;
  y?: number;
  url?: string;
  comment?: string;
}

function buildActions(
  _initialUrl: string,
  navigations: Array<{ timestamp: number; url: string }>,
  frameDiffs: FrameDiff[],
  mouseEvents: RecordedMouseEvent[],
): ReplayAction[] {
  const actions: ReplayAction[] = [];

  // Navigations that happened during recording
  for (const nav of navigations) {
    actions.push({
      type: "goto",
      timestamp: nav.timestamp,
      url: nav.url,
      comment: `navigate to ${nav.url}`,
    });
  }

  // Relevant hover positions from frame diffs
  for (const fd of frameDiffs) {
    if (!fd.relevant) continue;
    actions.push({
      type: "move",
      timestamp: fd.timestamp,
      x: fd.cursorX,
      y: fd.cursorY,
      comment: `hover — visual change (frame ${fd.frameIndex}, Δ=${fd.cursorRegionChange})`,
    });
  }

  // All clicks (always intentional, regardless of frame-diff relevance)
  for (const ev of mouseEvents) {
    if (ev.type !== "click") continue;
    const locatorHint = ev.locator ? ` → page.${ev.locator}` : "";
    actions.push({
      type: "click",
      timestamp: ev.timestamp,
      x: ev.x,
      y: ev.y,
      comment: `click at (${ev.x}, ${ev.y})${locatorHint}`,
    });
  }

  actions.sort((a, b) => a.timestamp - b.timestamp);

  // Deduplicate consecutive moves within 20px and 300ms
  const deduped: ReplayAction[] = [];
  for (const action of actions) {
    const prev = deduped[deduped.length - 1];
    if (
      prev &&
      prev.type === "move" &&
      action.type === "move" &&
      Math.abs((prev.x ?? 0) - (action.x ?? 0)) < 20 &&
      Math.abs((prev.y ?? 0) - (action.y ?? 0)) < 20 &&
      action.timestamp - prev.timestamp < 300
    ) {
      deduped[deduped.length - 1] = action; // keep the later one
    } else {
      deduped.push(action);
    }
  }

  return deduped;
}

function generateScript(
  initialUrl: string,
  actions: ReplayAction[],
  viewportW: number,
  viewportH: number,
): string {
  const lines: string[] = [];

  lines.push(`import { chromium } from "playwright";`);
  lines.push(``);
  lines.push(`(async () => {`);
  lines.push(`  const browser = await chromium.launch({ headless: false });`);
  lines.push(`  const context = await browser.newContext({`);
  lines.push(`    viewport: { width: ${viewportW}, height: ${viewportH} },`);
  lines.push(`  });`);
  lines.push(`  const page = await context.newPage();`);
  lines.push(``);
  lines.push(`  // Initial navigation`);
  lines.push(`  await page.goto(${JSON.stringify(initialUrl)}, { waitUntil: "networkidle" });`);
  lines.push(`  await page.waitForTimeout(500);`);

  let prevTimestamp = 0;

  for (let i = 0; i < actions.length; i++) {
    const action = actions[i];
    const gap = action.timestamp - prevTimestamp;

    // Wait between actions (clamp to 50–3000ms)
    if (i > 0 && gap > 50) {
      const wait = Math.min(gap, 3000);
      lines.push(`  await page.waitForTimeout(${wait});`);
    }

    lines.push(``);
    lines.push(`  // ${action.comment}`);

    switch (action.type) {
      case "goto":
        lines.push(`  await page.goto(${JSON.stringify(action.url)}, { waitUntil: "networkidle" });`);
        lines.push(`  await page.waitForTimeout(500);`);
        break;
      case "move":
        lines.push(`  await page.mouse.move(${action.x}, ${action.y}, { steps: 5 });`);
        // After a hover, wait at least 150ms for effects to trigger
        {
          const next = actions[i + 1];
          const dwell = next
            ? Math.min(Math.max(next.timestamp - action.timestamp, 150), 2000)
            : 300;
          lines.push(`  await page.waitForTimeout(${dwell});`);
        }
        break;
      case "click":
        lines.push(`  await page.mouse.click(${action.x}, ${action.y});`);
        break;
    }

    prevTimestamp = action.timestamp;
  }

  lines.push(``);
  lines.push(`  await context.close();`);
  lines.push(`  await browser.close();`);
  lines.push(`})();`);
  lines.push(``);

  return lines.join("\n");
}

// ── Main ──

async function main() {
  const sessionId = new Date().toISOString().replace(/[:.]/g, "-");
  const sessionDir = path.join(OUTPUT_DIR, sessionId);
  const framesDir = path.join(sessionDir, "frames");
  await fs.mkdir(framesDir, { recursive: true });

  console.log(`Launching Chromium → ${TARGET_URL}`);

  const browser = await chromium.launch({
    headless: false,
    args: [`--window-size=${VIEWPORT_W},${VIEWPORT_H + 100}`],
  });

  const context = await browser.newContext({
    viewport: { width: VIEWPORT_W, height: VIEWPORT_H },
  });

  // ── Stream mouse events to Node via exposeFunction ──
  const mouseEvents: RecordedMouseEvent[] = [];
  const t0 = Date.now();

  await context.exposeFunction(
    "__recordMouse",
    (x: number, y: number, type: string, locator?: string) => {
      mouseEvents.push({
        timestamp: Date.now() - t0,
        x,
        y,
        type: type as RecordedMouseEvent["type"],
        ...(locator ? { locator } : {}),
      });
    },
  );

  const page = await context.newPage();
  await page.goto(TARGET_URL, { waitUntil: "networkidle" });

  // Attach mouse listeners — clicks also capture a locator hint.
  // Must be a string to prevent tsx/esbuild from injecting __name into
  // the browser context where it doesn't exist.
  const listenerScript = `(function() {
    function genLoc(el) {
      if (!el || el === document.body || el === document.documentElement) return null;
      var role = el.getAttribute("role") || el.ariaRoleDescription;
      var label = el.getAttribute("aria-label") || el.innerText;
      if (label) label = label.replace(/[\\r\\n\\t]+/g, " ").replace(/ {2,}/g, " ").trim();
      if (label && label.length > 40) label = label.slice(0, 40) + "\\u2026";
      var testId = el.getAttribute("data-testid") || el.getAttribute("data-test-id");
      if (testId) return 'getByTestId("' + testId + '")';
      if (role && label) return 'getByRole("' + role + '", { name: "' + label.replace(/"/g, '\\\\"') + '" })';
      var tag = el.tagName.toLowerCase();
      if ((tag === "button" || tag === "a") && label) return 'getByRole("' + (tag === "a" ? "link" : "button") + '", { name: "' + label.replace(/"/g, '\\\\"') + '" })';
      if (label && tag !== "div" && tag !== "span") return 'getByText("' + label.replace(/"/g, '\\\\"') + '")';
      if (el.id) return 'locator("#' + el.id + '")';
      if (el.className && typeof el.className === "string") {
        var cls = el.className.trim().split(/\\s+/)[0];
        if (cls) return 'locator("' + tag + '.' + cls + '")';
      }
      return 'locator("' + tag + '")';
    }
    function onMove(e)  { window.__recordMouse(e.clientX, e.clientY, e.type); }
    function onClick(e) { window.__recordMouse(e.clientX, e.clientY, e.type, genLoc(e.target)); }
    document.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("click",     onClick);
    document.addEventListener("mousedown", onMove);
    document.addEventListener("mouseup",   onMove);
  })()`;
  await page.addInitScript(listenerScript);
  await page.evaluate(listenerScript);

  // ── CDP screencast + on-the-fly analysis ──
  const cdp = await context.newCDPSession(page);

  // ── Track navigations ──
  const navigations: Array<{ timestamp: number; url: string }> = [];
  let recordingActive = false;
  let lastKnownUrl = TARGET_URL;

  // SPA navigations (pushState / replaceState — e.g. React Router)
  cdp.on(
    "Page.navigatedWithinDocument",
    (params: { url: string }) => {
      if (!recordingActive) return;
      if (params.url !== lastKnownUrl) {
        navigations.push({ timestamp: Date.now() - t0, url: params.url });
        lastKnownUrl = params.url;
        console.log(`  nav → ${params.url}`);
      }
    },
  );

  // Full page navigations (link clicks that cause a full load, address bar)
  page.on("framenavigated", (frame) => {
    if (!recordingActive) return;
    if (frame !== page.mainFrame()) return;
    const url = frame.url();
    if (url !== lastKnownUrl && url !== "about:blank") {
      navigations.push({ timestamp: Date.now() - t0, url });
      lastKnownUrl = url;
      console.log(`  nav → ${url}`);
    }
  });

  const frameDiffs: FrameDiff[] = [];
  const relevantWindows: AnalysisResult["relevantWindows"] = [];
  let frameCount = 0;
  let prevFrameData: string | null = null;
  let prevFrameTimestamp = 0;

  let processingChain = Promise.resolve();

  cdp.on(
    "Page.screencastFrame",
    (params: { data: string; sessionId: number }) => {
      const frameIdx = frameCount++;
      const frameTimestamp = Date.now() - t0;
      const data = params.data;

      cdp.send("Page.screencastFrameAck", { sessionId: params.sessionId });

      processingChain = processingChain.then(async () => {
        await fs.writeFile(
          path.join(framesDir, `${String(frameIdx).padStart(4, "0")}.jpg`),
          Buffer.from(data, "base64"),
        );

        if (prevFrameData !== null) {
          const windowEvents = mouseEvents.filter(
            (e) =>
              e.timestamp >= prevFrameTimestamp &&
              e.timestamp <= frameTimestamp,
          );

          let cx: number;
          let cy: number;
          if (windowEvents.length > 0) {
            cx = Math.round(
              windowEvents.reduce((s, e) => s + e.x, 0) /
                windowEvents.length,
            );
            cy = Math.round(
              windowEvents.reduce((s, e) => s + e.y, 0) /
                windowEvents.length,
            );
          } else {
            let bestDist = Infinity;
            let best = mouseEvents[mouseEvents.length - 1];
            for (const e of mouseEvents) {
              const d = Math.abs(e.timestamp - frameTimestamp);
              if (d < bestDist) {
                bestDist = d;
                best = e;
              }
            }
            cx = best?.x ?? 0;
            cy = best?.y ?? 0;
          }

          const { cursorRegionChange } = await diffFrames(
            prevFrameData!,
            data,
            cx,
            cy,
          );

          const relevant = cursorRegionChange > MIN_CURSOR_CHANGE;

          frameDiffs.push({
            frameIndex: frameIdx,
            timestamp: frameTimestamp,
            cursorRegionChange,
            cursorX: cx,
            cursorY: cy,
            relevant,
          });

          if (relevant) {
            relevantWindows.push({
              startMs: prevFrameTimestamp,
              endMs: frameTimestamp,
            });
          }

          if (relevant) {
            console.log(
              `  frame ${frameIdx} RELEVANT  Δ=${cursorRegionChange} cursor=(${cx},${cy})`,
            );
          }
        }

        prevFrameData = data;
        prevFrameTimestamp = frameTimestamp;
      });
    },
  );

  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 80,
    maxWidth: VIEWPORT_W,
    maxHeight: VIEWPORT_H,
    everyNthFrame: 1,
  });

  recordingActive = true;

  console.log(
    "Recording… interact with the page, then press ENTER to stop.\n",
  );
  await new Promise<void>((resolve) => {
    process.stdin.resume();
    process.stdin.once("data", () => resolve());
  });

  const durationMs = Date.now() - t0;
  recordingActive = false;
  await cdp.send("Page.stopScreencast");
  await processingChain;

  await browser.close();
  process.stdin.pause();

  console.log("\n");

  // ── Label events ──
  const labeledEvents = mouseEvents.map((e) => {
    const relevant = relevantWindows.some(
      (w) => e.timestamp >= w.startMs && e.timestamp <= w.endMs,
    );
    return { ...e, relevant };
  });

  const relevantCount = labeledEvents.filter((e) => e.relevant).length;
  const reduction =
    mouseEvents.length > 0
      ? ((1 - relevantCount / mouseEvents.length) * 100).toFixed(1)
      : "0";

  // ── Write analysis ──
  const analysis: AnalysisResult = {
    viewport: { width: VIEWPORT_W, height: VIEWPORT_H },
    totalFrames: frameCount,
    totalEvents: mouseEvents.length,
    relevantEvents: relevantCount,
    reductionPercent: parseFloat(reduction),
    frameDiffs,
    relevantWindows,
  };

  await fs.writeFile(
    path.join(sessionDir, "events.json"),
    JSON.stringify(labeledEvents, null, 2),
  );

  await fs.writeFile(
    path.join(sessionDir, "analysis.json"),
    JSON.stringify(analysis, null, 2),
  );

  // ── Generate replay script ──
  const actions = buildActions(
    TARGET_URL,
    navigations,
    frameDiffs,
    mouseEvents,
  );

  const replayScript = generateScript(
    TARGET_URL,
    actions,
    VIEWPORT_W,
    VIEWPORT_H,
  );

  const replayPath = path.join(sessionDir, "replay.ts");
  await fs.writeFile(replayPath, replayScript);

  // ── Summary ──
  const relevantFrameCount = frameDiffs.filter((d) => d.relevant).length;

  console.log("═══════════════════════════════════════");
  console.log("  RESULTS");
  console.log("═══════════════════════════════════════");
  console.log(`  URL             : ${TARGET_URL}`);
  console.log(`  Duration        : ${(durationMs / 1000).toFixed(1)}s`);
  console.log(`  Frames          : ${frameCount}`);
  console.log(
    `  Relevant frames : ${relevantFrameCount}/${frameDiffs.length} transitions`,
  );
  console.log(`  Mouse events    : ${mouseEvents.length}`);
  console.log(`  Relevant events : ${relevantCount}`);
  console.log(`  Reduction       : ${reduction}%`);
  console.log(`  Navigations     : ${navigations.length}`);
  console.log(`  Replay actions  : ${actions.length}`);
  console.log(`  Replay script   : ${replayPath}`);
  console.log(`  Session dir     : ${sessionDir}/`);
  console.log("═══════════════════════════════════════\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
