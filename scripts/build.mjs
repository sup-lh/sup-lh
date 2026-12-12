/**
 * Build the GitHub Profile Visual System for https://github.com/sup-lh
 *
 * Radical Day-30 Subtraction edition — zero corner micro-annotations, zero
 * floating telemetry clutter, pure monumental typography & silent architectural form:
 *   1. `hero-{light,dark}.svg` (1200 x 392, transparent ground):
 *      - Handwritten Lowkii signature in open gallery air.
 *      - Dual-voice monumental headline: recessed Geist 800 ("Models guess.")
 *        into peak-ink Geist 800 ("Systems") + Instrument Serif Italic
 *        ("guarantee.") with skip-ink terracotta underline.
 *      - Silent 3D-projected isometric matrix crossed by a terracotta boundary
 *        plane from which 3 sculpted architectural pillars rise with crown light.
 *   2. `plate-01/02/03-{light,dark}.svg` (392 x 204, individually clickable):
 *      - Clean specimen proof plates: whisper-quiet hairline 01/02/03 + arrow,
 *        monumental tabular figure with surgical terracotta highlight, silent
 *        geometric emblem, and one crisp legible Chinese fact line.
 *   3. `chip-{site,llms,reeyo,miutenn,mail}-{light,dark}.svg` (native h=30):
 *      - Quiet monochrome hairline navigation tokens.
 *
 * Usage:
 *   node scripts/build.mjs <font-dir> <out-dir>
 */
import fs from "node:fs";
import path from "node:path";
import * as fontkit from "fontkit";

const [, , fontDirArg, outDirArg] = process.argv;
if (!fontDirArg || !outDirArg) {
  console.error("Usage: node scripts/build.mjs <font-dir> <out-dir>");
  process.exit(1);
}

const FONT_DIR = path.resolve(fontDirArg);
const OUT_DIR = path.resolve(outDirArg);

const FONT_FILES = {
  serif: "InstrumentSerif-Regular.ttf",
  "serif-i": "InstrumentSerif-Italic.ttf",
  sans: "Geist.ttf",
  mono: "GeistMono.ttf",
  cjk: "NotoSansSC.ttf",
};

const baseFontCache = new Map();
const varFontCache = new Map();

function getFont(key, wght = 400) {
  const cacheKey = `${key}:${wght}`;
  if (varFontCache.has(cacheKey)) return varFontCache.get(cacheKey);

  let base = baseFontCache.get(key);
  if (!base) {
    base = fontkit.openSync(path.join(FONT_DIR, FONT_FILES[key]));
    baseFontCache.set(key, base);
  }
  const clamped = Math.min(Math.max(wght, 100), 900);
  const inst = base.variationAxes?.wght ? base.getVariation({ wght: clamped }) : base;
  varFontCache.set(cacheKey, inst);
  return inst;
}

function num(v) {
  const s = v.toFixed(1);
  if (s === "-0.0" || s === "0.0") return "0";
  return s.endsWith(".0") ? s.slice(0, -2) : s;
}

function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const PROPORTIONAL_PUNCT = new Set(["·", "–", "↔", "→", "↗", "—"]);

function segmentRuns(str, key, wght) {
  const main = getFont(key, wght);
  const cjk = getFont("cjk", wght);
  const sans = key === "sans" ? main : getFont("sans", wght);

  const runs = [];
  for (const ch of str) {
    const cp = ch.codePointAt(0);
    let chosen;
    if (key === "cjk") {
      if ((cp <= 0x007e || PROPORTIONAL_PUNCT.has(ch)) && ch !== " " && sans.hasGlyphForCodePoint(cp)) {
        chosen = sans;
      } else if (cjk.hasGlyphForCodePoint(cp)) {
        chosen = cjk;
      } else if (sans.hasGlyphForCodePoint(cp)) {
        chosen = sans;
      } else {
        throw new Error(`Missing glyph for U+${cp.toString(16)} (${ch})`);
      }
    } else if (key === "mono" && (ch === "·" || ch === "↗" || ch === "→") && sans.hasGlyphForCodePoint(cp)) {
      chosen = sans;
    } else if (main.hasGlyphForCodePoint(cp)) {
      chosen = main;
    } else if (cjk.hasGlyphForCodePoint(cp)) {
      chosen = cjk;
    } else if (sans.hasGlyphForCodePoint(cp)) {
      chosen = sans;
    } else {
      throw new Error(`Missing glyph for U+${cp.toString(16)} (${ch})`);
    }

    if (runs.length && runs[runs.length - 1].font === chosen) {
      runs[runs.length - 1].text += ch;
    } else {
      runs.push({ font: chosen, text: ch });
    }
  }
  return runs;
}

function layoutRuns(str, key, size, wght = 400, tracking = 0) {
  const runs = segmentRuns(str, key, wght);
  const items = [];
  let totalW = 0;
  let glyphCount = 0;

  for (const run of runs) {
    const f = run.font;
    const sc = size / f.unitsPerEm;
    const layout = f.layout(run.text, { tnum: true, kern: true });
    for (let i = 0; i < layout.glyphs.length; i++) {
      const g = layout.glyphs[i];
      const pos = layout.positions[i];
      if (g.id === 0 && run.text[i] !== " ") {
        throw new Error(`Notdef glyph in "${str}" at "${run.text[i]}"`);
      }
      items.push({ glyph: g, pos, sc });
      totalW += pos.xAdvance * sc + tracking;
      glyphCount++;
    }
  }
  if (glyphCount > 0) totalW -= tracking;
  return { items, width: totalW };
}

function measure(str, key, size, wght = 400, tracking = 0) {
  if (!str) return 0;
  return layoutRuns(str, key, size, wght, tracking).width;
}

function assertFits(str, key, size, maxW, wght = 400, tracking = 0) {
  const w = measure(str, key, size, wght, tracking);
  if (w > maxW) {
    throw new Error(`Text overflow: "${str}" measured ${w.toFixed(1)}px > max ${maxW}px`);
  }
  return w;
}

function fmtCoords(vals) {
  let out = "";
  for (let i = 0; i < vals.length; i++) {
    const s = num(vals[i]);
    if (i > 0 && !s.startsWith("-")) out += " ";
    out += s;
  }
  return out;
}

function glyphPathD(glyph, sc, ox, oy) {
  const cmds = glyph.path.commands;
  if (!cmds || cmds.length === 0) return "";
  const out = [];
  let lx = null;
  let ly = null;
  let prevCmd = "";

  for (const c of cmds) {
    const a = c.args;
    switch (c.command) {
      case "moveTo": {
        const x = ox + a[0] * sc;
        const y = oy - a[1] * sc;
        out.push(`M${fmtCoords([x, y])}`);
        lx = x;
        ly = y;
        prevCmd = "M";
        break;
      }
      case "lineTo": {
        const x = ox + a[0] * sc;
        const y = oy - a[1] * sc;
        const sx = num(x);
        const sy = num(y);
        if (lx !== null && sx === num(lx) && sy === num(ly)) break;
        if (lx !== null && sy === num(ly)) {
          out.push(prevCmd === "H" ? ` ${sx}` : `H${sx}`);
          prevCmd = "H";
        } else if (lx !== null && sx === num(lx)) {
          out.push(prevCmd === "V" ? ` ${sy}` : `V${sy}`);
          prevCmd = "V";
        } else {
          const coords = fmtCoords([x, y]);
          out.push(
            prevCmd === "M" || prevCmd === "L"
              ? coords.startsWith("-")
                ? coords
                : ` ${coords}`
              : `L${coords}`
          );
          prevCmd = "L";
        }
        lx = x;
        ly = y;
        break;
      }
      case "quadraticCurveTo": {
        const x1 = ox + a[0] * sc;
        const y1 = oy - a[1] * sc;
        const x2 = ox + a[2] * sc;
        const y2 = oy - a[3] * sc;
        const coords = fmtCoords([x1, y1, x2, y2]);
        out.push(prevCmd === "Q" ? (coords.startsWith("-") ? coords : ` ${coords}`) : `Q${coords}`);
        lx = x2;
        ly = y2;
        prevCmd = "Q";
        break;
      }
      case "bezierCurveTo": {
        const x1 = ox + a[0] * sc;
        const y1 = oy - a[1] * sc;
        const x2 = ox + a[2] * sc;
        const y2 = oy - a[3] * sc;
        const x3 = ox + a[4] * sc;
        const y3 = oy - a[5] * sc;
        const coords = fmtCoords([x1, y1, x2, y2, x3, y3]);
        out.push(prevCmd === "C" ? (coords.startsWith("-") ? coords : ` ${coords}`) : `C${coords}`);
        lx = x3;
        ly = y3;
        prevCmd = "C";
        break;
      }
      case "closePath":
        out.push("Z");
        prevCmd = "Z";
        break;
    }
  }
  return out.join("");
}

function text(
  str,
  key,
  size,
  x,
  y,
  fill,
  { wght = 400, tracking = 0, anchor = "start", attrs = "", stroke = null, strokeWidth = 1 } = {}
) {
  if (!str) return "";
  const { items, width } = layoutRuns(str, key, size, wght, tracking);
  let cx = x;
  if (anchor === "end") cx -= width;
  else if (anchor === "middle") cx -= width / 2;

  const parts = [];
  for (const { glyph, pos, sc } of items) {
    const ox = cx + (pos.xOffset || 0) * sc;
    const oy = y - (pos.yOffset || 0) * sc;
    const d = glyphPathD(glyph, sc, ox, oy);
    if (d) parts.push(d);
    cx += pos.xAdvance * sc + tracking;
  }
  if (!parts.length) return "";
  const strokeAttr = stroke ? ` stroke="${stroke}" stroke-width="${num(strokeWidth)}"` : "";
  return `<path fill="${fill}"${strokeAttr}${attrs ? " " + attrs : ""} d="${parts.join("")}"/>`;
}

function wrapSvg(w, h, title, body, css = "") {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" ` +
    `role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>` +
    (css ? `<style>${css}</style>` : "") +
    body +
    `</svg>\n`
  );
}

// ---------------------------------------------------------------------------
// Lowkii's Exact Handwritten Fountain-Pen Signature
// ---------------------------------------------------------------------------

const SIGNATURE_STROKES = [
  "M 25 9 C 22 21, 17 34, 14 44 C 21 44.5, 31 43.5, 41 41.5",
  "M 61 27 C 56 23, 46 26, 45 35 C 44 43, 52 46, 59 42 C 65 38, 66 29, 59 26",
  "M 71 27 C 72 35, 74 42, 77 43 C 80 43, 84 35, 86 28 C 87 35, 90 42, 94 43 C 98 43, 102 34, 105 26",
  "M 118 10 C 116 21, 114 33, 113 44",
  "M 131 24 C 125 28, 119 32, 115 35 C 121 36, 127 40, 134 44",
  "M 145 27 C 144 33, 143 39, 143 44",
  "M 160 27 C 159 33, 158 39, 159 44 C 161 44.5, 165 43.5, 170 41",
];

function renderSignature(x, y, scale, t) {
  const strokes = SIGNATURE_STROKES.map((d) => `<path d="${d}"/>`).join("");
  return (
    `<g transform="translate(${num(x - 14 * scale)} ${num(y)}) scale(${num(scale)})" fill="none">` +
    `<g stroke="${t.ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${strokes}</g>` +
    `<circle cx="146.5" cy="17.5" r="2.9" fill="#FFE382" stroke="${t.ink}" stroke-width="1.35"/>` +
    `<circle cx="162" cy="17.5" r="2.75" fill="#FF6B1A"/>` +
    `</g>`
  );
}

// ---------------------------------------------------------------------------
// Silent Isometric Architectural Field (Zero Floating Text Annotations)
// ---------------------------------------------------------------------------

function poly(pts) {
  return pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${num(x)} ${num(y)}`).join("") + "Z";
}

function buildDeterministicField(originX, originY, t) {
  const ux = 32;
  const uy = 15.5;
  const vx = -32;
  const vy = 15.5;

  function iso(gx, gy, gz = 0) {
    return [originX + gx * ux + gy * vx, originY + gx * uy + gy * vy - gz];
  }

  const N = 7;
  const gap = 0.13;

  // Pure sculpted architectural triad rising cleanly from the ambient matrix
  const PILLARS = new Map([
    ["5,2", { h: 146, accent: true, delay: "0s" }],
    ["4,4", { h: 104, accent: false, delay: "1.4s" }],
    ["2,5", { h: 78, accent: false, delay: "2.8s" }],
  ]);

  function floorHeight(x, y) {
    const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    const f = s - Math.floor(s);
    const edgeFade = Math.min(x, y, N - 1 - x, N - 1 - y) === 0 ? 0.55 : 1;
    return (7 + f * 15) * edgeFade;
  }

  function cellOpacity(x, y) {
    const dx = (x - 3.2) / 3.9;
    const dy = (y - 3.2) / 3.9;
    const d = Math.hypot(dx, dy);
    if (d >= 1.12) return 0.18;
    if (d >= 0.88) return 0.42;
    if (d >= 0.68) return 0.72;
    return 1.0;
  }

  const out = [];

  out.push(
    `<ellipse cx="${num(originX + 20)}" cy="${num(originY + 86)}" rx="240" ry="136" fill="url(#field-glow)"/>`
  );

  const cells = [];
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      if ((x === 0 && y === 0) || (x === 0 && y === N - 1) || (x === N - 1 && y === 0) || (x === N - 1 && y === N - 1)) {
        continue;
      }
      cells.push({ x, y, depth: x + y });
    }
  }
  cells.sort((a, b) => a.depth - b.depth || a.x - b.x);

  let boundaryDrawn = false;

  for (const { x, y, depth } of cells) {
    if (!boundaryDrawn && depth > 5) {
      const b1 = iso(0.3, 5.15, 1);
      const b2 = iso(5.15, 0.3, 1);
      out.push(
        `<g>` +
          `<line x1="${num(b1[0])}" y1="${num(b1[1])}" x2="${num(b2[0])}" y2="${num(b2[1])}" ` +
          `stroke="${t.accent}" stroke-width="1.2" stroke-opacity="0.58" stroke-dasharray="4 4"/>` +
          `<line x1="${num(b1[0])}" y1="${num(b1[1])}" x2="${num(b2[0])}" y2="${num(b2[1])}" ` +
          `stroke="${t.accent}" stroke-width="4" stroke-opacity="0.14" class="scan-pulse"/>` +
          `</g>`
      );
      boundaryDrawn = true;
    }

    const pillar = PILLARS.get(`${x},${y}`);
    const h = pillar ? pillar.h : floorHeight(x, y);
    const op = pillar ? 1 : cellOpacity(x, y);

    const x0 = x + gap;
    const x1 = x + 1 - gap;
    const y0 = y + gap;
    const y1 = y + 1 - gap;

    const bN = iso(x0, y0, 0);
    const bE = iso(x1, y0, 0);
    const bS = iso(x1, y1, 0);
    const bW = iso(x0, y1, 0);

    const tN = iso(x0, y0, h);
    const tE = iso(x1, y0, h);
    const tS = iso(x1, y1, h);
    const tW = iso(x0, y1, h);

    if (!pillar) {
      const isProb = depth <= 5;
      out.push(
        `<g opacity="${num(op)}">` +
          `<path d="${poly([tW, tS, bS, bW])}" fill="${isProb ? t.tileLeftProb : t.tileLeftDet}"/>` +
          `<path d="${poly([tS, tE, bE, bS])}" fill="${isProb ? t.tileRightProb : t.tileRightDet}"/>` +
          `<path d="${poly([tN, tE, tS, tW])}" fill="${isProb ? t.tileTopProb : t.tileTopDet}" stroke="${t.tileEdge}" stroke-width="0.65"/>` +
          `</g>`
      );
    } else {
      const crownCenter = iso(x + 0.5, y + 0.5, h);
      const beamTopY = crownCenter[1] - 64;

      const beamPath = poly([
        [tW[0], tW[1]],
        [tS[0], tS[1]],
        [tE[0], tE[1]],
        [tE[0] + 7, beamTopY],
        [tW[0] - 7, beamTopY],
      ]);

      const bandTop = h - 14;
      const bandBot = h - 18.5;
      const btW = iso(x0, y1, bandTop);
      const btS = iso(x1, y1, bandTop);
      const btE = iso(x1, y0, bandTop);
      const bbW = iso(x0, y1, bandBot);
      const bbS = iso(x1, y1, bandBot);
      const bbE = iso(x1, y0, bandBot);

      out.push(`<g>`);
      out.push(
        `<path d="${beamPath}" fill="url(#${pillar.accent ? "beam-accent" : "beam-soft"})" class="beam-breath" style="animation-delay:${pillar.delay}"/>`
      );
      out.push(`<path d="${poly([tW, tS, bS, bW])}" fill="url(#pillar-left)"/>`);
      out.push(`<path d="${poly([tS, tE, bE, bS])}" fill="url(#pillar-right)"/>`);

      if (pillar.accent) {
        out.push(`<path d="${poly([btW, btS, bbS, bbW])}" fill="${t.accent}"/>`);
        out.push(`<path d="${poly([btS, btE, bbE, bbS])}" fill="${t.accentDeep}"/>`);
      } else {
        out.push(
          `<path d="M${num(btW[0])} ${num(btW[1])}L${num(btS[0])} ${num(btS[1])}L${num(btE[0])} ${num(btE[1])}" ` +
            `fill="none" stroke="${t.accent}" stroke-width="1.2" stroke-opacity="0.72"/>`
        );
      }

      out.push(
        `<path d="${poly([tN, tE, tS, tW])}" fill="url(#pillar-top)" stroke="${t.pillarRim}" stroke-width="0.95"/>`
      );
      out.push(
        `<line x1="${num(tS[0])}" y1="${num(tS[1])}" x2="${num(bS[0])}" y2="${num(bS[1])}" ` +
          `stroke="${t.pillarArris}" stroke-width="0.9"/>`
      );
      out.push(
        `<path d="${poly([bW, bS, bE, tE, tN, tW])}" fill="none" stroke="${t.pillarOutline}" stroke-width="0.75" stroke-linejoin="round"/>`
      );
      out.push(`</g>`);
    }
  }

  return out.join("");
}

// ---------------------------------------------------------------------------
// Calibrated Light & Dark Design Tokens (95/5 Energy Budget)
// ---------------------------------------------------------------------------

const THEMES = {
  light: {
    mode: "light",
    ink: "#121110",
    recessed: "#A09A91",
    body: "#3F3C37",
    muted: "#6E6960",
    rule: "#E5DFD6",
    ruleStrong: "#D6CEC2",
    accent: "#D14E24",
    accentDeep: "#9C3716",
    accentSoft: "rgba(209, 78, 36, 0.14)",
    plateBgA: "#FAF8F5",
    plateBgB: "#F5F1EB",
    plateBorder: "#E5DFD6",
    plateGhost: "#E3DCD1",
    chipBg: "#FAF8F5",
    chipBorder: "#E0D9CE",
    chipPrimaryBg: "#151413",
    chipPrimaryInk: "#FAF8F5",
    fieldGlow: "#E5C8AC",
    fieldGlowOp: "0.24",
    tileTopProb: "#F4F1EC",
    tileLeftProb: "#E7E2DA",
    tileRightProb: "#DCD5CA",
    tileTopDet: "#EFEBE4",
    tileLeftDet: "#E0D9CE",
    tileRightDet: "#D3CABB",
    tileEdge: "rgba(18, 17, 16, 0.08)",
    pillarTopA: "#FFFFFF",
    pillarTopB: "#F2ECE3",
    pillarLeftA: "#EFEAE1",
    pillarLeftB: "#DDD4C6",
    pillarRightA: "#D4C9B8",
    pillarRightB: "#BDB09C",
    pillarRim: "rgba(255, 255, 255, 0.96)",
    pillarArris: "rgba(255, 255, 255, 0.85)",
    pillarOutline: "rgba(18, 17, 16, 0.22)",
    beamAccentColor: "#D14E24",
    beamAccentOp: "0.18",
    beamSoftColor: "#B59C7E",
    beamSoftOp: "0.16",
    barBg: "#E7E1D8",
  },
  dark: {
    mode: "dark",
    ink: "#F4F0E8",
    recessed: "#656B76",
    body: "#C6C0B6",
    muted: "#938D83",
    rule: "#232933",
    ruleStrong: "#303845",
    accent: "#E3784B",
    accentDeep: "#A64E28",
    accentSoft: "rgba(227, 120, 75, 0.16)",
    plateBgA: "#141922",
    plateBgB: "#10141C",
    plateBorder: "#242B36",
    plateGhost: "#232A36",
    chipBg: "#141922",
    chipBorder: "#272F3B",
    chipPrimaryBg: "#F4F0E8",
    chipPrimaryInk: "#111318",
    fieldGlow: "#E3784B",
    fieldGlowOp: "0.13",
    tileTopProb: "#191E28",
    tileLeftProb: "#141820",
    tileRightProb: "#0F131A",
    tileTopDet: "#1E2430",
    tileLeftDet: "#171C26",
    tileRightDet: "#11151D",
    tileEdge: "rgba(244, 240, 232, 0.06)",
    pillarTopA: "#F2EAE0",
    pillarTopB: "#CFC4B4",
    pillarLeftA: "#423D37",
    pillarLeftB: "#21252E",
    pillarRightA: "#2B2926",
    pillarRightB: "#141820",
    pillarRim: "rgba(255, 248, 238, 0.72)",
    pillarArris: "rgba(244, 240, 232, 0.36)",
    pillarOutline: "rgba(244, 240, 232, 0.18)",
    beamAccentColor: "#E3784B",
    beamAccentOp: "0.24",
    beamSoftColor: "#DFB88C",
    beamSoftOp: "0.17",
    barBg: "#212733",
  },
};

// ---------------------------------------------------------------------------
// ACT I: Pure Monumental Editorial Frontispiece (1200 x 386, zero corner clutter)
// ---------------------------------------------------------------------------

function buildHero(t) {
  const W = 1200;
  const H = 386;
  const padL = 2;
  const p = [];

  p.push(
    `<defs>` +
      `<radialGradient id="field-glow" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="${t.fieldGlow}" stop-opacity="${t.fieldGlowOp}"/>` +
      `<stop offset="65%" stop-color="${t.fieldGlow}" stop-opacity="${num(Number(t.fieldGlowOp) * 0.25)}"/>` +
      `<stop offset="100%" stop-color="${t.fieldGlow}" stop-opacity="0"/>` +
      `</radialGradient>` +
      `<linearGradient id="pillar-top" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.pillarTopA}"/>` +
      `<stop offset="100%" stop-color="${t.pillarTopB}"/>` +
      `</linearGradient>` +
      `<linearGradient id="pillar-left" x1="0%" y1="0%" x2="0%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.pillarLeftA}"/>` +
      `<stop offset="100%" stop-color="${t.pillarLeftB}"/>` +
      `</linearGradient>` +
      `<linearGradient id="pillar-right" x1="0%" y1="0%" x2="0%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.pillarRightA}"/>` +
      `<stop offset="100%" stop-color="${t.pillarRightB}"/>` +
      `</linearGradient>` +
      `<linearGradient id="beam-accent" x1="0%" y1="100%" x2="0%" y2="0%">` +
      `<stop offset="0%" stop-color="${t.beamAccentColor}" stop-opacity="${t.beamAccentOp}"/>` +
      `<stop offset="100%" stop-color="${t.beamAccentColor}" stop-opacity="0"/>` +
      `</linearGradient>` +
      `<linearGradient id="beam-soft" x1="0%" y1="100%" x2="0%" y2="0%">` +
      `<stop offset="0%" stop-color="${t.beamSoftColor}" stop-opacity="${t.beamSoftOp}"/>` +
      `<stop offset="100%" stop-color="${t.beamSoftColor}" stop-opacity="0"/>` +
      `</linearGradient>` +
      `</defs>`
  );

  // 1. Clean handwritten signature standing alone in generous open air
  p.push(renderSignature(padL, 6, 0.78, t));

  // 2. Right silent sculpted isometric field (zero floating labels or corner captions)
  p.push(buildDeterministicField(958, 146, t));

  // 3. Left monumental dual-voice display typography
  const sansSize = 80;
  const serifSize = 95;
  p.push(text("Models guess.", "sans", sansSize, padL - 4, 152, t.recessed, { wght: 800, tracking: -3.2 }));

  const line2Y = 246;
  const wSystems = measure("Systems ", "sans", sansSize, 800, -3.2);
  const wGuarantee = measure("guarantee", "serif-i", serifSize, 400, -1.5);
  const guarX = padL - 4 + wSystems;

  const totalLine2 = wSystems + wGuarantee + measure(".", "serif", serifSize, 400, 0);
  if (totalLine2 > 714) {
    throw new Error(`Hero Line 2 too wide: ${totalLine2.toFixed(1)}px`);
  }

  p.push(text("Systems ", "sans", sansSize, padL - 4, line2Y, t.ink, { wght: 800, tracking: -3.2 }));
  p.push(text("guarantee", "serif-i", serifSize, guarX, line2Y, t.ink, { wght: 400, tracking: -1.5 }));
  p.push(text(".", "serif", serifSize, guarX + wGuarantee + 1, line2Y, t.accent, { wght: 400 }));

  // Razor skip-ink terracotta underline clearing italic 'g' descender
  p.push(
    `<line x1="${num(guarX + 44)}" y1="${num(line2Y + 11.5)}" x2="${num(guarX + wGuarantee - 2)}" y2="${num(line2Y + 11.5)}" ` +
      `stroke="${t.accent}" stroke-width="2.2" stroke-linecap="square"/>`
  );

  // 4. Crisp Chinese positioning (two calm lines, generous scale)
  const cnLead = "让概率模型，跑在确定性工程边界里。";
  assertFits(cnLead, "cjk", 23, 660, 500, 0.35);
  p.push(text(cnLead, "cjk", 23, padL, 320, t.ink, { wght: 500, tracking: 0.35 }));

  const cnSub = "企业级 AI 架构师 · 广深 FDE 团队负责人 · 从生产系统到组织标准";
  assertFits(cnSub, "cjk", 17, 680, 400, 0.25);
  p.push(text(cnSub, "cjk", 17, padL, 356, t.muted, { wght: 400, tracking: 0.25 }));

  const css = [
    `.beam-breath{animation:beamCalm 6.4s ease-in-out infinite}`,
    `@keyframes beamCalm{0%,100%{opacity:1}50%{opacity:.52}}`,
    `.scan-pulse{animation:scanCalm 4.8s ease-in-out infinite}`,
    `@keyframes scanCalm{0%,100%{opacity:.95}50%{opacity:.22}}`,
    `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`,
  ].join("");

  return wrapSvg(
    W,
    H,
    "Lowkii — Models guess. Systems guarantee. 让概率模型跑在确定性工程边界里。",
    p.join(""),
    css
  );
}

// ---------------------------------------------------------------------------
// ACT II: Three Minimal Specimen Proof Plates (392 x 204, zero micro-captions)
// ---------------------------------------------------------------------------

function buildPlate01(t) {
  const W = 392;
  const H = 204;
  const p = [];

  p.push(
    `<defs><linearGradient id="p1-bg" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.plateBgA}"/><stop offset="100%" stop-color="${t.plateBgB}"/>` +
      `</linearGradient></defs>`
  );
  p.push(
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="url(#p1-bg)" stroke="${t.plateBorder}" stroke-width="1"/>`
  );

  // Subtle architectural ghost numeral + quiet corner arrow only
  p.push(
    text("01", "sans", 88, W - 20, 112, "none", {
      wght: 800,
      tracking: -4.5,
      anchor: "end",
      stroke: t.plateGhost,
      strokeWidth: 1.0,
    })
  );
  p.push(text("↗", "sans", 16, W - 22, 34, t.accent, { wght: 600, anchor: "end" }));

  // Monumental tabular metric
  const numY = 92;
  const w14 = measure("14", "sans", 74, 800, -3.2);
  const w2 = measure("2", "sans", 74, 800, -3.2);
  p.push(text("14", "sans", 74, 24, numY, t.ink, { wght: 800, tracking: -3.2 }));
  p.push(text("2", "sans", 74, 24 + w14, numY, t.accent, { wght: 800, tracking: -3.2 }));
  p.push(text("家企业", "cjk", 20, 24 + w14 + w2 + 12, numY - 6, t.body, { wght: 500, tracking: 0.4 }));

  // Silent geometric progression bars (pure form, zero cramped micro-captions)
  const barY = 136;
  const bars = [7, 9, 11, 14, 17, 20, 24, 29, 34];
  bars.forEach((bh, i) => {
    const bx = 26 + i * 16;
    const isPeak = i >= 7;
    p.push(
      `<rect x="${bx}" y="${barY - bh}" width="10" height="${bh}" rx="2" ` +
        `fill="${isPeak ? t.accent : t.barBg}" opacity="${isPeak ? (i === 8 ? "1" : "0.62") : "0.9"}"/>`
    );
  });

  // Single crisp divider + legible fact line
  p.push(`<line x1="26" y1="152.5" x2="${W - 26}" y2="152.5" stroke="${t.rule}" stroke-width="1"/>`);
  const foot = "1→9 梯队全员认证 · 866W ARR · NDR 106.65%";
  assertFits(foot, "cjk", 15, W - 52, 400, 0.12);
  p.push(text(foot, "cjk", 15, 26, 181, t.body, { wght: 400, tracking: 0.12 }));

  return wrapSvg(W, H, "142 家企业 — 1→9 梯队全员认证，866W ARR，NDR 106.65%", p.join(""));
}

function buildPlate02(t) {
  const W = 392;
  const H = 204;
  const p = [];

  p.push(
    `<defs><linearGradient id="p2-bg" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.plateBgA}"/><stop offset="100%" stop-color="${t.plateBgB}"/>` +
      `</linearGradient></defs>`
  );
  p.push(
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="url(#p2-bg)" stroke="${t.plateBorder}" stroke-width="1"/>`
  );

  p.push(
    text("02", "sans", 88, W - 20, 112, "none", {
      wght: 800,
      tracking: -4.5,
      anchor: "end",
      stroke: t.plateGhost,
      strokeWidth: 1.0,
    })
  );
  p.push(text("↗", "sans", 16, W - 22, 34, t.accent, { wght: 600, anchor: "end" }));

  const numY = 92;
  const w0 = measure("0", "sans", 74, 800, -3.2);
  const w5 = measure("5", "sans", 74, 800, -3.2);
  p.push(text("0", "sans", 74, 24, numY, t.ink, { wght: 800, tracking: -3.2 }));
  p.push(text("5", "sans", 74, 24 + w0, numY, t.accent, { wght: 800, tracking: -3.2 }));
  p.push(text("站商用矩阵", "cjk", 20, 24 + w0 + w5 + 12, numY - 6, t.body, { wght: 500, tracking: 0.4 }));

  // Silent 3-tier platform schematic (L3 / L2 / L1 — pure geometric signal)
  for (let i = 0; i < 3; i++) {
    p.push(
      `<rect x="${26 + i * 48}" y="110" width="42" height="8" rx="2" fill="${t.barBg}" stroke="${t.ruleStrong}" stroke-width="0.7"/>`
    );
  }
  p.push(`<rect x="26" y="121.5" width="138" height="6.5" rx="2" fill="${t.accent}" opacity="0.88"/>`);
  for (let i = 0; i < 5; i++) {
    p.push(`<rect x="${26 + i * 28.5}" y="131.5" width="24" height="5.5" rx="1.5" fill="${t.barBg}"/>`);
  }

  p.push(`<line x1="26" y1="152.5" x2="${W - 26}" y2="152.5" stroke="${t.rule}" stroke-width="1"/>`);
  const foot = "5 大共享中台 · 15,000+ 用户 · 月 GMV 20W+";
  assertFits(foot, "cjk", 15, W - 52, 400, 0.12);
  p.push(text(foot, "cjk", 15, 26, 181, t.body, { wght: 400, tracking: 0.12 }));

  return wrapSvg(W, H, "05 站商用矩阵 — 5 大共享中台，15,000+ 用户，月 GMV 20W+", p.join(""));
}

function buildPlate03(t) {
  const W = 392;
  const H = 204;
  const p = [];

  p.push(
    `<defs><linearGradient id="p3-bg" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.plateBgA}"/><stop offset="100%" stop-color="${t.plateBgB}"/>` +
      `</linearGradient></defs>`
  );
  p.push(
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="url(#p3-bg)" stroke="${t.plateBorder}" stroke-width="1"/>`
  );

  p.push(
    text("03", "sans", 88, W - 20, 112, "none", {
      wght: 800,
      tracking: -4.5,
      anchor: "end",
      stroke: t.plateGhost,
      strokeWidth: 1.0,
    })
  );
  p.push(text("↗", "sans", 16, W - 22, 34, t.accent, { wght: 600, anchor: "end" }));

  const numY = 92;
  const w1 = measure("1", "sans", 74, 800, -3.2);
  const w0 = measure("0", "sans", 74, 800, -3.2);
  p.push(text("1", "sans", 74, 24, numY, t.ink, { wght: 800, tracking: -3.2 }));
  p.push(text("0", "sans", 74, 24 + w1, numY, t.accent, { wght: 800, tracking: -3.2 }));
  p.push(text("支实拍案例", "cjk", 20, 24 + w1 + w0 + 12, numY - 6, t.body, { wght: 500, tracking: 0.4 }));

  // Silent 9:16 storyboard filmstrip emblem
  for (let i = 0; i < 5; i++) {
    const fx = 26 + i * 28;
    const active = i === 2;
    p.push(
      `<rect x="${fx}" y="${active ? 105 : 109}" width="21" height="${active ? 33 : 27}" rx="3" ` +
        `fill="${active ? t.accentSoft : t.barBg}" stroke="${active ? t.accent : t.ruleStrong}" stroke-width="${active ? 1.2 : 0.7}"/>`
    );
    if (active) {
      p.push(`<path d="M${fx + 8.5} 117L${fx + 14.5} 121.5L${fx + 8.5} 126Z" fill="${t.accent}"/>`);
    }
  }

  p.push(`<line x1="26" y1="152.5" x2="${W - 26}" y2="152.5" stroke="${t.rule}" stroke-width="1"/>`);
  const foot = "5 套独立系统 · 1 套工程工具链 · 实拍展厅";
  assertFits(foot, "cjk", 15, W - 52, 400, 0.12);
  p.push(text(foot, "cjk", 15, 26, 181, t.body, { wght: 400, tracking: 0.12 }));

  return wrapSvg(W, H, "10 支实拍案例 — 5 套独立系统与 1 套工程工具链", p.join(""));
}

// ---------------------------------------------------------------------------
// ACT III: Quiet Architectural Hairline Portal Chips (native h=30)
// ---------------------------------------------------------------------------

const CHIPS = [
  { id: "site", label: "notes.exonflow.com ↗", primary: true, dot: true },
  { id: "llms", label: "AI 档案  /llms", primary: false, dot: false },
  { id: "reeyo", label: "REEYO  SaaS", primary: false, dot: false },
  { id: "miutenn", label: "Miutenn  Growth", primary: false, dot: false },
  { id: "mail", label: "suplin00001@gmail.com", primary: false, dot: false },
];

function buildChip(spec, t) {
  const H = 30;
  const isMonoOnly = /^[A-Za-z0-9.@/ ↗-]+$/.test(spec.label);
  const fontKey = isMonoOnly ? "mono" : "cjk";
  const fontSize = isMonoOnly ? 11.5 : 12;
  const tracking = isMonoOnly ? 0.5 : 0.3;
  const wght = spec.primary ? 600 : 500;
  const textW = measure(spec.label, fontKey, fontSize, wght, tracking);

  const padX = 18;
  const dotSpace = spec.dot ? 14 : 0;
  const W = Math.ceil(textW + padX * 2 + dotSpace);

  const bg = spec.primary ? t.chipPrimaryBg : t.chipBg;
  const border = spec.primary ? t.chipPrimaryBg : t.chipBorder;
  const fg = spec.primary ? t.chipPrimaryInk : t.body;

  const p = [];
  p.push(
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="6" fill="${bg}" stroke="${border}" stroke-width="1"/>`
  );
  if (spec.dot) {
    p.push(`<circle cx="${padX + 3}" cy="${H / 2}" r="2.8" fill="${t.accent}"/>`);
  }
  p.push(
    text(spec.label, fontKey, fontSize, padX + dotSpace, 19.2, fg, {
      wght,
      tracking,
    })
  );

  return wrapSvg(W, H, spec.label, p.join(""));
}

// ---------------------------------------------------------------------------
// Generate All Assets & Validate Strict XML Integrity
// ---------------------------------------------------------------------------

fs.mkdirSync(OUT_DIR, { recursive: true });

for (const oldFile of ["gallery-light.svg", "gallery-dark.svg"]) {
  const oldPath = path.join(OUT_DIR, oldFile);
  if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
}

const manifest = [];

function emit(filename, svg) {
  if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(svg)) {
    throw new Error(`Unescaped ampersand detected in ${filename}`);
  }
  if (/<script\b/i.test(svg)) {
    throw new Error(`Forbidden <script> tag detected in ${filename}`);
  }
  const outPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(outPath, svg, "utf8");
  manifest.push({ filename, kb: (svg.length / 1024).toFixed(1) });
}

for (const [name, theme] of Object.entries(THEMES)) {
  emit(`hero-${name}.svg`, buildHero(theme));
  emit(`plate-01-${name}.svg`, buildPlate01(theme));
  emit(`plate-02-${name}.svg`, buildPlate02(theme));
  emit(`plate-03-${name}.svg`, buildPlate03(theme));
  for (const chip of CHIPS) {
    emit(`chip-${chip.id}-${name}.svg`, buildChip(chip, theme));
  }
}

console.log(`Generated ${manifest.length} SVGs in ${OUT_DIR}:`);
for (const m of manifest) {
  console.log(`  [ok] ${m.filename.padEnd(26)} ${m.kb} KB`);
}
