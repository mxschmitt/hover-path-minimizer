import { useState, useRef } from "react";
import { GoalButton, HoverCard } from "../components";

export default function ColorShiftHover() {
  const [hue, setHue] = useState(0);
  const [unlocked, setUnlocked] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = () => {
    if (unlocked) return;
    intervalRef.current = setInterval(() => {
      setHue((h) => {
        const next = h + 3;
        if (next >= 360) {
          clearInterval(intervalRef.current!);
          setUnlocked(true);
          return 360;
        }
        return next;
      });
    }, 30);
  };

  const stop = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  return (
    <HoverCard
      number={7}
      title="Color Shift Hover"
      description="Hold hover to cycle through all colors. Full rotation unlocks."
    >
      <div
        className="hover-zone color-shift"
        style={{ backgroundColor: `hsl(${hue}, 70%, 60%)` }}
        onMouseEnter={start}
        onMouseLeave={stop}
      >
        {unlocked ? "Full spectrum!" : `${Math.round((hue / 360) * 100)}%`}
      </div>
      <GoalButton unlocked={unlocked} label="Click me" />
    </HoverCard>
  );
}
