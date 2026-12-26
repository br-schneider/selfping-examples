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
  [/\u2190/g, "<-"],
  [/\u2194\uFE0F?/g, "<->"],
  [/\u2264/g, "<="],
  [/\u2265/g, ">="],
  [/\u2212/g, "-"],
  [/\u00D7/g, "x"],
  [/\u2122\uFE0F?/g, "(TM)"],
  [/\u00A9\uFE0F?/g, "(c)"],
  [/\u00AE\uFE0F?/g, "(R)"],
];

const SIGNS = [
  [/[\u2705\u2714\u2611]/u, "OK"],
  [/[\u274C\u2716\u274E]/u, "X"],
  [/\u26A0/u, "!"],
  [/\u{1F7E2}/u, "green"],
  [/\u{1F7E1}/u, "yellow"],
  [/\u{1F534}/u, "red"],
];

const EMOJI = /(?:(?:\p{Extended_Pictographic}|\p{Regional_Indicator})[\uFE0F\u{1F3FB}-\u{1F3FF}]*\u200D?)+ ?/gu;
const STARTS_WORD = /^[\p{L}\p{N}]/u;
const PLAIN_TEXT = /^[\n\r -_a-~\u00A1\u00A3-\u00A5\u00A7\u00BF\u00C4-\u00C7\u00C9\u00D1\u00D6\u00D8\u00DC\u00DF\u00E0\u00E4-\u00E6\u00E8\u00E9\u00EC\u00F1\u00F2\u00F6\u00F8\u00F9\u00FC\u20AC]*$/;
const COUNTS_TWICE = /[\^{}\\[~\]|\u20AC]/g;
const OTHER_ALPHABET_SHARE = 66 / 152;
const ONE_SEGMENT = 60;

export function plainCharacters(text) {
  return PLAIN.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text);
}

function spellOutEmoji(text) {
  const whole = text.replace(/\uFE0F?\u20E3/g, "");

  const spelled = whole
    .replace(EMOJI, (match, offset) => {
      const signs = Array.from(match, (character) => SIGNS.find(([pattern]) => pattern.test(character))?.[1]).filter(Boolean);
      const sign = signs.filter((word, index) => word !== signs[index - 1]).join(" ");
      const touchesBefore = offset > 0 && /\S/.test(whole[offset - 1]);
      const wantsAfter = match.endsWith(" ") || STARTS_WORD.test(whole.slice(offset + match.length));

      if (!sign) return touchesBefore && wantsAfter ? " " : "";

      return (touchesBefore ? " " : "") + sign + (wantsAfter ? " " : "");
    })
    .replace(/ +$/gm, "")
    .trim();

  return spelled || text;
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
  const original = text.trim();

  if (fits(original, maxChars)) return original;

  const whole = spellOutEmoji(original);

  if (fits(whole, maxChars)) return whole;

  let length = Math.min(whole.length, maxChars - MORE.length);

  while (!fits(cutAt(whole, length), maxChars)) length -= 1;

  return cutAt(whole, length);
}
