/** `f(x) = sign(x) · d · c|x| / (d + c|x|)`, `c = 0.55`: slope `c` at zero, never beyond `d`. */
export function rubberBand(distance: number, dimension: number): number {
  if (!(dimension > 0)) return 0;
  const reach = Math.abs(distance) * 0.55;
  return Math.sign(distance) * dimension * (reach / (dimension + reach));
}
