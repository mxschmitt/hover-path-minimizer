import { useState, useRef } from "react";
import { GoalButton, HoverCard } from "../components";

const categories = [
  {
    name: "Mac",
    items: [
      "MacBook Air",
      "MacBook Pro",
      "iMac",
      "Mac mini",
      "Mac Studio",
      "Mac Pro",
      "Displays",
    ],
  },
  {
    name: "iPad",
    items: ["iPad Pro", "iPad Air", "iPad", "iPad mini", "Apple Pencil"],
  },
  {
    name: "iPhone",
    items: ["iPhone 16 Pro", "iPhone 16", "iPhone SE", "AirPods"],
  },
  {
    name: "Watch",
    items: [
      "Apple Watch Ultra 2",
      "Apple Watch Series 10",
      "Apple Watch SE",
      "AirTag",
    ],
  },
  {
    name: "Services",
    items: ["Apple One", "iCloud+", "Apple Music", "Apple TV+", "Apple Arcade"],
  },
];

const GOAL_ITEM = "Mac Studio";

export default function AppleMenu() {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [goalClicked, setGoalClicked] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const open = (name: string) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setActiveCategory(name);
  };

  const scheduleClose = () => {
    closeTimer.current = setTimeout(() => setActiveCategory(null), 250);
  };

  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  };

  const activeItems =
    categories.find((c) => c.name === activeCategory)?.items ?? [];

  return (
    <HoverCard
      number={13}
      title="Apple Menu"
      description="Hover a nav item to open its dropdown, then click 'Mac Studio' inside."
    >
      <div className="apple-menu-wrapper">
        <nav className="apple-nav">
          {categories.map((cat) => (
            <div
              key={cat.name}
              className={`apple-nav-item ${activeCategory === cat.name ? "active" : ""}`}
              onMouseEnter={() => open(cat.name)}
              onMouseLeave={scheduleClose}
            >
              {cat.name}
            </div>
          ))}
        </nav>
        {activeCategory && (
          <div
            className="apple-dropdown"
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
          >
            <div className="apple-dropdown-items">
              {activeItems.map((item) => (
                <button
                  key={item}
                  className={`apple-dropdown-link ${item === GOAL_ITEM && goalClicked ? "goal-done" : ""}`}
                  onClick={() => {
                    if (item === GOAL_ITEM) setGoalClicked(true);
                  }}
                >
                  {item}
                  {item === GOAL_ITEM && (
                    <span className="goal-badge">GOAL</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
        {!activeCategory && (
          <div className="apple-dropdown-placeholder">
            Hover a category above
          </div>
        )}
      </div>
      <GoalButton unlocked={goalClicked} label="Click me" />
    </HoverCard>
  );
}
