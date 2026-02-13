import { useState } from "react";

export function GoalButton({ unlocked, label }: { unlocked: boolean; label: string }) {
  const [clicked, setClicked] = useState(false);
  return (
    <button
      className={`goal-btn ${unlocked ? "unlocked" : ""} ${clicked ? "clicked" : ""}`}
      disabled={!unlocked}
      onClick={() => setClicked(true)}
    >
      {clicked ? "Done!" : label}
    </button>
  );
}

export function HoverCard({
  title,
  number,
  description,
  children,
}: {
  title: string;
  number: number;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="hover-card">
      <div className="card-header">
        <span className="card-number">#{number}</span>
        <h2>{title}</h2>
      </div>
      <p className="card-description">{description}</p>
      <div className="card-content">{children}</div>
    </div>
  );
}
