export const DEFAULT_MAX_CHARS = 456;

const MORE = '... (reply "more")';

const PLAIN = [
  [/[\u2018\u2019]/g, "'"],
  [/[\u201C\u201D]/g, '"'],
  [/\u2026/g, "..."],
  [/\s*\u2014\s*/g, ", "],
  [/\u2013/g, "-"],
  [/[\u2022\u25CF\u25E6]/g, "-"],
  [/[\u00A0\u2009\u202F\t]/g, " "],
  [/[`\u00B4]/g, "'"],
  [/\u2192/g, "->"],
];

const EMOJI = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}\u200D\uFE0F\u20E3])+ ?/gu;
const PLAIN_TEXT = /^[\n\r -_a-~\u00A1\u00A3-\u00A5\u00A7\u00BF\u00C4-\u00C7\u00C9\u00D1\u00D6\u00D8\u00DC\u00DF\u00E0\u00E4-\u00E6\u00E8\u00E9\u00EC\u00F1\u00F2\u00F6\u00F8\u00F9\u00FC\u20AC]*$/;
const COUNTS_TWICE = /[\^{}\\[~\]|\u20AC]/g;
const OTHER_ALPHABET_SHARE = 66 / 152;
const ONE_SEGMENT = 60;

export function plainCharacters(text) {
  const plain = PLAIN.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text);

  return plain.replace(EMOJI, "").trim() ? plain.replace(EMOJI, "") : plain;
}

const size = (text) => text.length + (text.match(COUNTS_TWICE)?.length ?? 0);

function fits(text, maxChars) {
  if (PLAIN_TEXT.test(text)) return size(text) <= maxChars;

  return text.length <= Math.max(ONE_SEGMENT, Math.floor(maxChars * OTHER_ALPHABET_SHARE));
}

function cutAt(text, length) {
  const room = text.slice(0, length).replace(/[\uD800-\uDBFF]$/, "");
  const lastSpace = room.search(/\s\S*$/);

  return (lastSpace > room.length / 2 ? room.slice(0, lastSpace) : room).trimEnd() + MORE;
}

export function fitOneText(text, maxChars = DEFAULT_MAX_CHARS) {
  const whole = text.trim();

  if (fits(whole, maxChars)) return whole;

  let length = Math.min(whole.length, maxChars - MORE.length);

  while (!fits(cutAt(whole, length), maxChars)) length -= 1;

  return cutAt(whole, length);
}
