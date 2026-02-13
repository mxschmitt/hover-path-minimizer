import { useState, useRef, useEffect, useCallback } from "react";
import { GoalButton, HoverCard } from "../components";

export default function ChaseHover() {
  const [pos, setPos] = useState({ x: 50, y: 50 });
  const [caught, setCaught] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const moveTarget = useCallback(() => {
    if (caught) return;
    setPos({
      x: 10 + Math.random() * 80,
      y: 10 + Math.random() * 80,
    });
  }, [caught]);

  useEffect(() => {
    if (caught) return;
    const id = setInterval(moveTarget, 900);
    return () => clearInterval(id);
  }, [caught, moveTarget]);

  return (
    <HoverCard
      number={10}
      title="Chase Hover"
      description="Hover the moving target to catch it."
    >
      <div className="chase-container" ref={containerRef}>
        <div
          className={`chase-target ${caught ? "caught" : ""}`}
          style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
          onMouseEnter={() => setCaught(true)}
        >
          {caught ? "Caught!" : "Catch me"}
        </div>
      </div>
      <GoalButton unlocked={caught} label="Click me" />
    </HoverCard>
  );
}
