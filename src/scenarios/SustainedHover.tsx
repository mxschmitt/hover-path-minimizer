import { useState, useRef } from "react";
import { GoalButton, HoverCard } from "../components";

export default function SustainedHover() {
  const [progress, setProgress] = useState(0);
  const [unlocked, setUnlocked] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startHover = () => {
    if (unlocked) return;
    intervalRef.current = setInterval(() => {
      setProgress((p) => {
        const next = p + 5;
        if (next >= 100) {
          clearInterval(intervalRef.current!);
          setUnlocked(true);
          return 100;
        }
        return next;
      });
    }, 100);
  };

  const stopHover = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (!unlocked) setProgress(0);
  };

  return (
    <HoverCard
      number={2}
      title="Sustained Hover"
      description="Hold your hover for 2 seconds to fill the bar."
    >
      <div
        className="hover-zone sustained"
        onMouseEnter={startHover}
        onMouseLeave={stopHover}
      >
        <div className="progress-bar" style={{ width: `${progress}%` }} />
        <span className="zone-label">
          {unlocked ? "Unlocked!" : "Hold hover here"}
        </span>
      </div>
      <GoalButton unlocked={unlocked} label="Click me" />
    </HoverCard>
  );
}
