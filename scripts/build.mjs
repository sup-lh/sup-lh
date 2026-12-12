/**
 * Build the Asymmetric Layered Editorial Poster System for https://github.com/sup-lh
 *
 * Anti-AI Art Direction (synthesized from Swiss posters, Copenhagen editorial
 * spreads, Recent.design, and Awwwards SOTM — zero equal 3-column lists,
 * zero rounded cards, zero corner micro-annotations):
 *
 *   1. `poster-{light,dark}.svg` (1200 x 676, 100% transparent ground):
 *      - ONE unified asymmetric editorial spread where Hero, 3D Architecture,
 *        and Proof Numerals inhabit a single shared visual field connected by
 *        a sweeping hairline compass arc.
 *      - Dramatic Scale & Voice Contrast (Big -> Medium -> Small, NEVER 3 equal columns):
 *          * Colossal `142` (204px Geist 800, lower-left) — pierced by ascending
 *            breakout bars shattering past an open datum and overlapped cleanly
 *            on its right flank by crisp alpha-masked editorial copy.
 *          * Elevated Sculptural `5` (146px Instrument Serif Italic, mid-right,
 *            staggered HIGHER to create a dynamic diagonal eye-path) — physically
 *            threaded through 3 cantilevered architectural platform slabs + one
 *            signature butter (#FFE382) intersection node.
 *          * Compact `10` (92px Geist 800, lower-right) — physically overlapped
 *            by 3 splayed, tilted 9:16 gallery film frames lifting freely into space.
 *      - True SVG `<mask>` alpha knockouts everywhere overlapping layers cross
 *        typography, working cleanly on GitHub Light (#FFFFFF), Dark (#0D1117),
 *        and Dark Dimmed (#22272E).
 *   2. `link-{site,reel,llms,reeyo,miutenn,mail}-{light,dark}.svg` (native h=30):
 *      - Single ink pill for primary exhibition + unboxed transparent typographic
 *        secondary links.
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
// Silent Sculpted Isometric Architectural Field (Upper-Right)
// ---------------------------------------------------------------------------

function poly(pts) {
  return pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${num(x)} ${num(y)}`).join("") + "Z";
}

function buildDeterministicField(originX, originY, t) {
  const ux = 31;
  const uy = 15;
  const vx = -31;
  const vy = 15;

  function iso(gx, gy, gz = 0) {
    return [originX + gx * ux + gy * vx, originY + gx * uy + gy * vy - gz];
  }

  const N = 7;
  const gap = 0.13;

  const PILLARS = new Map([
    ["5,2", { h: 142, accent: true, delay: "0s" }],
    ["4,4", { h: 100, accent: false, delay: "1.4s" }],
    ["2,5", { h: 74, accent: false, delay: "2.8s" }],
  ]);

  function floorHeight(x, y) {
    const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    const f = s - Math.floor(s);
    const edgeFade = Math.min(x, y, N - 1 - x, N - 1 - y) === 0 ? 0.55 : 1;
    return (7 + f * 14) * edgeFade;
  }

  function cellOpacity(x, y) {
    const dx = (x - 3.2) / 3.9;
    const dy = (y - 3.2) / 3.9;
    const d = Math.hypot(dx, dy);
    if (d >= 1.12) return 0.16;
    if (d >= 0.88) return 0.4;
    if (d >= 0.68) return 0.72;
    return 1.0;
  }

  const out = [];
  out.push(
    `<ellipse cx="${num(originX + 18)}" cy="${num(originY + 84)}" rx="236" ry="132" fill="url(#field-glow)"/>`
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
          `stroke="${t.accent}" stroke-width="1.2" stroke-opacity="0.56" stroke-dasharray="4 4"/>` +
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
      const beamTopY = crownCenter[1] - 60;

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
// Calibrated Light & Dark Design Tokens (95/5 Palette + Signature Butter Node)
// ---------------------------------------------------------------------------

const THEMES = {
  light: {
    mode: "light",
    ink: "#121110",
    recessed: "#A09A91",
    body: "#3F3C37",
    muted: "#6E6960",
    rule: "#DDD6CB",
    ruleSoft: "#EBE5DC",
    ruleStrong: "#C4BBB0",
    accent: "#D14E24",
    accentDeep: "#9C3716",
    accentSoft: "rgba(209, 78, 36, 0.14)",
    accentGlow: "rgba(209, 78, 36, 0.08)",
    butter: "#FFE382",
    butterRim: "#121110",
    discFill: "#D14E24",
    discOp: "0.14",
    sheetFill: "#F5F1EA",
    sheetStroke: "#DDD6CB",
    barBg: "#E6E0D6",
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
    rule: "#2B3340",
    ruleSoft: "#1E242E",
    ruleStrong: "#3D4758",
    accent: "#E3784B",
    accentDeep: "#A64E28",
    accentSoft: "rgba(227, 120, 75, 0.16)",
    accentGlow: "rgba(227, 120, 75, 0.10)",
    butter: "#FFE382",
    butterRim: "#0D1117",
    discFill: "#E3784B",
    discOp: "0.18",
    sheetFill: "#161B24",
    sheetStroke: "#2B3340",
    barBg: "#1F2633",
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
// UNIFIED ASYMMETRIC LAYERED EDITORIAL POSTER SPREAD (1200 x 676)
// Destroys the robotic 3-equal-column shelf:
//   * Top-Left: Signature + Monumental Headline
//   * Top-Right: Sculpted Isometric Pillars
//   * Sweeping Architectural Compass Arc linking all planes
//   * Lower-Left (COLOSSAL 204px): `142` pierced by ascending breakout bars &
//     overlapped cleanly by its bold editorial statement
//   * Mid-Right (ELEVATED 148px Italic Serif): `5` threaded horizontally by
//     cantilevered 3-tier slabs + signature butter node
//   * Lower-Right (COMPACT 94px): `10` overlapped by splayed tilted 9:16 frames
// ---------------------------------------------------------------------------

function buildPoster(t) {
  const W = 1200;
  const H = 696;
  const padL = 2;
  const p = [];

  // Pre-compute major foreground vector paths so our true SVG alpha-masks
  // cleanly break background arcs, slabs, bars, and frames behind typography!

  // 1) COLOSSAL ANCHOR: `142` (204px Geist 800, bottom-left — massive scale dominance!)
  const n1Size = 204;
  const n1X = -8;
  const n1Y = 610;
  const w14 = measure("14", "sans", n1Size, 800, -10.5);
  const w2 = measure("2", "sans", n1Size, 800, -10.5);
  const d14 = textPathD("14", "sans", n1Size, n1X, n1Y, { wght: 800, tracking: -10.5 });
  const d2 = textPathD("2", "sans", n1Size, n1X + w14, n1Y, { wght: 800, tracking: -10.5 });
  const d142 = d14 + d2;

  // 2) ELEVATED COUNTERWEIGHT: `5` (154px Instrument Serif Italic, staggered HIGHER in center-right!)
  const n2Size = 154;
  const n2X = 636;
  const n2Y = 486;
  const d5 = textPathD("5", "serif-i", n2Size, n2X, n2Y, { wght: 400 });
  const w5 = measure("5", "serif-i", n2Size, 400);

  // 3) COMPACT DIAGONAL ANCHOR: `10` (94px Geist 800, lower-right!)
  const n3Size = 94;
  const n3X = 746;
  const n3Y = 656;
  const w1_10 = measure("1", "sans", n3Size, 800, -4.5);
  const d1_10 = textPathD("1", "sans", n3Size, n3X, n3Y, { wght: 800, tracking: -4.5 });
  const d0_10 = textPathD("0", "sans", n3Size, n3X + w1_10, n3Y, { wght: 800, tracking: -4.5 });
  const d10 = d1_10 + d0_10;

  // Editorial label straddling the outer-right lower edge of colossal `142` (clean half-overlap breakout!)
  const lbl1X = 326;
  const lbl1Y = 574;
  const lbl1TitleD = textPathD("家企业 ↗", "cjk", 24, lbl1X, lbl1Y, { wght: 600, tracking: 0.4 });
  const lbl1Sub = "1→9 梯队全员认证 · 866W ARR · NDR 106.65%";
  assertFits(lbl1Sub, "cjk", 15.5, 360, 400, 0.15);

  p.push(
    `<defs>` +
      `<radialGradient id="field-glow" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="${t.fieldGlow}" stop-opacity="${t.fieldGlowOp}"/>` +
      `<stop offset="65%" stop-color="${t.fieldGlow}" stop-opacity="${num(Number(t.fieldGlowOp) * 0.25)}"/>` +
      `<stop offset="100%" stop-color="${t.fieldGlow}" stop-opacity="0"/>` +
      `</radialGradient>` +
      `<linearGradient id="pillar-top" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.pillarTopA}"/><stop offset="100%" stop-color="${t.pillarTopB}"/>` +
      `</linearGradient>` +
      `<linearGradient id="pillar-left" x1="0%" y1="0%" x2="0%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.pillarLeftA}"/><stop offset="100%" stop-color="${t.pillarLeftB}"/>` +
      `</linearGradient>` +
      `<linearGradient id="pillar-right" x1="0%" y1="0%" x2="0%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.pillarRightA}"/><stop offset="100%" stop-color="${t.pillarRightB}"/>` +
      `</linearGradient>` +
      `<linearGradient id="beam-accent" x1="0%" y1="100%" x2="0%" y2="0%">` +
      `<stop offset="0%" stop-color="${t.beamAccentColor}" stop-opacity="${t.beamAccentOp}"/>` +
      `<stop offset="100%" stop-color="${t.beamAccentColor}" stop-opacity="0"/>` +
      `</linearGradient>` +
      `<linearGradient id="beam-soft" x1="0%" y1="100%" x2="0%" y2="0%">` +
      `<stop offset="0%" stop-color="${t.beamSoftColor}" stop-opacity="${t.beamSoftOp}"/>` +
      `<stop offset="100%" stop-color="${t.beamSoftColor}" stop-opacity="0"/>` +
      `</linearGradient>` +
      `<linearGradient id="m1-peak" x1="0%" y1="100%" x2="0%" y2="0%">` +
      `<stop offset="0%" stop-color="${t.accent}" stop-opacity="0.22"/>` +
      `<stop offset="100%" stop-color="${t.accent}" stop-opacity="1"/>` +
      `</linearGradient>` +
      `<linearGradient id="m1-plume" x1="0%" y1="100%" x2="0%" y2="0%">` +
      `<stop offset="0%" stop-color="${t.accent}" stop-opacity="0.18"/>` +
      `<stop offset="100%" stop-color="${t.accent}" stop-opacity="0"/>` +
      `</linearGradient>` +
      `<linearGradient id="m2-spine" x1="0%" y1="0%" x2="100%" y2="0%">` +
      `<stop offset="0%" stop-color="${t.accent}" stop-opacity="0.08"/>` +
      `<stop offset="48%" stop-color="${t.accent}" stop-opacity="0.96"/>` +
      `<stop offset="100%" stop-color="${t.accent}" stop-opacity="0.35"/>` +
      `</linearGradient>` +
      `<linearGradient id="arc-fade" x1="0%" y1="100%" x2="100%" y2="0%">` +
      `<stop offset="0%" stop-color="${t.rule}" stop-opacity="0.12"/>` +
      `<stop offset="45%" stop-color="${t.ruleStrong}" stop-opacity="0.88"/>` +
      `<stop offset="100%" stop-color="${t.rule}" stop-opacity="0.08"/>` +
      `</linearGradient>` +
      // Master alpha knockout mask: cleanly cuts breathing air around colossal 142, italic 5, and compact 10
      `<mask id="type-ko">` +
      `<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>` +
      `<path d="${d142}" fill="#000000" stroke="#000000" stroke-width="14" stroke-linejoin="round"/>` +
      `<path d="${d5}" fill="#000000" stroke="#000000" stroke-width="12" stroke-linejoin="round"/>` +
      `<path d="${d10}" fill="#000000" stroke="#000000" stroke-width="10" stroke-linejoin="round"/>` +
      `</mask>` +
      // Secondary knockout around the overlapping editorial title crossing `142`'s bottom-right edge
      `<mask id="ko-142-over">` +
      `<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>` +
      `<path d="${lbl1TitleD}" fill="#000000" stroke="#000000" stroke-width="10" stroke-linejoin="round"/>` +
      `</mask>` +
      `</defs>`
  );

  // =========================================================================
  // LAYER 0: UNIFYING ARCHITECTURAL GEOMETRY (Masked cleanly behind foreground type!)
  // =========================================================================
  p.push(`<g mask="url(#type-ko)">`);

  // A. Sweeping Architectural Compass Arc connecting lower-left `142` -> mid-right `5` -> upper-right pillars!
  p.push(
    `<path d="M 68 676 C 248 498, 560 384, 962 342" fill="none" stroke="url(#arc-fade)" stroke-width="1.15"/>` +
      `<path d="M 164 684 C 350 540, 636 442, 1086 398" fill="none" stroke="${t.ruleSoft}" stroke-width="0.9" stroke-dasharray="3 6"/>`
  );

  // B. Broken Horizontal Reference Line behind `142` (only left half — intentionally stops mid-canvas!)
  p.push(`<line x1="0" y1="588.5" x2="548" y2="588.5" stroke="${t.rule}" stroke-width="1"/>`);

  // C. Layered Translucent Terracotta Disc behind the shoulder of `142` (Swiss Momentum Poster rhythm!)
  p.push(`<circle cx="318" cy="480" r="56" fill="${t.discFill}" opacity="${t.discOp}"/>`);

  // D. Ascending Breakout Bars rising BEHIND the right flank of `142` & SHATTERING ABOVE its top cap
  //    while staying cleanly below cnSub (y=340 -> bar summit y=384, 44px clean air!)
  const bars = [
    { x: 264, h: 34, mode: "base" },
    { x: 292, h: 54, mode: "base" },
    { x: 320, h: 80, mode: "base" },
    { x: 348, h: 112, mode: "mid" },
    { x: 378, h: 152, mode: "peak" }, // rises from y=536 to y=384 — soaring 80px PAST `142`'s top & 44px clear of cnSub!
  ];
  const barBaseY = 536;
  p.push(`<line x1="252" y1="444.5" x2="432" y2="444.5" stroke="${t.rule}" stroke-width="0.9" stroke-dasharray="3 4"/>`);
  for (const b of bars) {
    const by = barBaseY - b.h;
    if (b.mode === "peak") {
      p.push(`<rect x="${b.x - 7}" y="${by - 20}" width="30" height="${b.h + 20}" fill="url(#m1-plume)"/>`);
      p.push(`<rect x="${b.x}" y="${by}" width="16" height="${b.h}" rx="2.5" fill="url(#m1-peak)"/>`);
      p.push(`<rect x="${b.x}" y="${by - 7}" width="16" height="3" rx="1" fill="${t.accent}"/>`);
    } else if (b.mode === "mid") {
      p.push(`<rect x="${b.x}" y="${by}" width="14" height="${b.h}" rx="2" fill="${t.accent}" opacity="0.42"/>`);
    } else {
      p.push(`<rect x="${b.x}" y="${by}" width="14" height="${b.h}" rx="2" fill="${t.barBg}"/>`);
    }
  }

  // E. Cantilevered 3-Tier Architectural Platform Slabs threading horizontally THROUGH elevated `5`!
  p.push(`<rect x="598" y="394" width="96" height="9" rx="2" fill="${t.barBg}"/>`);
  p.push(`<rect x="706" y="394" width="112" height="9" rx="2" fill="${t.barBg}"/>`);
  p.push(`<rect x="830" y="394" width="136" height="9" rx="2" fill="${t.barBg}"/>`);
  // Continuous terracotta Unified SDK spine slicing straight through behind italic `5`
  p.push(`<rect x="554" y="424" width="470" height="7.5" rx="2" fill="url(#m2-spine)"/>`);
  // Signature Butter (#FFE382) intersection node
  p.push(`<circle cx="618" cy="427.8" r="5.5" fill="${t.butter}" stroke="${t.butterRim}" stroke-width="1.35"/>`);
  p.push(`<circle cx="1024" cy="427.8" r="3.6" fill="${t.accent}"/>`);
  // Lower 5 shared mid-platform bars with clean breathing air above `站商用矩阵`
  for (let i = 0; i < 5; i++) {
    p.push(`<rect x="${608 + i * 76}" y="448" width="62" height="6.5" rx="1.5" fill="${t.barBg}" opacity="0.88"/>`);
  }

  // F. Splayed, Tilted 9:16 Gallery Film Frames physically overlapping behind the terracotta `0` of `10`!
  p.push(
    `<g transform="translate(856 594) rotate(-15)">` +
      `<rect x="-26" y="-44" width="52" height="88" rx="6" fill="${t.sheetFill}" stroke="${t.sheetStroke}" stroke-width="1.15"/>` +
      `</g>` +
      `<g transform="translate(944 602) rotate(12)">` +
      `<rect x="-26" y="-44" width="52" height="88" rx="6" fill="${t.sheetFill}" stroke="${t.sheetStroke}" stroke-width="1.15"/>` +
      `</g>` +
      `<g transform="translate(902 580) rotate(-3)">` +
      `<rect x="-30" y="-52" width="60" height="104" rx="7" fill="${t.accentGlow}" stroke="${t.accent}" stroke-width="1.55"/>` +
      `<line x1="-18" y1="-35" x2="18" y2="-35" stroke="${t.accent}" stroke-width="1" opacity="0.42"/>` +
      `<line x1="-18" y1="35" x2="8" y2="35" stroke="${t.accent}" stroke-width="1" opacity="0.42"/>` +
      `<path d="M-5 -8 L10 0 L-5 8 Z" fill="${t.accent}"/>` +
      `</g>`
  );

  p.push(`</g>`); // end masked background geometry

  // =========================================================================
  // LAYER 1: UPPER HERO STAGE (Signature + Dual-Voice Headline + 3D Isometric Field)
  // =========================================================================
  p.push(renderSignature(padL, 6, 0.78, t));
  p.push(buildDeterministicField(962, 134, t));

  const sansSize = 78;
  const serifSize = 93;
  p.push(text("Models guess.", "sans", sansSize, padL - 4, 146, t.recessed, { wght: 800, tracking: -3.2 }));

  const line2Y = 238;
  const wSystems = measure("Systems ", "sans", sansSize, 800, -3.2);
  const wGuarantee = measure("guarantee", "serif-i", serifSize, 400, -1.5);
  const guarX = padL - 4 + wSystems;

  p.push(text("Systems ", "sans", sansSize, padL - 4, line2Y, t.ink, { wght: 800, tracking: -3.2 }));
  p.push(text("guarantee", "serif-i", serifSize, guarX, line2Y, t.ink, { wght: 400, tracking: -1.5 }));
  p.push(text(".", "serif", serifSize, guarX + wGuarantee + 1, line2Y, t.accent, { wght: 400 }));

  // Razor skip-ink terracotta underline clearing italic 'g' descender
  p.push(
    `<line x1="${num(guarX + 43)}" y1="${num(line2Y + 11.5)}" x2="${num(guarX + wGuarantee - 2)}" y2="${num(line2Y + 11.5)}" ` +
      `stroke="${t.accent}" stroke-width="2.2" stroke-linecap="square"/>`
  );

  const cnLead = "让概率模型，跑在确定性工程边界里。";
  assertFits(cnLead, "cjk", 22.5, 640, 500, 0.35);
  p.push(text(cnLead, "cjk", 22.5, padL, 306, t.ink, { wght: 500, tracking: 0.35 }));

  const cnSub = "企业级 AI 架构师 · 广深 FDE 团队负责人 · 从生产系统到组织标准";
  assertFits(cnSub, "cjk", 16.5, 650, 400, 0.25);
  p.push(text(cnSub, "cjk", 16.5, padL, 340, t.muted, { wght: 400, tracking: 0.25 }));

  // =========================================================================
  // LAYER 2: FOREGROUND ASYMMETRIC MONUMENTAL NUMERALS (BIG × MEDIUM × SMALL!)
  // =========================================================================

  // 1) COLOSSAL `142` (204px) — masked locally where "家企业 ↗" overlaps its lower-right tail!
  p.push(`<g mask="url(#ko-142-over)">`);
  p.push(`<path fill="${t.ink}" d="${d14}"/>`);
  p.push(`<path fill="${t.accent}" d="${d2}"/>`);
  p.push(`</g>`);

  // Editorial label physically straddling the outer-right lower edge of `142`
  p.push(text("家企业", "cjk", 24, lbl1X, lbl1Y, t.ink, { wght: 600, tracking: 0.4 }));
  const wUnit1 = measure("家企业", "cjk", 24, 600, 0.4);
  p.push(text("↗", "sans", 21, lbl1X + wUnit1 + 8, lbl1Y - 1, t.accent, { wght: 600 }));
  p.push(text(lbl1Sub, "cjk", 15.5, 4, 656, t.muted, { wght: 400, tracking: 0.15 }));

  // 2) ELEVATED SCULPTURAL `5` (154px Instrument Serif Italic in terracotta — staggered HIGHER!)
  p.push(`<path fill="${t.accent}" d="${d5}"/>`);
  const n2TextX = n2X + w5 + 22;
  p.push(text("站商用矩阵", "cjk", 21, n2TextX, 488, t.ink, { wght: 600, tracking: 0.4 }));
  const wUnit2 = measure("站商用矩阵", "cjk", 21, 600, 0.4);
  p.push(text("↗", "sans", 18, n2TextX + wUnit2 + 8, 487, t.accent, { wght: 600 }));
  const lbl2Sub = "5 大共享中台 · 15,000+ 用户 · 月 GMV 20W+";
  assertFits(lbl2Sub, "cjk", 15, W - n2TextX - 4, 400, 0.15);
  p.push(text(lbl2Sub, "cjk", 15, n2TextX, 518, t.muted, { wght: 400, tracking: 0.15 }));

  // 3) COMPACT DIAGONAL ANCHOR `10` (94px Geist 800, lower-right — overlapped by splayed frames!)
  p.push(`<path fill="${t.ink}" d="${d1_10}"/>`);
  p.push(`<path fill="${t.accent}" d="${d0_10}"/>`);
  const n3TextX = 994;
  p.push(text("支实拍案例", "cjk", 20, n3TextX, 622, t.ink, { wght: 600, tracking: 0.4 }));
  const wUnit3 = measure("支实拍案例", "cjk", 20, 600, 0.4);
  p.push(text("↗", "sans", 17.5, n3TextX + wUnit3 + 6, 621, t.accent, { wght: 600 }));
  p.push(text("5 套独立系统", "cjk", 15, n3TextX, 650, t.muted, { wght: 400, tracking: 0.15 }));
  p.push(text("1 套工程工具链", "cjk", 15, n3TextX, 674, t.muted, { wght: 400, tracking: 0.15 }));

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
    "Lowkii — Models guess. Systems guarantee. 142 家企业交付，5 站商用矩阵，10 支实拍案例。",
    p.join(""),
    css
  );
}

// ---------------------------------------------------------------------------
// Borderless Editorial Navigation Links (Zero Box Soup!)
// ---------------------------------------------------------------------------

const LINKS = [
  { id: "lowkii", label: "lowkii.exonflow.com ↗", primary: true },
  { id: "reel", label: "/  实拍展厅", primary: false },
  { id: "llms", label: "/  AI 档案 /llms", primary: false },
  { id: "reeyo", label: "/  REEYO", primary: false },
  { id: "miutenn", label: "/  Miutenn", primary: false },
  { id: "mail", label: "/  suplin00001@gmail.com", primary: false },
];

function buildLink(spec, t) {
  const H = 30;
  const isMonoOnly = /^[A-Za-z0-9.@/ ↗-]+$/.test(spec.label);
  const fontKey = isMonoOnly ? "mono" : "cjk";
  const fontSize = isMonoOnly ? 12 : 12.5;
  const tracking = isMonoOnly ? 0.4 : 0.25;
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

  const slash = "/  ";
  const rest = spec.label.slice(slash.length);
  const slashW = measure(slash, "mono", 12, 400, 0.3);
  const restW = measure(rest, fontKey, fontSize, wght, tracking);
  const padL = 5;
  const padR = 6;
  const W = Math.ceil(padL + slashW + restW + padR);

  const p = [
    text(slash, "mono", 12, padL, 19.3, t.ruleStrong, { wght: 400, tracking: 0.3 }),
    text(rest, fontKey, fontSize, padL + slashW, 19.3, t.body, { wght, tracking }),
  ];
  return wrapSvg(W, H, rest, p.join(""));
}

// ---------------------------------------------------------------------------
// Generate All Assets & Clean Stale Files
// ---------------------------------------------------------------------------

fs.mkdirSync(OUT_DIR, { recursive: true });

for (const f of fs.readdirSync(OUT_DIR)) {
  if (/^(gallery|hero|plate-|chip-|metric-|link-|nav-).*\.svg$/.test(f)) {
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
  emit(`poster-${name}.svg`, buildPoster(theme));
  for (const link of LINKS) {
    emit(`nav-${link.id}-${name}.svg`, buildLink(link, theme));
  }
}

console.log(`Generated ${manifest.length} editorial poster & link SVGs in ${OUT_DIR}:`);
for (const m of manifest) {
  console.log(`  [ok] ${m.filename.padEnd(26)} ${m.kb} KB`);
}
