/**
 * Shared cozy pixel-art UI drawing primitives for the HTML5 Canvas HUD,
 * floating ADD LEVEL button, wrapped toast banner, tutorial banner,
 * and elevator Up/Down control panel — matching the cream parchment & oak/walnut
 * CSS theme in MainMenuGrid, StoreSubMenu, and all modals.
 */
export const COZY_PALETTE = {
  parchmentLight: "#f5ebd6",
  parchmentMid: "#ede0c4",
  parchmentCard: "#fbf4e4",
  parchmentDeep: "#e2d1ae",
  oakWood: "#7a4b2a",
  oakLight: "#a66f46",
  walnutWood: "#4a2e1b",
  espressoInk: "#2b1b12",
  espressoMuted: "#6e4f3a",
  sageBtn: "#5a9e6f",
  sageDark: "#3f7852",
  sageHi: "#8cc99c",
  terracottaBtn: "#c95742",
  terracottaDark: "#8f3425",
  terracottaHi: "#e88e79",
  honeyGold: "#e5a93b",
  honeyDark: "#b3781b",
  honeyHi: "#fbd983",
  creamText: "#fff6e5",
  inkOutline: "#1a1624",
} as const;

export type CozyButtonVariant = "parchment" | "sage" | "honey" | "terracotta" | "oak";

/** Draws a full-width oak/walnut wood HUD bar with top highlight and dark outline. */
export function drawWoodBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isTop = true,
): void {
  const dx = Math.round(x);
  const dy = Math.round(y);
  const dw = Math.round(w);
  const dh = Math.round(h);

  ctx.fillStyle = COZY_PALETTE.oakWood;
  ctx.fillRect(dx, dy, dw, dh);

  // Subtle horizontal oak trim
  ctx.fillStyle = COZY_PALETTE.oakLight;
  ctx.fillRect(dx, dy, dw, 2);
  ctx.fillStyle = COZY_PALETTE.walnutWood;
  ctx.fillRect(dx, dy + dh - 3, dw, 2);

  // Crisp #1a1624 pixel seam facing the tower viewport
  ctx.fillStyle = COZY_PALETTE.inkOutline;
  if (isTop) {
    ctx.fillRect(dx, dy + dh - 1, dw, 1);
  } else {
    ctx.fillRect(dx, dy, dw, 1);
    ctx.fillStyle = COZY_PALETTE.oakLight;
    ctx.fillRect(dx, dy + 1, dw, 1);
  }
}

/** Draws a warm cream parchment panel framed by an oak/walnut wood pixel border. */
export function drawParchmentPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  borderStyle: "oak" | "honey" = "oak",
): void {
  const dx = Math.round(x);
  const dy = Math.round(y);
  const dw = Math.round(w);
  const dh = Math.round(h);

  // Outer pixel outline
  ctx.fillStyle = COZY_PALETTE.inkOutline;
  ctx.fillRect(dx, dy, dw, dh);

  // Wood or honey outer bevel
  ctx.fillStyle = borderStyle === "honey" ? COZY_PALETTE.honeyDark : COZY_PALETTE.walnutWood;
  ctx.fillRect(dx + 1, dy + 1, dw - 2, dh - 2);
  ctx.fillStyle = borderStyle === "honey" ? COZY_PALETTE.honeyGold : COZY_PALETTE.oakWood;
  ctx.fillRect(dx + 1, dy + 1, dw - 3, dh - 3);

  // Cream parchment interior with crisp top/bottom bevel
  ctx.fillStyle = COZY_PALETTE.parchmentCard;
  ctx.fillRect(dx + 2, dy + 2, dw - 4, dh - 4);
  ctx.fillStyle = COZY_PALETTE.parchmentMid;
  ctx.fillRect(dx + 2, dy + dh - 4, dw - 4, 2);
}

/** Draws a chunky oak/walnut framed slot (e.g. Mayor Cat portrait, Elevator panel). */
export function drawOakFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const dx = Math.round(x);
  const dy = Math.round(y);
  const dw = Math.round(w);
  const dh = Math.round(h);

  ctx.fillStyle = COZY_PALETTE.inkOutline;
  ctx.fillRect(dx, dy, dw, dh);
  ctx.fillStyle = COZY_PALETTE.walnutWood;
  ctx.fillRect(dx + 1, dy + 1, dw - 2, dh - 2);
  ctx.fillStyle = COZY_PALETTE.oakWood;
  ctx.fillRect(dx + 1, dy + 1, dw - 3, dh - 3);
  ctx.fillStyle = COZY_PALETTE.oakLight;
  ctx.fillRect(dx + 1, dy + 1, dw - 3, 1);
  ctx.fillStyle = COZY_PALETTE.parchmentMid;
  ctx.fillRect(dx + 3, dy + 3, dw - 6, dh - 6);
  ctx.fillStyle = COZY_PALETTE.parchmentLight;
  ctx.fillRect(dx + 3, dy + 3, dw - 6, 2);
}

/** Draws a cozy beveled pixel button matching the HTML/CSS modal button tokens. */
export function drawBevelButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  variant: CozyButtonVariant,
): void {
  const dx = Math.round(x);
  const dy = Math.round(y);
  const dw = Math.round(w);
  const dh = Math.round(h);

  let hi: string;
  let mid: string;
  let dark: string;
  switch (variant) {
    case "sage":
      hi = COZY_PALETTE.sageHi;
      mid = COZY_PALETTE.sageBtn;
      dark = COZY_PALETTE.sageDark;
      break;
    case "honey":
      hi = COZY_PALETTE.honeyHi;
      mid = COZY_PALETTE.honeyGold;
      dark = COZY_PALETTE.honeyDark;
      break;
    case "terracotta":
      hi = COZY_PALETTE.terracottaHi;
      mid = COZY_PALETTE.terracottaBtn;
      dark = COZY_PALETTE.terracottaDark;
      break;
    case "oak":
      hi = COZY_PALETTE.oakLight;
      mid = COZY_PALETTE.oakWood;
      dark = COZY_PALETTE.walnutWood;
      break;
    default:
      hi = "#fffdf7";
      mid = COZY_PALETTE.parchmentCard;
      dark = COZY_PALETTE.parchmentDeep;
      break;
  }

  ctx.fillStyle = COZY_PALETTE.inkOutline;
  ctx.fillRect(dx, dy, dw, dh);
  ctx.fillStyle = mid;
  ctx.fillRect(dx + 1, dy + 1, dw - 2, dh - 2);
  ctx.fillStyle = hi;
  ctx.fillRect(dx + 1, dy + 1, dw - 2, 1);
  ctx.fillRect(dx + 1, dy + 1, 1, dh - 2);
  ctx.fillStyle = dark;
  ctx.fillRect(dx + 1, dy + dh - 2, dw - 2, 1);
  ctx.fillRect(dx + dw - 2, dy + 1, 1, dh - 2);
}
