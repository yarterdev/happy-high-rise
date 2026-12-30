import { AssetLoader } from "../engine/AssetLoader";

export function formatWholeInt(amount: number): string {
  return Math.max(0, Math.floor(amount)).toLocaleString("en-US");
}

/**
 * Renders an inline pixel Coin or Crystal icon paired with a whole integer number
 * (zero ambiguous "c"/"C" suffixes and zero decimals).
 */
export function createInlineCurrency(
  kind: "coin" | "crystal",
  amount: number | string,
  options: { prefix?: string; suffix?: string; className?: string } = {},
): HTMLSpanElement {
  const wrap = document.createElement("span");
  wrap.className = `hhr-inline-curr${options.className ? ` ${options.className}` : ""}`;

  if (options.prefix) {
    const p = document.createElement("span");
    p.textContent = options.prefix;
    wrap.appendChild(p);
  }

  const icon = document.createElement("img");
  icon.src = AssetLoader.resolveAssetUrl(
    kind === "coin"
      ? "assets/sprites/icons/coin.png"
      : "assets/sprites/icons/crystal.png",
  );
  icon.alt = kind === "coin" ? "Coins" : "Crystals";
  icon.draggable = false;
  icon.className = "hhr-inline-curr-icon";
  wrap.appendChild(icon);

  const val = document.createElement("span");
  val.textContent =
    typeof amount === "number" ? formatWholeInt(amount) : amount;
  wrap.appendChild(val);

  if (options.suffix) {
    const s = document.createElement("span");
    s.textContent = options.suffix;
    wrap.appendChild(s);
  }

  return wrap;
}
