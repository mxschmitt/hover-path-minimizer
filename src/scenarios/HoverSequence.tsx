import { useState } from "react";
import { GoalButton, HoverCard } from "../components";

export default function HoverSequence() {
  const [step, setStep] = useState(0);
  const unlocked = step >= 3;
  const colors = ["#ef4444", "#eab308", "#22c55e"];
  const labels = ["1st", "2nd", "3rd"];

  const handleHover = (index: number) => {
    if (index === step) setStep(step + 1);
    else if (index !== step - 1) setStep(0);
  };

  return (
    <HoverCard
      number={4}
      title="Hover Sequence"
      description="Hover the three boxes in order: red, yellow, green."
    >
      <div className="sequence-row">
        {colors.map((color, i) => (
          <div
            key={i}
            className={`hover-zone seq-box ${i < step ? "seq-done" : ""}`}
            style={{ backgroundColor: i < step ? color : undefined }}
            onMouseEnter={() => handleHover(i)}
          >
            {labels[i]}
          </div>
        ))}
      </div>
      <GoalButton unlocked={unlocked} label="Click me" />
    </HoverCard>
  );
}
