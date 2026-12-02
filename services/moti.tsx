import type { MotiTransitionProp } from "moti";

export const timing = (duration = 300, delay = 0): MotiTransitionProp =>
  ({ type: "timing", duration, delay }) as unknown as MotiTransitionProp;

export const spring = (delay = 0): MotiTransitionProp =>
  ({ type: "spring", delay }) as unknown as MotiTransitionProp;
