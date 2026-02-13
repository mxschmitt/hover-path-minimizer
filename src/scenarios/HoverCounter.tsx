import { useState } from "react";
import { GoalButton, HoverCard } from "../components";

export default function HoverCounter() {
  const [count, setCount] = useState(0);
  const unlocked = count >= 5;
  return (
    <HoverCard
      number={6}
      title="Hover Counter"
      description="Enter the zone 5 times to unlock."
    >
      <div
        className="hover-zone counter"
        onMouseEnter={() => setCount((c) => c + 1)}
      >
        <div className="counter-dots">
          {Array.from({ length: 5 }).map((_, i) => (
            <span
              key={i}
              className={`dot ${i < count ? "filled" : ""}`}
            />
          ))}
        </div>
        <span>{unlocked ? "Unlocked!" : `${count}/5 hovers`}</span>
      </div>
      <GoalButton unlocked={unlocked} label="Click me" />
    </HoverCard>
  );
}
