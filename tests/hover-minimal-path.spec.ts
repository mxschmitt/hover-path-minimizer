import { expect, test, type Locator, type Page } from "@playwright/test";

type RecordedEventType = "mousemove" | "click";

interface RecordedEvent {
  type: RecordedEventType;
  x: number;
  y: number;
  timestamp: number;
}

interface Recording {
  events: RecordedEvent[];
  durationMs: number;
}

interface ScenarioCase {
  id: string;
  run: (page: Page) => Promise<void>;
}

const RECORDER_SCRIPT = () => {
  const win = window as unknown as {
    __hoverEvents?: RecordedEvent[];
    __hoverStart?: number;
    __hoverReset?: () => void;
  };

  let seed = 123456789;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  win.__hoverReset = () => {
    win.__hoverEvents = [];
    win.__hoverStart = performance.now();
  };

  win.__hoverReset();

  const push = (type: RecordedEventType, ev: MouseEvent) => {
    win.__hoverEvents?.push({
      type,
      x: Math.round(ev.clientX),
      y: Math.round(ev.clientY),
      timestamp: Math.round(performance.now() - (win.__hoverStart ?? 0)),
    });
  };

  document.addEventListener("mousemove", (ev) => push("mousemove", ev), {
    passive: true,
  });
  document.addEventListener("click", (ev) => push("click", ev), true);
};

async function installRecorder(page: Page) {
  await page.addInitScript(RECORDER_SCRIPT);
}

async function resetRecorder(page: Page) {
  await page.evaluate(() => {
    const win = window as unknown as { __hoverReset?: () => void };
    win.__hoverReset?.();
  });
}

async function getRecording(page: Page): Promise<Recording> {
  const recording = await page.evaluate(() => {
    const win = window as unknown as {
      __hoverEvents?: RecordedEvent[];
      __hoverStart?: number;
    };
    return {
      events: win.__hoverEvents ?? [],
      durationMs: Math.round(performance.now() - (win.__hoverStart ?? 0)),
    };
  });

  return {
    durationMs: recording.durationMs,
    events: compactEvents(
      recording.events.filter((event) => {
        return event.type === "mousemove" || event.type === "click";
      }),
    ),
  };
}

function compactEvents(events: RecordedEvent[]): RecordedEvent[] {
  const compacted: RecordedEvent[] = [];
  for (const event of events) {
    if (event.type !== "mousemove") {
      compacted.push(event);
      continue;
    }

    const previous = compacted[compacted.length - 1];
    if (
      previous &&
      previous.type === "mousemove" &&
      Math.abs(previous.x - event.x) <= 1 &&
      Math.abs(previous.y - event.y) <= 1
    ) {
      continue;
    }

    compacted.push(event);
  }

  return compacted;
}

async function gotoScenario(page: Page, scenarioId: string) {
  await page.goto(`/example/${scenarioId}`);
  await expect(page.locator(".hover-card")).toBeVisible();
}

async function resetMouseOrigin(page: Page) {
  await page.mouse.move(1, 1);
}

async function expectGoalClickable(page: Page, timeout = 6000) {
  const goal = page.locator(".goal-btn").first();
  await expect(goal).toBeVisible({ timeout });
  await expect(goal).toBeEnabled({ timeout });
}

async function centerOf(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return {
    x: Math.round(box!.x + box!.width / 2),
    y: Math.round(box!.y + box!.height / 2),
  };
}

async function moveToLocator(page: Page, locator: Locator) {
  const point = await centerOf(locator);
  await page.mouse.move(point.x, point.y);
}

async function clickLocator(page: Page, locator: Locator) {
  const point = await centerOf(locator);
  await page.mouse.click(point.x, point.y);
}

async function replayRecording(
  page: Page,
  scenarioId: string,
  recording: Recording,
  goalTimeoutMs = 1000,
): Promise<boolean> {
  // Keep pointer position deterministic across navigations.
  await resetMouseOrigin(page);
  await gotoScenario(page, scenarioId);
  await resetMouseOrigin(page);

  let previousTimestamp = 0;
  for (const event of recording.events) {
    const waitMs = Math.max(0, event.timestamp - previousTimestamp);
    if (waitMs > 0) {
      await page.waitForTimeout(waitMs);
    }

    if (event.type === "mousemove") {
      await page.mouse.move(event.x, event.y);
    } else {
      await page.mouse.click(event.x, event.y);
    }

    previousTimestamp = event.timestamp;
  }

  const tailWaitMs = Math.max(0, recording.durationMs - previousTimestamp);
  if (tailWaitMs > 0) {
    await page.waitForTimeout(tailWaitMs);
  }

  try {
    await expectGoalClickable(page, goalTimeoutMs);
    return true;
  } catch {
    return false;
  }
}

function removeEventAt(events: RecordedEvent[], index: number) {
  return events.filter((_, i) => i !== index);
}

async function minimizeMoves(
  page: Page,
  scenarioId: string,
  recording: Recording,
): Promise<Recording> {
  let events = [...recording.events];

  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < events.length; i++) {
      if (events[i].type !== "mousemove") continue;

      const candidate = removeEventAt(events, i);
      const works = await replayRecording(page, scenarioId, {
        durationMs: recording.durationMs,
        events: candidate,
      });

      if (works) {
        events = candidate;
        changed = true;
        i = -1;
      }
    }
  }

  return {
    durationMs: recording.durationMs,
    events,
  };
}

function moveCount(recording: Recording): number {
  return recording.events.filter((event) => event.type === "mousemove").length;
}

async function captureSimonPattern(page: Page): Promise<number[]> {
  const status = page.locator(".simon-status");
  const pattern: number[] = [];
  let canCapture = true;
  const deadline = Date.now() + 12_000;

  while (Date.now() < deadline) {
    const text = ((await status.textContent()) ?? "").trim();
    if (text.startsWith("Your turn")) break;

    const highlightedIndex = await page.evaluate(() => {
      const cells = Array.from(document.querySelectorAll(".simon-cell"));
      return cells.findIndex((cell) =>
        cell.classList.contains("simon-highlight"),
      );
    });

    if (highlightedIndex === -1) {
      canCapture = true;
    } else if (canCapture) {
      pattern.push(highlightedIndex);
      canCapture = false;
    }

    await page.waitForTimeout(50);
  }

  expect(pattern.length).toBeGreaterThanOrEqual(4);
  return pattern.slice(0, 4);
}

const scenarios: ScenarioCase[] = [
  {
    id: "simple-hover",
    run: async (page) => {
      await moveToLocator(page, page.locator(".hover-zone.simple"));
    },
  },
  {
    id: "sustained-hover",
    run: async (page) => {
      await moveToLocator(page, page.locator(".hover-zone.sustained"));
      await expectGoalClickable(page);
    },
  },
  {
    id: "double-hover",
    run: async (page) => {
      const zone = page.locator(".hover-zone.double");
      await moveToLocator(page, zone);
      // Move to the top-left corner to guarantee leaving the zone.
      await page.mouse.move(1, 1);
      await moveToLocator(page, zone);
    },
  },
  {
    id: "hover-sequence",
    run: async (page) => {
      const boxes = page.locator(".seq-box");
      await moveToLocator(page, boxes.nth(0));
      await moveToLocator(page, boxes.nth(1));
      await moveToLocator(page, boxes.nth(2));
    },
  },
  {
    id: "expanding-hover",
    run: async (page) => {
      await moveToLocator(page, page.locator(".hover-zone.expanding"));
    },
  },
  {
    id: "hover-counter",
    run: async (page) => {
      const zone = page.locator(".hover-zone.counter");
      for (let i = 0; i < 5; i++) {
        await moveToLocator(page, zone);
        if (i < 4) {
          await page.mouse.move(20 + i * 8, 20);
        }
      }
    },
  },
  {
    id: "color-shift-hover",
    run: async (page) => {
      await moveToLocator(page, page.locator(".hover-zone.color-shift"));
      await expectGoalClickable(page, 12_000);
    },
  },
  {
    id: "hover-maze",
    run: async (page) => {
      for (const cell of ["1", "2", "3", "4"]) {
        await moveToLocator(
          page,
          page.locator(".maze-cell.path", { hasText: cell }),
        );
      }
    },
  },
  {
    id: "tooltip-hover",
    run: async (page) => {
      await moveToLocator(page, page.locator(".tooltip-trigger"));
    },
  },
  {
    id: "chase-hover",
    run: async (page) => {
      await moveToLocator(page, page.locator(".chase-target"));
    },
  },
  {
    id: "hover-corners",
    run: async (page) => {
      const corners = page.locator(".corner-cell");
      for (let i = 0; i < 4; i++) {
        await moveToLocator(page, corners.nth(i));
      }
    },
  },
  {
    id: "simon-hover",
    run: async (page) => {
      const pattern = await captureSimonPattern(page);
      const cells = page.locator(".simon-cell");
      for (const index of pattern) {
        await moveToLocator(page, cells.nth(index));
      }
    },
  },
  {
    id: "apple-menu",
    run: async (page) => {
      const macNav = page.locator(".apple-nav-item", { hasText: "Mac" }).first();
      await moveToLocator(page, macNav);

      const macStudio = page.getByRole("button", { name: /Mac Studio/ });
      await expect(macStudio).toBeVisible();
      await clickLocator(page, macStudio);
    },
  },
];

function getScenario(id: string): ScenarioCase {
  const scenario = scenarios.find((candidate) => candidate.id === id);
  if (!scenario) {
    throw new Error(`Scenario not found: ${id}`);
  }
  return scenario;
}

function scenarioMinimalPathTest(scenario: ScenarioCase) {
  return async ({ page }: { page: Page }) => {
    await installRecorder(page);

    await gotoScenario(page, scenario.id);
    await resetMouseOrigin(page);
    await resetRecorder(page);

    await scenario.run(page);
    await expectGoalClickable(page);

    const recorded = await getRecording(page);
    const originalMoveCount = moveCount(recorded);
    expect(originalMoveCount).toBeGreaterThan(0);

    const recordedReplayWorks = await replayRecording(page, scenario.id, recorded);
    if (!recordedReplayWorks) {
      console.log(
        `[debug] recorded replay failed for ${scenario.id}: ${JSON.stringify(recorded)}`,
      );
    }
    expect(recordedReplayWorks).toBe(true);

    const minimized = await minimizeMoves(page, scenario.id, recorded);
    const minimizedMoveCount = moveCount(minimized);
    expect(minimizedMoveCount).toBeLessThanOrEqual(originalMoveCount);

    // Re-validate the full recorded sequence before validating cleaned events.
    const recordedReplayRepeatWorks = await replayRecording(page, scenario.id, recorded);
    if (!recordedReplayRepeatWorks) {
      console.log(
        `[debug] repeated full replay failed for ${scenario.id}: ${JSON.stringify(recorded)}`,
      );
    }
    expect(recordedReplayRepeatWorks).toBe(true);

    const minimizedReplayWorks = await replayRecording(page, scenario.id, minimized);
    if (!minimizedReplayWorks) {
      console.log(
        `[debug] minimized replay failed for ${scenario.id}: ${JSON.stringify(minimized)}`,
      );
    }
    expect(minimizedReplayWorks).toBe(true);

    // Validate 1-minimality: every remaining mouse move is required.
    // If removing any single move still succeeds, the path is not minimal.
    for (let i = 0; i < minimized.events.length; i++) {
      if (minimized.events[i].type !== "mousemove") continue;
      const withoutMove = removeEventAt(minimized.events, i);
      const stillWorks = await replayRecording(page, scenario.id, {
        durationMs: minimized.durationMs,
        events: withoutMove,
      });
      expect(stillWorks).toBe(false);
    }

    test.info().annotations.push({
      type: "move-count",
      description: `${scenario.id}: ${originalMoveCount} -> ${minimizedMoveCount}`,
    });
  };
}

test(
  "minimal move path is preserved for simple-hover",
  scenarioMinimalPathTest(getScenario("simple-hover")),
);
test(
  "minimal move path is preserved for sustained-hover",
  scenarioMinimalPathTest(getScenario("sustained-hover")),
);
test(
  "minimal move path is preserved for double-hover",
  scenarioMinimalPathTest(getScenario("double-hover")),
);
test(
  "minimal move path is preserved for hover-sequence",
  scenarioMinimalPathTest(getScenario("hover-sequence")),
);
test(
  "minimal move path is preserved for expanding-hover",
  scenarioMinimalPathTest(getScenario("expanding-hover")),
);
test(
  "minimal move path is preserved for hover-counter",
  scenarioMinimalPathTest(getScenario("hover-counter")),
);
test(
  "minimal move path is preserved for color-shift-hover",
  scenarioMinimalPathTest(getScenario("color-shift-hover")),
);
test(
  "minimal move path is preserved for hover-maze",
  scenarioMinimalPathTest(getScenario("hover-maze")),
);
test(
  "minimal move path is preserved for tooltip-hover",
  scenarioMinimalPathTest(getScenario("tooltip-hover")),
);
test(
  "minimal move path is preserved for chase-hover",
  scenarioMinimalPathTest(getScenario("chase-hover")),
);
test(
  "minimal move path is preserved for hover-corners",
  scenarioMinimalPathTest(getScenario("hover-corners")),
);
test(
  "minimal move path is preserved for simon-hover",
  scenarioMinimalPathTest(getScenario("simon-hover")),
);
test(
  "minimal move path is preserved for apple-menu",
  scenarioMinimalPathTest(getScenario("apple-menu")),
);
