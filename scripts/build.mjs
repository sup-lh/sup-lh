/**
 * Build the Borderless Breakout GitHub Profile Visual System for https://github.com/sup-lh
 *
 * Zero cards. Zero bounding cages. Zero AI Bento boxes. Zero corner annotations.
 * Order emerges purely from monumental scale, open architectural datum planes,
 * true alpha-masked z-layering, and forms that physically break past their horizon lines:
 *
 *   1. `hero-{light,dark}.svg` (1200 x 380, transparent ground):
 *      - Handwritten Lowkii signature in open gallery air.
 *      - Dual-voice monumental headline: recessed Geist 800 ("Models guess.")
 *        into peak-ink Geist 800 ("Systems") + Instrument Serif Italic
 *        ("guarantee.") with skip-ink terracotta underline.
 *      - Silent 3D-projected isometric field with 3 rising sculptural pillars.
 *   2. `metric-01/02/03-{light,dark}.svg` (396 x 226, 100% transparent, individually clickable):
 *      - ZERO card backgrounds, ZERO rounded rectangles, ZERO enclosing frames.
 *      - One open architectural horizon hairline runs cleanly across the composition.
 *      - Monumental 104px numerals (142 / 05 / 10) physically straddle and break
 *        ABOVE the horizon line, using true SVG alpha-mask knockouts so background
 *        elevation lines and breakout forms slice cleanly behind the foreground type
 *        on any GitHub theme (#FFFFFF, #0D1117, #22272E):
 *          * 01 (142): Rising stepped bars erupting past the upper ceiling line with terracotta summit.
 *          * 02 (05): Cantilevered 3-tier open datum planes piercing horizontally past the numeral.
 *          * 03 (10): Splayed open 9:16 gallery film frames breaking diagonally upward into open sky.
 *   3. `link-{site,llms,reeyo,miutenn,mail}-{light,dark}.svg` (native h=30, borderless editorial nav):
 *      - Only the primary portal carries a crisp dark/light ink pill; all secondary
 *        links float completely unboxed on transparent ground.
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

const PROPORTIONAL_PUNCT = new Set(["·", "–", "↔", "→", "↗", "—", "/"]);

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

function textPathD(str, key, size, x, y, { wght = 400, tracking = 0, anchor = "start" } = {}) {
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
  return parts.join("");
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
  const d = textPathD(str, key, size, x, y, { wght, tracking, anchor });
  if (!d) return "";
  const strokeAttr = stroke ? ` stroke="${stroke}" stroke-width="${num(strokeWidth)}"` : "";
  return `<path fill="${fill}"${strokeAttr}${attrs ? " " + attrs : ""} d="${d}"/>`;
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
// Silent Isometric Architectural Field (Hero Right)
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
    rule: "#DCD5CA",
    ruleSoft: "#EAE4DB",
    ruleStrong: "#C6BDB0",
    accent: "#D14E24",
    accentDeep: "#9C3716",
    accentSoft: "rgba(209, 78, 36, 0.14)",
    accentGlow: "rgba(209, 78, 36, 0.08)",
    ghostStroke: "#DDD6CB",
    barBg: "#E6E0D6",
    barFillSoft: "#EFEAE1",
    primaryPillBg: "#151413",
    primaryPillInk: "#FAF8F5",
    // Isometric field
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
  },
  dark: {
    mode: "dark",
    ink: "#F4F0E8",
    recessed: "#656B76",
    body: "#C6C0B6",
    muted: "#938D83",
    rule: "#2B323E",
    ruleSoft: "#1E242E",
    ruleStrong: "#3A4352",
    accent: "#E3784B",
    accentDeep: "#A64E28",
    accentSoft: "rgba(227, 120, 75, 0.16)",
    accentGlow: "rgba(227, 120, 75, 0.11)",
    ghostStroke: "#262D3A",
    barBg: "#1E2430",
    barFillSoft: "#161B24",
    primaryPillBg: "#F4F0E8",
    primaryPillInk: "#111318",
    // Isometric field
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
  },
};

// ---------------------------------------------------------------------------
// ACT I: Pure Monumental Editorial Frontispiece (1200 x 380)
// ---------------------------------------------------------------------------

function buildHero(t) {
  const W = 1200;
  const H = 380;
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

  p.push(renderSignature(padL, 6, 0.78, t));
  p.push(buildDeterministicField(958, 144, t));

  const sansSize = 80;
  const serifSize = 95;
  p.push(text("Models guess.", "sans", sansSize, padL - 4, 150, t.recessed, { wght: 800, tracking: -3.2 }));

  const line2Y = 244;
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

  p.push(
    `<line x1="${num(guarX + 44)}" y1="${num(line2Y + 11.5)}" x2="${num(guarX + wGuarantee - 2)}" y2="${num(line2Y + 11.5)}" ` +
      `stroke="${t.accent}" stroke-width="2.2" stroke-linecap="square"/>`
  );

  const cnLead = "让概率模型，跑在确定性工程边界里。";
  assertFits(cnLead, "cjk", 23, 660, 500, 0.35);
  p.push(text(cnLead, "cjk", 23, padL, 316, t.ink, { wght: 500, tracking: 0.35 }));

  const cnSub = "企业级 AI 架构师 · 广深 FDE 团队负责人 · 从生产系统到组织标准";
  assertFits(cnSub, "cjk", 17, 680, 400, 0.25);
  p.push(text(cnSub, "cjk", 17, padL, 352, t.muted, { wght: 400, tracking: 0.25 }));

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
// ACT II: Borderless Breakout Architectural Metrics (396 x 226 each, ZERO CARDS!)
// Each metric floats on pure transparent ground; monumental numerals & dynamic
// architectural forms physically pierce & break PAST an open horizon datum line,
// using true SVG alpha-mask knockouts so lines slice cleanly behind foreground ink!
// ---------------------------------------------------------------------------

function buildMetric01(t) {
  const W = 396;
  const H = 226;
  const horizonY = 124; // Shared continuous open architectural datum line
  const numY = 136; // Numeral physically crosses & drops 12px PAST the horizon line!
  const numSize = 104;
  const p = [];

  const w14 = measure("14", "sans", numSize, 800, -4.5);
  const d14 = textPathD("14", "sans", numSize, 0, numY, { wght: 800, tracking: -4.5 });
  const d2 = textPathD("2", "sans", numSize, w14, numY, { wght: 800, tracking: -4.5 });
  const fullNumD = d14 + d2;

  // True transparent alpha-mask knockout around the giant "142" so the open horizon
  // and ascending bars break cleanly behind the numerals on ANY GitHub background!
  p.push(
    `<defs>` +
      `<mask id="m1-ko">` +
      `<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>` +
      `<path d="${fullNumD}" fill="#000000" stroke="#000000" stroke-width="11" stroke-linejoin="round"/>` +
      `</mask>` +
      `<linearGradient id="m1-peak" x1="0%" y1="100%" x2="0%" y2="0%">` +
      `<stop offset="0%" stop-color="${t.accent}" stop-opacity="0.28"/>` +
      `<stop offset="100%" stop-color="${t.accent}" stop-opacity="1"/>` +
      `</linearGradient>` +
      `<linearGradient id="m1-plume" x1="0%" y1="100%" x2="0%" y2="0%">` +
      `<stop offset="0%" stop-color="${t.accent}" stop-opacity="0.16"/>` +
      `<stop offset="100%" stop-color="${t.accent}" stop-opacity="0"/>` +
      `</linearGradient>` +
      `</defs>`
  );

  // LAYER 0 (Masked behind giant foreground 142):
  // Open architectural datum line + ceiling guide + ascending stepped columns
  // where the final terracotta column LITERALLY BREAKS ABOVE the upper ceiling line!
  const ceilingY = 48;
  p.push(`<g mask="url(#m1-ko)">`);
  // Faint upper ceiling hairline (what gets broken!)
  p.push(
    `<line x1="172" y1="${ceilingY}.5" x2="${W - 8}" y2="${ceilingY}.5" stroke="${t.ruleSoft}" stroke-width="1" stroke-dasharray="3 4"/>`
  );
  // Open horizon datum line (zero box!)
  p.push(`<line x1="0" y1="${horizonY}.5" x2="${W}" y2="${horizonY}.5" stroke="${t.rule}" stroke-width="1"/>`);
  // Ascending architectural bars rising from the horizon — final bar breaks cleanly ABOVE ceilingY!
  const bars = [
    { x: 186, h: 16, peak: false },
    { x: 210, h: 24, peak: false },
    { x: 234, h: 35, peak: false },
    { x: 258, h: 48, peak: false },
    { x: 282, h: 64, peak: false },
    { x: 306, h: 82, peak: "mid" },
    { x: 332, h: 112, peak: "top" }, // reaches y=12 — soaring 36px PAST ceilingY!
  ];
  for (const b of bars) {
    const by = horizonY - b.h;
    if (b.peak === "top") {
      // Soft upward breakout plume above the summit
      p.push(`<rect x="${b.x - 5}" y="0" width="24" height="${by + 16}" fill="url(#m1-plume)"/>`);
      p.push(`<rect x="${b.x}" y="${by}" width="14" height="${b.h}" rx="2" fill="url(#m1-peak)"/>`);
      // Crisp floating datum tick piercing past summit
      p.push(`<rect x="${b.x}" y="${by - 6}" width="14" height="2.5" rx="1" fill="${t.accent}"/>`);
    } else if (b.peak === "mid") {
      p.push(`<rect x="${b.x}" y="${by}" width="12" height="${b.h}" rx="2" fill="${t.accent}" opacity="0.45"/>`);
    } else {
      p.push(`<rect x="${b.x}" y="${by}" width="12" height="${b.h}" rx="2" fill="${t.barBg}"/>`);
    }
  }
  p.push(`</g>`);

  // LAYER 1 (Foreground — giant "142" straddling the horizon freely, zero frame!)
  p.push(`<path fill="${t.ink}" d="${d14}"/>`);
  p.push(`<path fill="${t.accent}" d="${d2}"/>`);

  // LAYER 2 (Open editorial typography beneath the broken horizon line)
  p.push(text("家企业", "cjk", 20, 2, 174, t.ink, { wght: 600, tracking: 0.4 }));
  const unitW = measure("家企业", "cjk", 20, 600, 0.4);
  p.push(text("↗", "sans", 18, 2 + unitW + 8, 173, t.accent, { wght: 600 }));

  const foot = "1→9 梯队全员认证 · 866W ARR · NDR 106.65%";
  assertFits(foot, "cjk", 15, W - 8, 400, 0.12);
  p.push(text(foot, "cjk", 15, 2, 206, t.muted, { wght: 400, tracking: 0.12 }));

  return wrapSvg(W, H, "142 家企业 — 1→9 梯队全员认证，866W ARR，NDR 106.65%", p.join(""));
}

function buildMetric02(t) {
  const W = 396;
  const H = 226;
  const horizonY = 124;
  const numY = 136;
  const numSize = 104;
  const p = [];

  const w0 = measure("0", "sans", numSize, 800, -4.5);
  const d0 = textPathD("0", "sans", numSize, 4, numY, { wght: 800, tracking: -4.5 });
  const d5 = textPathD("5", "sans", numSize, 4 + w0, numY, { wght: 800, tracking: -4.5 });
  const fullNumD = d0 + d5;

  p.push(
    `<defs>` +
      `<mask id="m2-ko">` +
      `<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>` +
      `<path d="${fullNumD}" fill="#000000" stroke="#000000" stroke-width="11" stroke-linejoin="round"/>` +
      `</mask>` +
      `<linearGradient id="m2-spine" x1="0%" y1="0%" x2="100%" y2="0%">` +
      `<stop offset="0%" stop-color="${t.accent}" stop-opacity="0.18"/>` +
      `<stop offset="55%" stop-color="${t.accent}" stop-opacity="0.95"/>` +
      `<stop offset="100%" stop-color="${t.accent}" stop-opacity="0.45"/>` +
      `</linearGradient>` +
      `</defs>`
  );

  // LAYER 0 (Masked behind giant foreground 05):
  // Open horizon + cantilevered 3-tier architectural planes piercing horizontally
  // straight through and BEYOND the numeral — zero enclosing box!
  p.push(`<g mask="url(#m2-ko)">`);
  p.push(`<line x1="0" y1="${horizonY}.5" x2="${W}" y2="${horizonY}.5" stroke="${t.rule}" stroke-width="1"/>`);

  // Cantilevered L3 / L2 / L1 architectural slabs extending past the right edge of 05
  // L3: three floating open app bars
  p.push(`<rect x="132" y="42" width="68" height="10" rx="2" fill="${t.barBg}"/>`);
  p.push(`<rect x="210" y="42" width="68" height="10" rx="2" fill="${t.barBg}"/>`);
  p.push(`<rect x="288" y="42" width="84" height="10" rx="2" fill="${t.barBg}"/>`);

  // L2: continuous terracotta Unified SDK spine emerging from behind 5 out to x=392!
  p.push(`<rect x="88" y="68" width="304" height="8" rx="2" fill="url(#m2-spine)"/>`);
  // Crisp terminal beacon breaking past the right datum edge
  p.push(`<circle cx="388" cy="72" r="3.5" fill="${t.accent}"/>`);

  // L1: five stepped shared mid-platform bars floating openly above the horizon
  for (let i = 0; i < 5; i++) {
    p.push(`<rect x="${132 + i * 48}" y="92" width="38" height="7" rx="1.5" fill="${t.barBg}" opacity="0.88"/>`);
  }
  // Open vertical architectural tie-lines connecting the cantilevered tiers
  for (const tx of [166, 244, 326]) {
    p.push(`<line x1="${tx}.5" y1="52" x2="${tx}.5" y2="92" stroke="${t.rule}" stroke-width="1" stroke-dasharray="2 3"/>`);
  }
  p.push(`</g>`);

  // LAYER 1 (Foreground — giant "05" straddling the cantilevered planes & horizon!)
  p.push(`<path fill="${t.ink}" d="${d0}"/>`);
  p.push(`<path fill="${t.accent}" d="${d5}"/>`);

  // LAYER 2 (Open editorial typography beneath)
  p.push(text("站商用矩阵", "cjk", 20, 6, 174, t.ink, { wght: 600, tracking: 0.4 }));
  const unitW = measure("站商用矩阵", "cjk", 20, 600, 0.4);
  p.push(text("↗", "sans", 18, 6 + unitW + 8, 173, t.accent, { wght: 600 }));

  const foot = "5 大共享中台 · 15,000+ 用户 · 月 GMV 20W+";
  assertFits(foot, "cjk", 15, W - 12, 400, 0.12);
  p.push(text(foot, "cjk", 15, 6, 206, t.muted, { wght: 400, tracking: 0.12 }));

  return wrapSvg(W, H, "05 站商用矩阵 — 5 大共享中台，15,000+ 用户，月 GMV 20W+", p.join(""));
}

function buildMetric03(t) {
  const W = 396;
  const H = 226;
  const horizonY = 124;
  const numY = 136;
  const numSize = 104;
  const p = [];

  const w1 = measure("1", "sans", numSize, 800, -4.5);
  const d1 = textPathD("1", "sans", numSize, 4, numY, { wght: 800, tracking: -4.5 });
  const d0 = textPathD("0", "sans", numSize, 4 + w1, numY, { wght: 800, tracking: -4.5 });
  const fullNumD = d1 + d0;

  p.push(
    `<defs>` +
      `<mask id="m3-ko">` +
      `<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>` +
      `<path d="${fullNumD}" fill="#000000" stroke="#000000" stroke-width="11" stroke-linejoin="round"/>` +
      `</mask>` +
      `</defs>`
  );

  // LAYER 0 (Masked behind giant foreground 10):
  // Open horizon + splayed, tilted 9:16 architectural film frames breaking freely
  // upward & outward into open gallery sky (zero container clipping them!)
  p.push(`<g mask="url(#m3-ko)">`);
  p.push(`<line x1="0" y1="${horizonY}.5" x2="${W}" y2="${horizonY}.5" stroke="${t.rule}" stroke-width="1"/>`);

  // Frame 1 (recessed tilted left-back)
  p.push(
    `<g transform="translate(186 78) rotate(-11)">` +
      `<rect x="-24" y="-42" width="48" height="84" rx="5" fill="${t.barFillSoft}" stroke="${t.rule}" stroke-width="1.1"/>` +
      `</g>`
  );
  // Frame 2 (recessed tilted right-back)
  p.push(
    `<g transform="translate(316 82) rotate(12)">` +
      `<rect x="-24" y="-42" width="48" height="84" rx="5" fill="${t.barFillSoft}" stroke="${t.rule}" stroke-width="1.1"/>` +
      `</g>`
  );
  // Frame 3 (hero 9:16 frame soaring HIGH past the top datum at +3° tilt with terracotta edge & play mark!)
  p.push(
    `<g transform="translate(254 64) rotate(4)">` +
      `<rect x="-29" y="-50" width="58" height="100" rx="6" fill="${t.accentGlow}" stroke="${t.accent}" stroke-width="1.5"/>` +
      `<line x1="-18" y1="-34" x2="18" y2="-34" stroke="${t.accent}" stroke-width="1" opacity="0.45"/>` +
      `<line x1="-18" y1="34" x2="6" y2="34" stroke="${t.accent}" stroke-width="1" opacity="0.45"/>` +
      `<path d="M-5 -8 L10 0 L-5 8 Z" fill="${t.accent}"/>` +
      `</g>`
  );
  p.push(`</g>`);

  // LAYER 1 (Foreground — giant "10" straddling the horizon & overlapping the fanned frames!)
  p.push(`<path fill="${t.ink}" d="${d1}"/>`);
  p.push(`<path fill="${t.accent}" d="${d0}"/>`);

  // LAYER 2 (Open editorial typography beneath)
  p.push(text("支实拍案例", "cjk", 20, 6, 174, t.ink, { wght: 600, tracking: 0.4 }));
  const unitW = measure("支实拍案例", "cjk", 20, 600, 0.4);
  p.push(text("↗", "sans", 18, 6 + unitW + 8, 173, t.accent, { wght: 600 }));

  const foot = "5 套独立系统 · 1 套工程工具链 · 实拍展厅";
  assertFits(foot, "cjk", 15, W - 12, 400, 0.12);
  p.push(text(foot, "cjk", 15, 6, 206, t.muted, { wght: 400, tracking: 0.12 }));

  return wrapSvg(W, H, "10 支实拍案例 — 5 套独立系统与 1 套工程工具链", p.join(""));
}

// ---------------------------------------------------------------------------
// ACT III: Borderless Editorial Navigation Links (Zero Box Soup!)
// Only the single primary portal carries an anchor pill; secondary links float
// completely unboxed on transparent ground with quiet editorial rhythm.
// ---------------------------------------------------------------------------

const LINKS = [
  { id: "site", label: "notes.exonflow.com ↗", primary: true },
  { id: "llms", label: "/  AI 档案 /llms", primary: false },
  { id: "reeyo", label: "/  REEYO SaaS", primary: false },
  { id: "miutenn", label: "/  Miutenn Growth", primary: false },
  { id: "mail", label: "/  suplin00001@gmail.com", primary: false },
];

function buildLink(spec, t) {
  const H = 30;
  const isMonoOnly = /^[A-Za-z0-9.@/ ↗-]+$/.test(spec.label);
  const fontKey = isMonoOnly ? "mono" : "cjk";
  const fontSize = isMonoOnly ? 12 : 12.5;
  const tracking = isMonoOnly ? 0.45 : 0.25;
  const wght = spec.primary ? 600 : 500;

  if (spec.primary) {
    const textW = measure(spec.label, fontKey, fontSize, wght, tracking);
    const padX = 16;
    const dotSpace = 14;
    const W = Math.ceil(textW + padX * 2 + dotSpace);
    const p = [
      `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="15" fill="${t.primaryPillBg}"/>`,
      `<circle cx="${padX + 3}" cy="${H / 2}" r="2.8" fill="${t.accent}"/>`,
      text(spec.label, fontKey, fontSize, padX + dotSpace, 19.3, t.primaryPillInk, { wght, tracking }),
    ];
    return wrapSvg(W, H, spec.label, p.join(""));
  }

  // Borderless transparent typographic link — slash subtly muted, label crisp
  const slash = "/  ";
  const rest = spec.label.slice(slash.length);
  const slashW = measure(slash, "mono", 12, 400, 0.3);
  const restW = measure(rest, fontKey, fontSize, wght, tracking);
  const padL = 6;
  const padR = 8;
  const W = Math.ceil(padL + slashW + restW + padR);

  const p = [
    text(slash, "mono", 12, padL, 19.3, t.ruleStrong, { wght: 400, tracking: 0.3 }),
    text(rest, fontKey, fontSize, padL + slashW, 19.3, t.body, { wght, tracking }),
  ];
  return wrapSvg(W, H, rest, p.join(""));
}

// ---------------------------------------------------------------------------
// Generate All Assets & Clean Stale Legacy Files
// ---------------------------------------------------------------------------

fs.mkdirSync(OUT_DIR, { recursive: true });

// Remove legacy boxed plate/chip/gallery SVGs so assets/ stays spotless
for (const f of fs.readdirSync(OUT_DIR)) {
  if (/^(gallery|plate-|chip-).*\.svg$/.test(f)) {
    fs.unlinkSync(path.join(OUT_DIR, f));
  }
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
  emit(`metric-01-${name}.svg`, buildMetric01(theme));
  emit(`metric-02-${name}.svg`, buildMetric02(theme));
  emit(`metric-03-${name}.svg`, buildMetric03(theme));
  for (const link of LINKS) {
    emit(`link-${link.id}-${name}.svg`, buildLink(link, theme));
  }
}

console.log(`Generated ${manifest.length} borderless SVGs in ${OUT_DIR}:`);
for (const m of manifest) {
  console.log(`  [ok] ${m.filename.padEnd(26)} ${m.kb} KB`);
}
