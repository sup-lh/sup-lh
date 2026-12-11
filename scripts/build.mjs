/**
 * Build the GitHub Profile Visual System for https://github.com/sup-lh
 *
 * Design architecture synthesized from editorial typography, spatial mechanism
 * storytelling, and GitHub-native medium sovereignty:
 *   1. `hero-{light,dark}.svg` (1200 x 488, transparent ground):
 *      - Top architectural telemetry rail (handwritten Lowkii signature, live
 *        Shenzhen coordinate pulse, direct exhibition pointer).
 *      - High-tension dual-voice typography: heavy tight-tracked Geist 800
 *        ("Models guess." recessed -> "Systems" peak ink) colliding with
 *        Instrument Serif Italic ("guarantee.") underlined in burnt terracotta.
 *      - Concrete engineering mechanism (replacing generic geometric ornaments):
 *        a true 3D-projected isometric matrix of low probabilistic noise tiles
 *        crossed by a live terracotta/copper Deterministic Boundary scanline,
 *        from which 3 illuminated architectural pillars rise with vertical light
 *        plumes (big.Rat / READ-ONLY / UNIFIED SDK).
 *      - Bottom hairline datum ruler anchoring the four engineering arenas.
 *   2. `plate-01/02/03-{light,dark}.svg` (392 x 244, individually clickable):
 *      - Specimen-grade proof plates with subtle matte elevation, hairline rim,
 *        oversized ghosted hairline index numerals (01 / 02 / 03), high-impact
 *        tabular metrics with surgical chromatic highlight, and bespoke
 *        data-encoded micro-diagrams.
 *   3. `chip-{site,llms,reeyo,miutenn,mail}-{light,dark}.svg` (native h=30):
 *      - Quiet monochrome hairline navigation tokens replacing harsh default
 *        GitHub blue link rows so the entire above-the-fold composition holds
 *        one unbroken gallery palette.
 *
 * Fonts (SIL OFL, outlined to vector paths via fontkit — zero fallback drift):
 *   Geist.ttf (100-900), GeistMono.ttf (100-900),
 *   InstrumentSerif-Regular.ttf, InstrumentSerif-Italic.ttf,
 *   NotoSansSC.ttf (100-900)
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

const PROPORTIONAL_PUNCT = new Set(["·", "–", "↔", "→", "↗", "—", "°", "′"]);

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
// Lowkii's Exact Handwritten Fountain-Pen Signature (from LowkiiSignature.tsx)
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
// Isometric Architectural Field Helpers (Ventra-inspired Rising Pillars)
// True orthographic isometric projection with painter's sort back-to-front
// ---------------------------------------------------------------------------

function poly(pts) {
  return pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${num(x)} ${num(y)}`).join("") + "Z";
}

function buildDeterministicField(originX, originY, t) {
  // Orthographic isometric basis (slightly steeper architectural viewing angle)
  const ux = 32;
  const uy = 15.5;
  const vx = -32;
  const vy = 15.5;

  function iso(gx, gy, gz = 0) {
    return [originX + gx * ux + gy * vx, originY + gx * uy + gy * vy - gz];
  }

  const N = 7; // 7x7 isometric matrix
  const gap = 0.13; // crisp architectural channel between blocks

  // Special rising architectural pillars: widely spaced horizontally (dx = -96, 0, +96)
  // so every crown callout floats in 100% open sky with zero shaft overlap
  const PILLARS = new Map([
    [
      "5,2",
      {
        h: 138,
        label: "big.Rat",
        sub: "FINANCE GUARD",
        accent: true,
        delay: "0s",
      },
    ],
    [
      "4,4",
      {
        h: 100,
        label: "READ-ONLY",
        sub: "ERP REDLINE",
        accent: false,
        delay: "1.4s",
      },
    ],
    [
      "2,5",
      {
        h: 78,
        label: "UNIFIED SDK",
        sub: "5 MID-PLATFORMS",
        accent: false,
        delay: "2.8s",
      },
    ],
  ]);

  // Deterministic pseudo-random low heights for the ambient probabilistic field
  function floorHeight(x, y) {
    const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    const f = s - Math.floor(s);
    // Slightly more uneven on the probabilistic (back-left) side, calmer toward front-right
    const edgeFade = Math.min(x, y, N - 1 - x, N - 1 - y) === 0 ? 0.55 : 1;
    return (7 + f * 15) * edgeFade;
  }

  // Distance-based opacity fade so perimeter tiles melt organically into GitHub ground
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

  // 0. Subtle atmospheric radial glow behind the 3 rising pillars
  out.push(
    `<ellipse cx="${num(originX + 24)}" cy="${num(originY + 88)}" rx="240" ry="138" fill="url(#field-glow)"/>`
  );

  // 1. Painter's order: draw grid cells back-to-front by (x + y)
  const cells = [];
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      // Trim the 4 extreme corners to form an organic architectural diamond silhouette
      if ((x === 0 && y === 0) || (x === 0 && y === N - 1) || (x === N - 1 && y === 0) || (x === N - 1 && y === N - 1)) {
        continue;
      }
      cells.push({ x, y, depth: x + y });
    }
  }
  cells.sort((a, b) => a.depth - b.depth || a.x - b.x);

  // Draw the glowing Deterministic Boundary line across the isometric floor between row x=3 and x=4?
  // Better: draw floor cells first if behind boundary, then boundary rail, then rising pillars on top cleanly!
  // Since cells are sorted by x+y, let's render each cell, and draw the boundary hairline right after depth <= 5
  let boundaryDrawn = false;

  for (const { x, y, depth } of cells) {
    if (!boundaryDrawn && depth > 5) {
      // Razor-sharp diagonal Deterministic Boundary plane slicing across the matrix (x + y = 5.45)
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

    const key = `${x},${y}`;
    const pillar = PILLARS.get(key);
    const h = pillar ? pillar.h : floorHeight(x, y);
    const op = pillar ? 1 : cellOpacity(x, y);

    const x0 = x + gap;
    const x1 = x + 1 - gap;
    const y0 = y + gap;
    const y1 = y + 1 - gap;

    // 8 vertices of the isometric block
    const bN = iso(x0, y0, 0);
    const bE = iso(x1, y0, 0);
    const bS = iso(x1, y1, 0);
    const bW = iso(x0, y1, 0);

    const tN = iso(x0, y0, h);
    const tE = iso(x1, y0, h);
    const tS = iso(x1, y1, h);
    const tW = iso(x0, y1, h);

    if (!pillar) {
      // Low matte floor tile (probabilistic field)
      const isProb = depth <= 5;
      const topFill = isProb ? t.tileTopProb : t.tileTopDet;
      const leftFill = isProb ? t.tileLeftProb : t.tileLeftDet;
      const rightFill = isProb ? t.tileRightProb : t.tileRightDet;
      out.push(
        `<g opacity="${num(op)}">` +
          `<path d="${poly([tW, tS, bS, bW])}" fill="${leftFill}"/>` +
          `<path d="${poly([tS, tE, bE, bS])}" fill="${rightFill}"/>` +
          `<path d="${poly([tN, tE, tS, tW])}" fill="${topFill}" stroke="${t.tileEdge}" stroke-width="0.65"/>` +
          `</g>`
      );
    } else {
      // Sculpted rising architectural pillar with crown light beam & hairline collar
      const crownCenter = iso(x + 0.5, y + 0.5, h);
      const beamTopY = crownCenter[1] - 58;

      // Soft vertical architectural uplight beam rising from the pillar crown (Ventra signature!)
      const beamPath = poly([
        [tW[0], tW[1]],
        [tS[0], tS[1]],
        [tE[0], tE[1]],
        [tE[0] + 6, beamTopY],
        [tW[0] - 6, beamTopY],
      ]);

      // Inlaid terracotta/copper precision band near crown
      const bandTop = h - 14;
      const bandBot = h - 18.5;
      const btW = iso(x0, y1, bandTop);
      const btS = iso(x1, y1, bandTop);
      const btE = iso(x1, y0, bandTop);
      const bbW = iso(x0, y1, bandBot);
      const bbS = iso(x1, y1, bandBot);
      const bbE = iso(x1, y0, bandBot);

      out.push(`<g>`);
      // Vertical beam behind top highlight
      out.push(
        `<path d="${beamPath}" fill="url(#${pillar.accent ? "beam-accent" : "beam-soft"})" class="beam-breath" style="animation-delay:${pillar.delay}"/>`
      );
      // Left lit flank & right shadow flank
      out.push(`<path d="${poly([tW, tS, bS, bW])}" fill="url(#pillar-left)"/>`);
      out.push(`<path d="${poly([tS, tE, bE, bS])}" fill="url(#pillar-right)"/>`);

      // Inlaid copper/terracotta collar on primary pillar (or hairline groove on companion pillars)
      if (pillar.accent) {
        out.push(`<path d="${poly([btW, btS, bbS, bbW])}" fill="${t.accent}"/>`);
        out.push(`<path d="${poly([btS, btE, bbE, bbS])}" fill="${t.accentDeep}"/>`);
      } else {
        out.push(
          `<path d="M${num(btW[0])} ${num(btW[1])}L${num(btS[0])} ${num(btS[1])}L${num(btE[0])} ${num(btE[1])}" ` +
            `fill="none" stroke="${t.accent}" stroke-width="1.2" stroke-opacity="0.72"/>`
        );
      }

      // Luminous top face
      out.push(
        `<path d="${poly([tN, tE, tS, tW])}" fill="url(#pillar-top)" stroke="${t.pillarRim}" stroke-width="0.95"/>`
      );
      // Crisp vertical front specular arris
      out.push(
        `<line x1="${num(tS[0])}" y1="${num(tS[1])}" x2="${num(bS[0])}" y2="${num(bS[1])}" ` +
          `stroke="${t.pillarArris}" stroke-width="0.9"/>`
      );
      // Subtle outer silhouette crispness
      out.push(
        `<path d="${poly([bW, bS, bE, tE, tN, tW])}" fill="none" stroke="${t.pillarOutline}" stroke-width="0.75" stroke-linejoin="round"/>`
      );

      // Floating architectural crown callout (minimal hairline pin + crisp micro-mono stamp)
      const pinTopY = crownCenter[1] - 28;
      out.push(
        `<line x1="${num(crownCenter[0])}" y1="${num(crownCenter[1] - 3)}" x2="${num(crownCenter[0])}" y2="${num(pinTopY + 6)}" ` +
          `stroke="${pillar.accent ? t.accent : t.muted}" stroke-width="0.85" stroke-opacity="0.75"/>` +
          `<circle cx="${num(crownCenter[0])}" cy="${num(crownCenter[1] - 1)}" r="2.2" fill="${pillar.accent ? t.accent : t.ink}"/>` +
          text(pillar.label, "mono", 11, crownCenter[0], pinTopY - 2, pillar.accent ? t.accent : t.ink, {
            wght: 600,
            tracking: 0.9,
            anchor: "middle",
          })
      );
      out.push(`</g>`);
    }
  }

  // Quiet architectural legend tag optically flush-right above the bottom datum rail
  out.push(
    text("PROBABILISTIC FIELD  →  DETERMINISTIC WALLS", "mono", 9.5, 1198, 419, t.faint, {
      wght: 500,
      tracking: 1.4,
      anchor: "end",
    })
  );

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
    faint: "#969086",
    rule: "#E5DFD6",
    ruleStrong: "#D6CEC2",
    accent: "#D14E24",
    accentDeep: "#9C3716",
    accentSoft: "rgba(209, 78, 36, 0.14)",
    // Plate surface (archival alabaster paper on #FFFFFF GitHub)
    plateBgA: "#FAF8F5",
    plateBgB: "#F5F1EB",
    plateBorder: "#E5DFD6",
    plateGhost: "#E3DCD1",
    chipBg: "#FAF8F5",
    chipBorder: "#E0D9CE",
    chipPrimaryBg: "#151413",
    chipPrimaryInk: "#FAF8F5",
    // Isometric field (sunlit limestone / architectural travertine)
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
    faint: "#6D6860",
    rule: "#232933",
    ruleStrong: "#303845",
    accent: "#E3784B",
    accentDeep: "#A64E28",
    accentSoft: "rgba(227, 120, 75, 0.16)",
    // Plate surface (ShieldFont-calibrated matte obsidian on #0D1117 GitHub)
    plateBgA: "#141922",
    plateBgB: "#10141C",
    plateBorder: "#242B36",
    plateGhost: "#232A36",
    chipBg: "#141922",
    chipBorder: "#272F3B",
    chipPrimaryBg: "#F4F0E8",
    chipPrimaryInk: "#111318",
    // Isometric field (Ventra-calibrated sculpted basalt & warm crown light)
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
// ACT I: Monumental Editorial Frontispiece (1200 x 484, transparent ground)
// ---------------------------------------------------------------------------

function buildHero(t) {
  const W = 1200;
  const H = 484;
  const padL = 2;
  const padR = 1198;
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
      `<linearGradient id="grid-fade" x1="0%" y1="0%" x2="100%" y2="0%">` +
      `<stop offset="0%" stop-color="${t.rule}" stop-opacity="0"/>` +
      `<stop offset="22%" stop-color="${t.rule}" stop-opacity="0.55"/>` +
      `<stop offset="78%" stop-color="${t.rule}" stop-opacity="0.55"/>` +
      `<stop offset="100%" stop-color="${t.rule}" stop-opacity="0"/>` +
      `</linearGradient>` +
      `</defs>`
  );

  // 1. TOP ARCHITECTURAL TELEMETRY RAIL (KVART + Ventra editorial discipline)
  p.push(renderSignature(padL, 4, 0.72, t));
  p.push(text("(AI ARCHITECT · FDE LEAD)", "mono", 11.5, 134, 29, t.muted, { wght: 500, tracking: 1.5 }));

  const coord = "SHENZHEN · 22°32′N 114°03′E";
  const coordW = measure(coord, "mono", 11.5, 500, 1.5);
  p.push(`<circle cx="${num(600 - coordW / 2 - 14)}" cy="25" r="2.8" fill="${t.accent}" class="pulse"/>`);
  p.push(text(coord, "mono", 11.5, 600, 29, t.muted, { wght: 500, tracking: 1.5, anchor: "middle" }));

  p.push(
    text("NOTES.EXONFLOW.COM ↗", "mono", 11.5, padR, 29, t.ink, {
      wght: 600,
      tracking: 1.6,
      anchor: "end",
    })
  );

  // Razor hairline separator beneath telemetry rail
  p.push(
    `<line x1="${padL}" y1="50.5" x2="${padR}" y2="50.5" stroke="${t.rule}" stroke-width="1" shape-rendering="crispEdges"/>`
  );

  // 2. SUBTLE SWISS HORIZONTAL HAIRLINE GUIDE (clean open canvas — zero artificial vertical wall)
  p.push(
    `<line x1="${padL}" y1="224.5" x2="640" y2="224.5" stroke="url(#grid-fade)" stroke-width="0.75" opacity="0.38"/>`
  );

  // 3. RIGHT CONCRETE ENGINEERING MECHANISM (True Isometric Field + 3 Well-Separated Rising Pillars)
  p.push(buildDeterministicField(954, 174, t));

  // 4. LEFT MONUMENTAL TWO-VOICE DISPLAY TYPOGRAPHY (Geist 800 + Instrument Serif Italic)
  // Beat 1: Recessed statement of the default state ("Models guess.")
  const sansSize = 78;
  const serifSize = 93;
  p.push(text("Models guess.", "sans", sansSize, padL - 4, 184, t.recessed, { wght: 800, tracking: -3.1 }));

  // Beat 2: Peak ink structural noun + surgical italic serif verb + terracotta underline (Ventra signature)
  const line2Y = 276;
  const wSystems = measure("Systems ", "sans", sansSize, 800, -3.1);
  const wGuarantee = measure("guarantee", "serif-i", serifSize, 400, -1.5);
  const guarX = padL - 4 + wSystems;

  // Verify zero collision with right isometric field (x <= 708)
  const totalLine2 = wSystems + wGuarantee + measure(".", "serif", serifSize, 400, 0);
  if (totalLine2 > 708) {
    throw new Error(`Hero Line 2 too wide: ${totalLine2.toFixed(1)}px`);
  }

  p.push(text("Systems ", "sans", sansSize, padL - 4, line2Y, t.ink, { wght: 800, tracking: -3.1 }));
  p.push(text("guarantee", "serif-i", serifSize, guarX, line2Y, t.ink, { wght: 400, tracking: -1.5 }));
  p.push(text(".", "serif", serifSize, guarX + wGuarantee + 1, line2Y, t.accent, { wght: 400 }));

  // Razor terracotta skip-ink underline beneath "uarantee" (clears italic 'g' descender cleanly!)
  p.push(
    `<line x1="${num(guarX + 43)}" y1="${num(line2Y + 11.5)}" x2="${num(guarX + wGuarantee - 2)}" y2="${num(line2Y + 11.5)}" ` +
      `stroke="${t.accent}" stroke-width="2.2" stroke-linecap="square"/>`
  );

  // 5. CALM CHINESE EDITORIAL SUB-STATEMENT (zero buzzwords, sharp engineering identity)
  const cnLead = "让概率模型，跑在确定性工程边界里。";
  assertFits(cnLead, "cjk", 22, 660, 500, 0.35);
  p.push(text(cnLead, "cjk", 22, padL, 352, t.ink, { wght: 500, tracking: 0.35 }));

  const cnSub = "企业级 AI 架构师 · 广深 FDE 团队负责人 · 从生产系统到组织标准";
  assertFits(cnSub, "cjk", 16.5, 680, 400, 0.25);
  p.push(text(cnSub, "cjk", 16.5, padL, 386, t.muted, { wght: 400, tracking: 0.25 }));

  // 6. BOTTOM HAIRLINE DATUM RULER (KVART timeline discipline)
  const ruleY = 436;
  p.push(
    `<line x1="${padL}" y1="${num(ruleY + 0.5)}" x2="${padR}" y2="${num(ruleY + 0.5)}" ` +
      `stroke="${t.rule}" stroke-width="1" shape-rendering="crispEdges"/>`
  );
  // Active terracotta datum highlight segment on left 24%
  p.push(
    `<line x1="${padL}" y1="${num(ruleY + 0.5)}" x2="288" y2="${num(ruleY + 0.5)}" ` +
      `stroke="${t.accent}" stroke-width="1.5" shape-rendering="crispEdges"/>`
  );

  const ticks = [
    { x: padL, label: "01  ENTERPRISE FDE", active: true },
    { x: 312, label: "02  MULTI-TENANT SAAS", active: false },
    { x: 632, label: "03  DETERMINISTIC AI", active: false },
    { x: 936, label: "04  NATIVE TOOLCHAIN", active: false },
  ];
  for (const tk of ticks) {
    p.push(
      `<line x1="${num(tk.x + 0.5)}" y1="${num(ruleY - 4)}" x2="${num(tk.x + 0.5)}" y2="${num(ruleY + 5)}" ` +
        `stroke="${tk.active ? t.accent : t.ruleStrong}" stroke-width="1" shape-rendering="crispEdges"/>`
    );
    p.push(
      text(tk.label, "mono", 11, tk.x, ruleY + 28, tk.active ? t.ink : t.muted, {
        wght: tk.active ? 600 : 500,
        tracking: 1.4,
      })
    );
  }

  const css = [
    `.pulse{animation:pulseCalm 3.2s ease-in-out infinite}`,
    `@keyframes pulseCalm{0%,100%{opacity:1}50%{opacity:.28}}`,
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
// ACT II: Three Individually Clickable Specimen Proof Plates (392 x 244 each)
// Inspired by ShieldFont metric cards + KVART giant hairline ghost numerals
// ---------------------------------------------------------------------------

function buildPlate01(t) {
  const W = 392;
  const H = 244;
  const p = [];

  p.push(
    `<defs>` +
      `<linearGradient id="p1-bg" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.plateBgA}"/>` +
      `<stop offset="100%" stop-color="${t.plateBgB}"/>` +
      `</linearGradient>` +
      `</defs>`
  );

  // Subtle architectural matte plate with crisp hairline rim
  p.push(
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="url(#p1-bg)" stroke="${t.plateBorder}" stroke-width="1"/>`
  );

  // Giant hairline ghost index numeral (KVART discipline — tucked cleanly clear of Chinese unit)
  p.push(
    text("01", "sans", 96, W - 18, 102, "none", {
      wght: 800,
      tracking: -4.5,
      anchor: "end",
      stroke: t.plateGhost,
      strokeWidth: 1.0,
    })
  );

  // Top micro-mono header + arrow
  p.push(text("01  ·  FDE ENGINE", "mono", 12, 26, 36, t.muted, { wght: 500, tracking: 1.6 }));
  p.push(text("↗", "sans", 16, W - 24, 37, t.accent, { wght: 600, anchor: "end" }));

  // Monumental tabular numeral (ShieldFont surgical highlight on last digit!)
  const numY = 122;
  const w14 = measure("14", "sans", 72, 800, -3.2);
  const w2 = measure("2", "sans", 72, 800, -3.2);
  p.push(text("14", "sans", 72, 24, numY, t.ink, { wght: 800, tracking: -3.2 }));
  p.push(text("2", "sans", 72, 24 + w14, numY, t.accent, { wght: 800, tracking: -3.2 }));
  p.push(text("家企业", "cjk", 19, 24 + w14 + w2 + 12, numY - 6, t.body, { wght: 500, tracking: 0.4 }));

  // Bespoke data-encoded micro-diagram: 1->9 FDE & +240% daily burn progression bars
  const barY = 166;
  const bars = [8, 11, 14, 17, 21, 26, 31, 36, 42];
  bars.forEach((bh, i) => {
    const bx = 26 + i * 16;
    const isPeak = i >= 7;
    p.push(
      `<rect x="${bx}" y="${barY - bh}" width="10" height="${bh}" rx="2" ` +
        `fill="${isPeak ? t.accent : t.barBg}" opacity="${isPeak ? (i === 8 ? "1" : "0.62") : "0.9"}"/>`
    );
  });
  p.push(text("+240%", "mono", 15, 190, barY - 14, t.accent, { wght: 700, tracking: 0.4 }));
  p.push(text("日耗 8.8W → 30W", "cjk", 12.8, 190, barY + 2, t.muted, { wght: 400, tracking: 0.2 }));

  // Hairline divider + verified fact footer
  p.push(`<line x1="26" y1="186.5" x2="${W - 26}" y2="186.5" stroke="${t.rule}" stroke-width="1"/>`);
  const foot = "1→9 人 100% 认证 · 866W ARR · NDR 106.65%";
  assertFits(foot, "cjk", 14.2, W - 52, 400, 0.15);
  p.push(text(foot, "cjk", 14.2, 26, 216, t.body, { wght: 400, tracking: 0.15 }));

  return wrapSvg(W, H, "01 · FDE Engine — 142 家企业服务，1→9 梯队 100% 认证，866W ARR，NDR 106.65%", p.join(""));
}

function buildPlate02(t) {
  const W = 392;
  const H = 244;
  const p = [];

  p.push(
    `<defs>` +
      `<linearGradient id="p2-bg" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.plateBgA}"/>` +
      `<stop offset="100%" stop-color="${t.plateBgB}"/>` +
      `</linearGradient>` +
      `</defs>`
  );

  p.push(
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="url(#p2-bg)" stroke="${t.plateBorder}" stroke-width="1"/>`
  );

  p.push(
    text("02", "sans", 96, W - 18, 102, "none", {
      wght: 800,
      tracking: -4.5,
      anchor: "end",
      stroke: t.plateGhost,
      strokeWidth: 1.0,
    })
  );

  p.push(text("02  ·  AI SAAS MATRIX", "mono", 12, 26, 36, t.muted, { wght: 500, tracking: 1.6 }));
  p.push(text("↗", "sans", 16, W - 24, 37, t.accent, { wght: 600, anchor: "end" }));

  // Honest, balanced 2-digit architectural numeral ("05" with surgical highlight on "5")
  const numY = 122;
  const w0 = measure("0", "sans", 72, 800, -3.2);
  const w5 = measure("5", "sans", 72, 800, -3.2);
  p.push(text("0", "sans", 72, 24, numY, t.ink, { wght: 800, tracking: -3.2 }));
  p.push(text("5", "sans", 72, 24 + w0, numY, t.accent, { wght: 800, tracking: -3.2 }));
  p.push(text("站商用矩阵", "cjk", 19, 24 + w0 + w5 + 12, numY - 6, t.body, { wght: 500, tracking: 0.4 }));

  // Bespoke 3-tier elevation schematic: L3 (3 apps) / L2 (Mall) / L1 (5 mid-platforms) linked by Unified SDK
  for (let i = 0; i < 3; i++) {
    p.push(
      `<rect x="${26 + i * 48}" y="138" width="42" height="9" rx="2" fill="${t.barBg}" stroke="${t.ruleStrong}" stroke-width="0.7"/>`
    );
  }
  p.push(`<rect x="26" y="151" width="138" height="7" rx="2" fill="${t.accent}" opacity="0.88"/>`);
  for (let i = 0; i < 5; i++) {
    p.push(`<rect x="${26 + i * 28.5}" y="162" width="24" height="6" rx="1.5" fill="${t.barBg}"/>`);
  }

  p.push(text("4mo → 1mo", "mono", 14.5, 190, 152, t.accent, { wght: 700, tracking: 0.2 }));
  p.push(text("5 大共享中台 SDK", "cjk", 12.8, 190, 168, t.muted, { wght: 400, tracking: 0.2 }));

  p.push(`<line x1="26" y1="186.5" x2="${W - 26}" y2="186.5" stroke="${t.rule}" stroke-width="1"/>`);
  const foot = "知墨架构部 · 15,000+ 用户 · 月 GMV 20W+";
  assertFits(foot, "cjk", 14.2, W - 52, 400, 0.15);
  p.push(text(foot, "cjk", 14.2, 26, 216, t.body, { wght: 400, tracking: 0.15 }));

  return wrapSvg(W, H, "02 · Commercial AI SaaS Matrix — 5 站商用矩阵，5 大共享中台，15,000+ 用户，月 GMV 20W+", p.join(""));
}

function buildPlate03(t) {
  const W = 392;
  const H = 244;
  const p = [];

  p.push(
    `<defs>` +
      `<linearGradient id="p3-bg" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.plateBgA}"/>` +
      `<stop offset="100%" stop-color="${t.plateBgB}"/>` +
      `</linearGradient>` +
      `</defs>`
  );

  p.push(
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="url(#p3-bg)" stroke="${t.plateBorder}" stroke-width="1"/>`
  );

  p.push(
    text("03", "sans", 96, W - 18, 102, "none", {
      wght: 800,
      tracking: -4.5,
      anchor: "end",
      stroke: t.plateGhost,
      strokeWidth: 1.0,
    })
  );

  p.push(text("03  ·  SYSTEMS & REEL", "mono", 12, 26, 36, t.muted, { wght: 500, tracking: 1.6 }));
  p.push(text("↗", "sans", 16, W - 24, 37, t.accent, { wght: 600, anchor: "end" }));

  const numY = 122;
  const w1 = measure("1", "sans", 72, 800, -3.2);
  const w0 = measure("0", "sans", 72, 800, -3.2);
  p.push(text("1", "sans", 72, 24, numY, t.ink, { wght: 800, tracking: -3.2 }));
  p.push(text("0", "sans", 72, 24 + w1, numY, t.accent, { wght: 800, tracking: -3.2 }));
  p.push(text("支实拍案例", "cjk", 19, 24 + w1 + w0 + 12, numY - 6, t.body, { wght: 500, tracking: 0.4 }));

  // Bespoke 9:16 storyboard filmstrip (5 vertical keynote frames, center frame active with play triangle)
  for (let i = 0; i < 5; i++) {
    const fx = 26 + i * 28;
    const active = i === 2;
    p.push(
      `<rect x="${fx}" y="${active ? 132 : 136}" width="21" height="${active ? 36 : 30}" rx="3" ` +
        `fill="${active ? t.accentSoft : t.barBg}" stroke="${active ? t.accent : t.ruleStrong}" stroke-width="${active ? 1.2 : 0.7}"/>`
    );
    if (active) {
      p.push(`<path d="M${fx + 8.5} 145.5L${fx + 14.5} 150L${fx + 8.5} 154.5Z" fill="${t.accent}"/>`);
    }
  }

  p.push(text("9:16 LIVE", "mono", 14.5, 190, 152, t.ink, { wght: 700, tracking: 0.6 }));
  p.push(text("生产架构实拍展厅", "cjk", 12.8, 190, 168, t.muted, { wght: 400, tracking: 0.2 }));

  p.push(`<line x1="26" y1="186.5" x2="${W - 26}" y2="186.5" stroke="${t.rule}" stroke-width="1"/>`);
  const foot = "5 套独立系统 · 1 套工程工具链 · 持续更新";
  assertFits(foot, "cjk", 14.2, W - 52, 400, 0.15);
  p.push(text(foot, "cjk", 14.2, 26, 216, t.body, { wght: 400, tracking: 0.15 }));

  return wrapSvg(W, H, "03 · Systems & Reel — 10 支实拍案例，5 套独立系统与 1 套工程工具链", p.join(""));
}

// ---------------------------------------------------------------------------
// ACT III: Quiet Architectural Hairline Portal Chips (native h=30, zero blue link clash)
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

// Remove legacy gallery SVGs if present so assets/ stays spotless
for (const oldFile of ["gallery-light.svg", "gallery-dark.svg"]) {
  const oldPath = path.join(OUT_DIR, oldFile);
  if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
}

const manifest = [];

function emit(filename, svg) {
  // Fast strict XML sanity checks (no raw unescaped '&', no <script>, balanced svg tags)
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
