export interface Inset {
  top: number;
  right: number;
  bottom: number;
  left: number;
  radius: number;
}

export function inset(node: HTMLElement): Inset | "none" {
  const value = getComputedStyle(node).clipPath;
  if (value === "none") return "none";
  const [sides = "", round = "0px"] = value.slice("inset(".length, -1).split(" round ");
  const parts = sides.match(/calc\([^)]*\)|\S+/g) ?? [];
  const [top = "0px", right = top, bottom = top, left = right] = parts;
  const round2 = (amount: number): number => Math.round(amount * 100) / 100;
  const px = (part: string, size: number): number =>
    [...part.matchAll(/(- )?(-?[\d.]+)(px|%)?/g)].reduce((sum, [, minus, amount, unit]) => {
      const length = unit === "%" ? (Number(amount) * size) / 100 : Number(amount);
      return sum + (minus ? -length : length);
    }, 0);
  return {
    top: round2(px(top, node.offsetHeight)),
    right: round2(px(right, node.offsetWidth)),
    bottom: round2(px(bottom, node.offsetHeight)),
    left: round2(px(left, node.offsetWidth)),
    radius: round2(px(round.split(" ")[0] ?? "0px", node.offsetWidth)),
  };
}
