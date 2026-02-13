import { useState } from "react";
import { GoalButton, HoverCard } from "../components";

export default function HoverMaze() {
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState(false);
  const unlocked = step >= 4;

  const reset = () => {
    setStep(0);
    setFailed(false);
  };

  return (
    <HoverCard
      number={8}
      title="Hover Maze"
      description="Hover through the path cells (1-4) in order. Touching a wall resets."
    >
      <div className="maze-grid">
        {[
          [1, "wall", "wall"],
          [2, 3, "wall"],
          ["wall", 4, "wall"],
        ].map((row, ri) =>
          row.map((cell, ci) => {
            const isWall = cell === "wall";
            const cellNum = typeof cell === "number" ? cell : -1;
            const done = cellNum > 0 && cellNum <= step;
            return (
              <div
                key={`${ri}-${ci}`}
                className={`maze-cell ${isWall ? "wall" : "path"} ${done ? "done" : ""} ${failed && isWall ? "flash" : ""}`}
                onMouseEnter={() => {
                  if (unlocked) return;
                  if (isWall) {
                    setFailed(true);
                    setTimeout(reset, 400);
                  } else if (cellNum === step + 1) {
                    setStep(step + 1);
                  }
                }}
              >
                {isWall ? "" : cellNum}
              </div>
            );
          })
        )}
      </div>
      <GoalButton unlocked={unlocked} label="Click me" />
    </HoverCard>
  );
}
