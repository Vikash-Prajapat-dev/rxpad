/**
 * Rules that stop a printed number or unit being misread: a leading zero
 * before a decimal point, no trailing zero after it, and "mcg" for micrograms.
 */
export function legible(text: string): string {
  return (
    text
      .trim()
      // µg and μg are easily read as mg.
      .replace(/[µμ]g\b/g, "mcg")
      // ".5" can be read as "5".
      .replace(/(^|[^\d])\.(\d)/g, "$10.$2")
      // "5.0" can be read as "50".
      .replace(/(\d+)\.(\d*?)0+(?!\d)/g, (_match, whole: string, part: string) =>
        part ? `${whole}.${part}` : whole,
      )
  );
}
