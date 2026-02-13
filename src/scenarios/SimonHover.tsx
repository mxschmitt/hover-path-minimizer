import { useState, useEffect } from "react";
import { GoalButton, HoverCard } from "../components";

export default function SimonHover() {
  const [phase, setPhase] = useState<"show" | "input" | "done">("show");
  const [pattern] = useState(() =>
    Array.from({ length: 4 }, () => Math.floor(Math.random() * 4))
  );
  const [highlight, setHighlight] = useState(-1);
  const [inputIndex, setInputIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const colors = ["#ef4444", "#3b82f6", "#22c55e", "#eab308"];

  useEffect(() => {
    if (phase !== "show") return;
    let i = 0;
    const id = setInterval(() => {
      if (i < pattern.length) {
        setHighlight(pattern[i]);
        setTimeout(() => setHighlight(-1), 400);
        i++;
      } else {
        clearInterval(id);
        setPhase("input");
      }
    }, 700);
    return () => clearInterval(id);
  }, [phase, pattern]);

  const handleHover = (idx: number) => {
    if (phase !== "input") return;
    if (pattern[inputIndex] === idx) {
      const next = inputIndex + 1;
      if (next >= pattern.length) {
        setPhase("done");
      } else {
        setInputIndex(next);
      }
    } else {
      setFailed(true);
      setTimeout(() => {
        setFailed(false);
        setInputIndex(0);
        setPhase("show");
      }, 800);
    }
  };

  return (
    <HoverCard
      number={12}
      title="Simon Hover"
      description="Watch the pattern, then hover the boxes in the same order."
    >
      <div className={`simon-grid ${failed ? "simon-fail" : ""}`}>
        {colors.map((color, i) => (
          <div
            key={i}
            className={`hover-zone simon-cell ${highlight === i ? "simon-highlight" : ""}`}
            style={{
              backgroundColor: highlight === i ? color : `${color}44`,
              borderColor: color,
            }}
            onMouseEnter={() => handleHover(i)}
          />
        ))}
      </div>
      <p className="simon-status">
        {phase === "show" && "Watch the pattern..."}
        {phase === "input" &&
          !failed &&
          `Your turn: ${inputIndex}/${pattern.length}`}
        {failed && "Wrong! Restarting..."}
        {phase === "done" && "Pattern matched!"}
      </p>
      <GoalButton unlocked={phase === "done"} label="Click me" />
    </HoverCard>
  );
}
