export const DEFAULT_MAX_CHARS = 456;

const MORE = '... (reply "more")';

const PLAIN = [
  [/[\u2018\u2019]/g, "'"],
  [/[\u201C\u201D]/g, '"'],
  [/\u2026/g, "..."],
  [/\s*\u2014\s*/g, ", "],
  [/\u2013/g, "-"],
  [/[\u2022\u25CF\u25E6]/g, "-"],
  [/[\u00A0\u2009\u202F]/g, " "],
];

export function plainCharacters(text) {
  return PLAIN.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text);
}

export function fitOneText(text, maxChars = DEFAULT_MAX_CHARS) {
  const whole = text.trim();

  if (whole.length <= maxChars) return whole;

  const room = whole.slice(0, maxChars - MORE.length).replace(/[\uD800-\uDBFF]$/, "");
  const lastSpace = room.search(/\s\S*$/);

  return (lastSpace > room.length / 2 ? room.slice(0, lastSpace) : room).trimEnd() + MORE;
}
