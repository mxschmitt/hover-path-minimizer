export interface RecordedMouseEvent {
  /** ms since recording start */
  timestamp: number;
  x: number;
  y: number;
  type: "mousemove" | "click" | "mousedown" | "mouseup";
  /** Playwright-style locator hint, captured at click time */
  locator?: string;
}

export interface CapturedFrame {
  /** ms since recording start */
  timestamp: number;
  /** base64-encoded JPEG */
  data: string;
}

export interface FrameDiff {
  frameIndex: number;
  timestamp: number;
  /** pixel-level change within the cursor region (CURSOR_RADIUS box) */
  cursorRegionChange: number;
  cursorX: number;
  cursorY: number;
  /** did this frame transition pass the relevance threshold? */
  relevant: boolean;
}

export interface AnalysisResult {
  viewport: { width: number; height: number };
  totalFrames: number;
  totalEvents: number;
  relevantEvents: number;
  reductionPercent: number;
  frameDiffs: FrameDiff[];
  /** time windows where visual changes correlated with cursor */
  relevantWindows: Array<{ startMs: number; endMs: number }>;
}

export interface Session {
  id: string;
  url: string;
  viewport: { width: number; height: number };
  durationMs: number;
  frames: CapturedFrame[];
  mouseEvents: RecordedMouseEvent[];
}
