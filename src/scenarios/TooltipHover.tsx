import { useState } from "react";
import { GoalButton, HoverCard } from "../components";

export default function TooltipHover() {
  const [show, setShow] = useState(false);
  return (
    <HoverCard
      number={9}
      title="Tooltip Hover"
      description="Hover the trigger to reveal a tooltip with the goal button."
    >
      <div className="tooltip-wrapper">
        <div
          className="hover-zone tooltip-trigger"
          onMouseEnter={() => setShow(true)}
          onMouseLeave={() => setShow(false)}
        >
          Hover for tooltip
          {show && (
            <div className="tooltip-popup">
              <GoalButton unlocked label="Inside tooltip" />
            </div>
          )}
        </div>
      </div>
    </HoverCard>
  );
}
