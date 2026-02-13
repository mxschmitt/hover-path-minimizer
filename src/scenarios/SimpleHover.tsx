import { useState } from "react";
import { GoalButton, HoverCard } from "../components";

export default function SimpleHover() {
  const [hovered, setHovered] = useState(false);
  return (
    <HoverCard
      number={1}
      title="Simple Hover"
      description="Hover the zone to unlock the button."
    >
      <div
        className="hover-zone simple"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {hovered ? "Hovering!" : "Hover me"}
      </div>
      <GoalButton unlocked={hovered} label="Click me" />
    </HoverCard>
  );
}
