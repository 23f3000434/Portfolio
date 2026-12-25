// Shared between the butterflies and the cursor character, so the character can find a
// perched butterfly and chase it off. ButterflyGarden fills this in while it is mounted.
export const butterflies = {
  /** Current butterflies: { x, y, mode, config: { width, height } } (x/y = top-left, viewport px). */
  list: [],
  /** Make a butterfly fly off away from (fromX, fromY). Null when no butterflies are mounted. */
  scare: null,
};
