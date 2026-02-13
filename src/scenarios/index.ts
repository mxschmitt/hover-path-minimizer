import type { ComponentType } from "react";

import SimpleHover from "./SimpleHover";
import SustainedHover from "./SustainedHover";
import DoubleHover from "./DoubleHover";
import HoverSequence from "./HoverSequence";
import ExpandingHover from "./ExpandingHover";
import HoverCounter from "./HoverCounter";
import ColorShiftHover from "./ColorShiftHover";
import HoverMaze from "./HoverMaze";
import TooltipHover from "./TooltipHover";
import ChaseHover from "./ChaseHover";
import HoverCorners from "./HoverCorners";
import SimonHover from "./SimonHover";
import AppleMenu from "./AppleMenu";

export interface Scenario {
  id: string;
  number: number;
  title: string;
  description: string;
  component: ComponentType;
}

export const scenarios: Scenario[] = [
  { id: "simple-hover", number: 1, title: "Simple Hover", description: "Hover the zone to unlock the button.", component: SimpleHover },
  { id: "sustained-hover", number: 2, title: "Sustained Hover", description: "Hold your hover for 2 seconds to fill the bar.", component: SustainedHover },
  { id: "double-hover", number: 3, title: "Double Hover", description: "Hover the zone twice (enter, leave, enter again).", component: DoubleHover },
  { id: "hover-sequence", number: 4, title: "Hover Sequence", description: "Hover the three boxes in order: red, yellow, green.", component: HoverSequence },
  { id: "expanding-hover", number: 5, title: "Expanding Hover", description: "Hover the box to expand it and reveal the button inside.", component: ExpandingHover },
  { id: "hover-counter", number: 6, title: "Hover Counter", description: "Enter the zone 5 times to unlock.", component: HoverCounter },
  { id: "color-shift-hover", number: 7, title: "Color Shift Hover", description: "Hold hover to cycle through all colors. Full rotation unlocks.", component: ColorShiftHover },
  { id: "hover-maze", number: 8, title: "Hover Maze", description: "Hover through the path cells (1-4) in order. Touching a wall resets.", component: HoverMaze },
  { id: "tooltip-hover", number: 9, title: "Tooltip Hover", description: "Hover the trigger to reveal a tooltip with the goal button.", component: TooltipHover },
  { id: "chase-hover", number: 10, title: "Chase Hover", description: "Hover the moving target to catch it.", component: ChaseHover },
  { id: "hover-corners", number: 11, title: "Hover Corners", description: "Hover all four corners to unlock.", component: HoverCorners },
  { id: "simon-hover", number: 12, title: "Simon Hover", description: "Watch the pattern, then hover the boxes in the same order.", component: SimonHover },
  { id: "apple-menu", number: 13, title: "Apple Menu", description: "Navigate a mega dropdown menu — hover to open, then click the target.", component: AppleMenu },
];
