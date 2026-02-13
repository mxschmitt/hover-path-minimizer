import { useState } from "react";
import { GoalButton, HoverCard } from "../components";

export default function ExpandingHover() {
  const [hovered, setHovered] = useState(false);
  return (
    <HoverCard
      number={5}
      title="Expanding Hover"
      description="Hover the box to expand it and reveal the button inside."
    >
      <div
        className={`hover-zone expanding ${hovered ? "expanded" : ""}`}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <span>{hovered ? "" : "Hover to expand"}</span>
        {hovered && <GoalButton unlocked label="Hidden button" />}
      </div>
    </HoverCard>
  );
}
