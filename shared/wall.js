/**
 * The wall's data format, shared by the page and the Netlify functions.
 *
 * A mark is a GRID × GRID board of lights. `dots` holds one character per
 * light, row by row from the top left: "0" is off, "1"–"8" pick a colour
 * from PALETTE. Names and notes are plain text.
 */
export const GRID = 32;
export const CELLS = GRID * GRID;

export const PALETTE = [
  null,
  { name: "White", hex: "#f4f4f4" },
  { name: "Red", hex: "#ff5b4f" },
  { name: "Orange", hex: "#ff9a3c" },
  { name: "Yellow", hex: "#ffd84d" },
  { name: "Green", hex: "#4cd97f" },
  { name: "Sky", hex: "#43bbf3" },
  { name: "Violet", hex: "#a08bff" },
  { name: "Pink", hex: "#ff72b6" },
];

export const NAME_MAX = 32;
export const NOTE_MAX = 120;
export const MIN_LIT = 6;

const DOTS_RE = new RegExp(`^[0-${PALETTE.length - 1}]{${CELLS}}$`);
// A bare domain only counts in lower case, so a missed space after a full
// stop ("Loved it.In the end…", "Great.Me too") isn't taken for a link.
const LINK_RE = /https?:\/\/|www\./i;
const DOMAIN_RE = /\b[a-z0-9-]+\.(com|net|org|io|me|dev|xyz|in|co|app|link|ly|gg|site|online|shop)\b/;
const hasLink = (text) => LINK_RE.test(text) || DOMAIN_RE.test(text);

/** Length in characters as a person counts them (an emoji is one). */
export const textLength = (value) => [...String(value ?? "")].length;

// Control characters, zero-width characters and bidi overrides.
const hidden = (code) => code < 32
  || (code >= 0x7f && code <= 0x9f)
  || (code >= 0x200b && code <= 0x200f)
  || (code >= 0x202a && code <= 0x202e)
  || (code >= 0x2060 && code <= 0x206f)
  || code === 0xfeff;

/** Strips invisible characters, collapses whitespace and trims to `max` characters. */
export const cleanText = (value, max) => {
  const visible = [...String(value ?? "")]
    .map((ch) => (hidden(ch.codePointAt(0)) ? " " : ch))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  return [...visible].slice(0, max).join("").trim();
};

export const litCount = (dots) => {
  let lit = 0;
  for (let i = 0; i < dots.length; i += 1) if (dots[i] !== "0") lit += 1;
  return lit;
};

/**
 * Checks a mark before it goes up. Returns the cleaned values and, for each
 * field that can't be used, a message that says how to put it right.
 */
export const checkMark = (input) => {
  const name = cleanText(input?.name, NAME_MAX);
  const note = cleanText(input?.note, NOTE_MAX);
  const dots = typeof input?.dots === "string" ? input.dots : "";
  const errors = {};
  if (!name) errors.name = "Add your name so people know who left this.";
  else if (hasLink(name)) errors.name = "Names can’t include links. Try just your name.";
  if (hasLink(note)) errors.note = "Notes can’t include links. Say it in words instead.";
  if (!DOTS_RE.test(dots)) errors.dots = "The drawing didn’t come through. Try pinning it again.";
  else if (litCount(dots) < MIN_LIT) errors.dots = `Light up at least ${MIN_LIT} dots to pin your mark.`;
  return { ok: Object.keys(errors).length === 0, errors, value: { name, note, dots } };
};
