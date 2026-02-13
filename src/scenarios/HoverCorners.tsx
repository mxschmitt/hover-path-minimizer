import { useState } from "react";
import { GoalButton, HoverCard } from "../components";

export default function HoverCorners() {
  const [corners, setCorners] = useState([false, false, false, false]);
  const unlocked = corners.every(Boolean);
  const labels = ["TL", "TR", "BL", "BR"];

  return (
    <HoverCard
      number={11}
      title="Hover Corners"
      description="Hover all four corners to unlock."
    >
      <div className="corners-grid">
        {corners.map((done, i) => (
          <div
            key={i}
            className={`hover-zone corner-cell ${done ? "corner-done" : ""}`}
            onMouseEnter={() =>
              setCorners((prev) => prev.map((v, j) => (j === i ? true : v)))
            }
          >
            {done ? "\u2713" : labels[i]}
          </div>
        ))}
      </div>
      <GoalButton unlocked={unlocked} label="Click me" />
    </HoverCard>
  );
}
