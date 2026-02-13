import { useState } from "react";
import { GoalButton, HoverCard } from "../components";

export default function DoubleHover() {
  const [count, setCount] = useState(0);
  const unlocked = count >= 2;
  return (
    <HoverCard
      number={3}
      title="Double Hover"
      description="Hover the zone twice (enter, leave, enter again)."
    >
      <div
        className="hover-zone double"
        onMouseEnter={() => setCount((c) => c + 1)}
      >
        {unlocked ? "Unlocked!" : `Hover entries: ${count}/2`}
      </div>
      <GoalButton unlocked={unlocked} label="Click me" />
    </HoverCard>
  );
}
