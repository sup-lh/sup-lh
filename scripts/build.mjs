/**
 * Generate the borderless GitHub Profile Gallery Frontispiece SVGs
 * (`gallery-light.svg` & `gallery-dark.svg`) for github.com/sup-lh.
 *
 * Visual twin of https://notes.exonflow.com (Monolith Alabaster × Obsidian Editorial):
 *   - Transparent ground — zero outer border, zero 9-cell grid cages, zero rounded card walls;
 *     melts seamlessly onto GitHub Light (#FFFFFF), Dark (#0D1117), and Dark Dimmed (#22272E).
 *   - Real fountain-pen handwritten signature (exact Bezier strokes from LowkiiSignature.tsx),
 *     always crisp and visible at frame 0 (never hidden behind opacity:0) with signature
 *     butter (#FFE382) + ember (#FF6B1A) dots.
 *   - Sculptural Instrument Serif (Roman + Italic) display typography paired with calm
 *     Staff-Architect positioning, optically flush-left with GitHub Markdown below.
 *   - True 3D-projected architectural Monolith Prism sculpture with beveled crown, separated
 *     cantilevered companion plinth, golden-ratio inlaid copper/champagne datum band,
 *     mathematically occluded dual orbital rings, plumb axis, and two-layer studio contact shadow.
 *   - Borderless 3-column open proof strip separated only by a single 1px editorial rule.
 *
 * Fonts (SIL OFL):
 *   InstrumentSerif-Regular.ttf, InstrumentSerif-Italic.ttf,
 *   Geist.ttf, GeistMono.ttf, NotoSansSC.ttf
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
  const clamped = key === "cjk" ? Math.min(Math.max(wght, 400), 700) : wght;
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

const PROPORTIONAL_PUNCT = new Set(["·", "–", "↔", "→", "—"]);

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
    } else if (key === "mono" && ch === "·" && sans.hasGlyphForCodePoint(cp)) {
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
          out.push(prevCmd === "M" || prevCmd === "L" ? (coords.startsWith("-") ? coords : ` ${coords}`) : `L${coords}`);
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

function text(str, key, size, x, y, fill, { wght = 400, tracking = 0, anchor = "start", attrs = "" } = {}) {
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
  return `<path fill="${fill}"${attrs ? " " + attrs : ""} d="${parts.join("")}"/>`;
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
// Rendered permanently visible (zero opacity:0 trap in <img>-sandboxed SVGs!)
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
  // Shift internal viewBox origin by -14 on x so the 'L' left stroke sits optically flush at x
  const strokes = SIGNATURE_STROKES.map((d) => `<path d="${d}"/>`).join("");
  return (
    `<g transform="translate(${num(x - 14 * scale)} ${num(y)}) scale(${num(scale)})" fill="none">` +
    `<g stroke="${t.ink}" stroke-width="2.55" stroke-linecap="round" stroke-linejoin="round">${strokes}</g>` +
    `<circle cx="146.5" cy="17.5" r="2.9" fill="#FFE382" stroke="${t.ink}" stroke-width="1.35"/>` +
    `<circle cx="162" cy="17.5" r="2.75" fill="#FF6B1A"/>` +
    `</g>`
  );
}

// ---------------------------------------------------------------------------
// True 3D Projection Helpers for the Suspended Architectural Monolith Prism
// ---------------------------------------------------------------------------

function rotX([x, y, z], a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x, y * c - z * s, y * s + z * c];
}
function rotY([x, y, z], a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c + z * s, y, -x * s + z * c];
}
function rotZ([x, y, z], a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c - y * s, x * s + y * c, z];
}

function makeProjector(cx, cy, camDist = 960) {
  return ([x, y, z]) => {
    const k = camDist / (camDist - z);
    return [cx + x * k, cy - y * k, z];
  };
}

function polyPath(pts) {
  return pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${num(x)} ${num(y)}`).join("") + "Z";
}

function openPath(pts) {
  return pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${num(x)} ${num(y)}`).join("");
}

/**
 * Ray-casting 2D point-in-polygon check so orbital arcs behind the monolith's
 * true projected 2D silhouette never peek through an edge, and front arcs wrap cleanly!
 */
function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function buildMonolithSculpture(cx, cy, t) {
  const proj = makeProjector(cx, cy, 980);
  const DEG = Math.PI / 180;

  // Calm architectural three-quarter elevation
  const transformMonolith = (pt) => {
    let p = rotY(pt, -32 * DEG);
    p = rotX(p, 15 * DEG);
    p = rotZ(p, -5 * DEG);
    return p;
  };

  function buildSlab(hw, hh, hd, bevel = 5, offset = [0, 0, 0]) {
    const [ox, oy, oz] = offset;
    const p3 = (x, y, z) => proj(transformMonolith([x + ox, y + oy, z + oz]));

    const bFL = p3(-hw, -hh, hd);
    const bFR = p3(hw, -hh, hd);
    const bBR = p3(hw, -hh, -hd);
    const bBL = p3(-hw, -hh, -hd);

    const tFL = p3(-hw, hh - bevel, hd);
    const tFR = p3(hw, hh - bevel, hd);
    const tBR = p3(hw, hh - bevel, -hd);
    const tBL = p3(-hw, hh - bevel, -hd);

    const cFL = p3(-(hw - bevel), hh, hd - bevel);
    const cFR = p3(hw - bevel, hh, hd - bevel);
    const cBR = p3(hw - bevel, hh, -(hd - bevel));
    const cBL = p3(-(hw - bevel), hh, -(hd - bevel));

    const silhouette = [bFL, bFR, bBR, tBR, cBR, cBL, tBL, tFL];
    return { bFL, bFR, bBR, bBL, tFL, tFR, tBR, tBL, cFL, cFR, cBR, cBL, p3, silhouette };
  }

  // Primary tall architectural monolith (W=96, H=214, D=58)
  const main = buildSlab(48, 107, 29, 4.5, [4, 10, 0]);
  // Cleanly separated floating base plinth wafer beneath the monolith (with genuine daylight gap!)
  const baseWafer = buildSlab(48, 9, 29, 2.2, [4, -118, 0]);

  // Sample a 3D orbital ring with exact front/back splitting against monolith occlusion
  function sampleOrbitRing(radius, tiltXDeg, tiltYDeg, tiltZDeg, steps = 200) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      let p = [Math.cos(a) * radius, 0, Math.sin(a) * radius];
      p = rotX(p, tiltXDeg * DEG);
      p = rotY(p, tiltYDeg * DEG);
      p = rotZ(p, tiltZDeg * DEG);
      pts.push(proj([p[0] + 4, p[1] + 12, p[2]]));
    }

    // Classify each sample point: hidden behind monolith if z < 26 AND inside monolith silhouette
    // Otherwise visible (front segments have z >= 0, back visible segments have z < 0 outside silhouette)
    const backSegs = [];
    const frontSegs = [];
    let cur = [];
    let curKind = null;

    const classify = (pt) => {
      if (pt[2] < 24 && (pointInPoly(pt[0], pt[1], main.silhouette) || pointInPoly(pt[0], pt[1], baseWafer.silhouette))) {
        return "hidden";
      }
      return pt[2] >= 0 ? "front" : "back";
    };

    for (let i = 0; i < pts.length; i++) {
      const k = classify(pts[i]);
      if (k !== curKind) {
        if (cur.length > 1) {
          if (curKind === "front") frontSegs.push(cur);
          else if (curKind === "back") backSegs.push(cur);
        }
        cur = k === "hidden" ? [] : [pts[i]];
        curKind = k;
      } else if (k !== "hidden") {
        cur.push(pts[i]);
      }
    }
    if (cur.length > 1) {
      if (curKind === "front") frontSegs.push(cur);
      else if (curKind === "back") backSegs.push(cur);
    }

    const pointAtDeg = (deg) => {
      const a = deg * DEG;
      let p = [Math.cos(a) * radius, 0, Math.sin(a) * radius];
      p = rotX(p, tiltXDeg * DEG);
      p = rotY(p, tiltYDeg * DEG);
      p = rotZ(p, tiltZDeg * DEG);
      return proj([p[0] + 4, p[1] + 12, p[2]]);
    };

    return { backSegs, frontSegs, pointAtDeg };
  }

  // Primary meridian orbit (graceful architectural ellipse)
  const orbit1 = sampleOrbitRing(162, 23, 14, -21);
  // Secondary counter-inclined delicate hair-ring
  const orbit2 = sampleOrbitRing(130, -17, -12, 23);

  // Golden-ratio inlaid copper/champagne datum band wrapping front + right flank seamlessly
  const bandY1 = 27;
  const bandY2 = 22.8;
  const bandFront = [
    main.p3(-48, bandY1, 29),
    main.p3(48, bandY1, 29),
    main.p3(48, bandY2, 29),
    main.p3(-48, bandY2, 29),
  ];
  const bandRight = [
    main.p3(48, bandY1, 29),
    main.p3(48, bandY1, -29),
    main.p3(48, bandY2, -29),
    main.p3(48, bandY2, 29),
  ];

  // Architectural hairline fluting grooves on front stone face (subtle precision craftsmanship)
  const g1A = main.p3(-20, 96, 29.1);
  const g1B = main.p3(-20, 31, 29.1);
  const g2A = main.p3(20, 18, 29.1);
  const g2B = main.p3(20, -98, 29.1);

  // Precision orbital nodes
  const bead1 = orbit1.pointAtDeg(34);
  const bead2 = orbit1.pointAtDeg(156);
  const bead3 = orbit2.pointAtDeg(58);

  const out = [];

  // 1. Soft feathered atmospheric gallery halo behind sculpture
  out.push(`<ellipse cx="${num(cx + 4)}" cy="${num(cy - 2)}" rx="216" ry="172" fill="url(#sculpture-halo)"/>`);

  // 2. Vertical architectural plumb axis (fades cleanly at both ends)
  out.push(
    `<line x1="${num(cx + 4)}" y1="${num(cy - 178)}" x2="${num(cx + 4)}" y2="${num(cy + 178)}" ` +
      `stroke="url(#plumb-grad)" stroke-width="0.8"/>`
  );

  // 3. Classic DDB Dual-Layer Studio Contact Shadow
  const shadowY = cy + 162;
  out.push(
    `<g class="shadow-breath">` +
      `<ellipse cx="${num(cx + 2)}" cy="${num(shadowY)}" rx="108" ry="15" fill="url(#shadow-wide)"/>` +
      `<ellipse cx="${num(cx + 2)}" cy="${num(shadowY)}" rx="48" ry="6.5" fill="url(#shadow-core)"/>` +
      `</g>`
  );

  // 4. BACK ARCS of orbital rings (outside monolith silhouette — zero bleed-through!)
  out.push(`<g fill="none" stroke-linecap="round">`);
  for (const seg of orbit2.backSegs) {
    out.push(`<path d="${openPath(seg)}" stroke="${t.orbitSoft}" stroke-width="0.8" stroke-dasharray="2.5 5"/>`);
  }
  for (const seg of orbit1.backSegs) {
    out.push(`<path d="${openPath(seg)}" stroke="${t.orbitBack}" stroke-width="0.9"/>`);
  }
  out.push(`</g>`);

  // 5. SUSPENDED MONOLITH ASSEMBLY (whisper-quiet levitation)
  out.push(`<g class="monolith-float">`);

  // 5a. Floating Base Plinth Wafer (separated by crisp architectural air gap beneath primary slab!)
  out.push(`<g>`);
  out.push(`<path d="${polyPath([baseWafer.bFL, baseWafer.bFR, baseWafer.tFR, baseWafer.tFL])}" fill="url(#sub-front)"/>`);
  out.push(`<path d="${polyPath([baseWafer.bFR, baseWafer.bBR, baseWafer.tBR, baseWafer.tFR])}" fill="url(#sub-side)"/>`);
  out.push(`<path d="${polyPath([baseWafer.tFL, baseWafer.tFR, baseWafer.cFR, baseWafer.cFL])}" fill="${t.monolithBevelFront}"/>`);
  out.push(`<path d="${polyPath([baseWafer.tFR, baseWafer.tBR, baseWafer.cBR, baseWafer.cFR])}" fill="${t.monolithBevelSide}"/>`);
  out.push(`<path d="${polyPath([baseWafer.cFL, baseWafer.cFR, baseWafer.cBR, baseWafer.cBL])}" fill="url(#mono-top)"/>`);
  out.push(
    `<line x1="${num(baseWafer.tFR[0])}" y1="${num(baseWafer.tFR[1])}" x2="${num(baseWafer.bFR[0])}" y2="${num(baseWafer.bFR[1])}" ` +
      `stroke="${t.monolithHighlight}" stroke-width="0.8"/>`
  );
  out.push(
    `<path d="${polyPath(baseWafer.silhouette)}" fill="none" stroke="${t.monolithEdge}" stroke-width="0.75" stroke-linejoin="round"/>`
  );
  out.push(`</g>`);

  // 5b. Primary Tall Monolith Slab
  out.push(`<g>`);
  out.push(`<path d="${polyPath([main.bFL, main.bFR, main.tFR, main.tFL])}" fill="url(#mono-front)"/>`);
  out.push(`<path d="${polyPath([main.bFR, main.bBR, main.tBR, main.tFR])}" fill="url(#mono-side)"/>`);
  out.push(`<path d="${polyPath([main.tFL, main.tFR, main.cFR, main.cFL])}" fill="${t.monolithBevelFront}"/>`);
  out.push(`<path d="${polyPath([main.tFR, main.tBR, main.cBR, main.cFR])}" fill="${t.monolithBevelSide}"/>`);
  out.push(`<path d="${polyPath([main.cFL, main.cFR, main.cBR, main.cBL])}" fill="url(#mono-top)"/>`);

  // Precision hairline vertical fluting
  out.push(
    `<line x1="${num(g1A[0])}" y1="${num(g1A[1])}" x2="${num(g1B[0])}" y2="${num(g1B[1])}" stroke="${t.monolithHairline}" stroke-width="0.85"/>` +
      `<line x1="${num(g2A[0])}" y1="${num(g2A[1])}" x2="${num(g2B[0])}" y2="${num(g2B[1])}" stroke="${t.monolithHairline}" stroke-width="0.85"/>`
  );

  // Golden-ratio copper / champagne horizontal datum inlay
  out.push(`<path d="${polyPath(bandFront)}" fill="${t.accent}"/>`);
  out.push(`<path d="${polyPath(bandRight)}" fill="${t.accentDeep}"/>`);

  // Specular architectural arris (vertical corner ridge + sunlit crown edge)
  out.push(
    `<line x1="${num(main.tFR[0])}" y1="${num(main.tFR[1])}" x2="${num(main.bFR[0])}" y2="${num(main.bFR[1])}" ` +
      `stroke="${t.monolithHighlight}" stroke-width="1.05"/>` +
      `<path d="${openPath([main.tFL, main.tFR, main.tBR])}" fill="none" stroke="${t.monolithHighlight}" stroke-width="0.85" opacity="0.88"/>` +
      `<path d="${openPath([main.cFL, main.cFR, main.cBR])}" fill="none" stroke="${t.monolithCrownRim}" stroke-width="0.85" opacity="0.72"/>`
  );

  // Crisp silhouette outline
  out.push(
    `<path d="${polyPath(main.silhouette)}" fill="none" stroke="${t.monolithEdge}" stroke-width="0.8" stroke-linejoin="round"/>`
  );
  out.push(`</g>`);

  out.push(`</g>`); // end .monolith-float

  // 6. FRONT ARCS of orbital rings (passing cleanly in front of the monolith)
  out.push(`<g fill="none" stroke-linecap="round">`);
  for (const seg of orbit2.frontSegs) {
    out.push(`<path d="${openPath(seg)}" stroke="${t.orbitSoftFront}" stroke-width="0.8"/>`);
  }
  for (const seg of orbit1.frontSegs) {
    out.push(`<path d="${openPath(seg)}" stroke="${t.orbitFront}" stroke-width="1.1"/>`);
  }
  out.push(`</g>`);

  // 7. Precision Orbital Nodes
  out.push(
    `<circle cx="${num(bead1[0])}" cy="${num(bead1[1])}" r="8" fill="${t.accent}" opacity="0.18" class="pulse"/>` +
      `<circle cx="${num(bead1[0])}" cy="${num(bead1[1])}" r="3.4" fill="${t.accent}"/>` +
      `<circle cx="${num(bead2[0])}" cy="${num(bead2[1])}" r="2.3" fill="${t.ink}" opacity="0.58"/>` +
      `<circle cx="${num(bead3[0])}" cy="${num(bead3[1])}" r="2.0" fill="${t.muted}" opacity="0.65"/>`
  );

  return out.join("");
}

// ---------------------------------------------------------------------------
// Calibrated Light (Sunlit Travertine Gallery) & Dark (Brushed Obsidian Gallery)
// ---------------------------------------------------------------------------

const THEMES = {
  light: {
    mode: "light",
    ink: "#141413",
    body: "#423F3A",
    muted: "#6B665D",
    faint: "#8E887E",
    rule: "#E3DCD1",
    accent: "#C8552E",
    accentDeep: "#983C1C",
    haloColor: "#DBC2A2",
    haloOpacity: "0.26",
    plumbColor: "#141413",
    shadowCore: "rgba(20, 18, 15, 0.22)",
    shadowWide: "rgba(20, 18, 15, 0.09)",
    // Sunlit limestone / travertine monolith — unmistakable sculpted volume on white
    monoFrontA: "#F4EFE7",
    monoFrontB: "#E2D9CB",
    monoSideA: "#CCC0AE",
    monoSideB: "#B3A590",
    monoTopA: "#FCFBF8",
    monoTopB: "#EDE6DA",
    subFrontA: "#ECE6DC",
    subFrontB: "#DBD1C1",
    subSideA: "#C5B8A5",
    subSideB: "#AC9E88",
    monolithBevelFront: "#F7F3EC",
    monolithBevelSide: "#D8CEBE",
    monolithHighlight: "rgba(255, 255, 255, 0.94)",
    monolithCrownRim: "rgba(200, 85, 46, 0.24)",
    monolithHairline: "rgba(20, 20, 19, 0.16)",
    monolithEdge: "rgba(20, 20, 19, 0.28)",
    orbitBack: "rgba(20, 20, 19, 0.16)",
    orbitFront: "rgba(20, 20, 19, 0.46)",
    orbitSoft: "rgba(200, 85, 46, 0.22)",
    orbitSoftFront: "rgba(200, 85, 46, 0.40)",
  },
  dark: {
    mode: "dark",
    ink: "#F4EFE6",
    body: "#C6BFB3",
    muted: "#968F84",
    faint: "#787268",
    rule: "#2A2F37",
    accent: "#DFB27C",
    accentDeep: "#A67C4C",
    haloColor: "#DFB27C",
    haloOpacity: "0.16",
    plumbColor: "#F4EFE6",
    shadowCore: "rgba(0, 0, 0, 0.62)",
    shadowWide: "rgba(0, 0, 0, 0.26)",
    // Brushed obsidian & architectural bronze — crisp separation on both #0D1117 and #22272E
    monoFrontA: "#39342F",
    monoFrontB: "#221F1D",
    monoSideA: "#1C1A18",
    monoSideB: "#111010",
    monoTopA: "#4E4740",
    monoTopB: "#342F2B",
    subFrontA: "#2E2A26",
    subFrontB: "#1E1C1A",
    subSideA: "#171514",
    subSideB: "#0F0E0E",
    monolithBevelFront: "#49423B",
    monolithBevelSide: "#2C2824",
    monolithHighlight: "rgba(244, 239, 230, 0.34)",
    monolithCrownRim: "rgba(223, 178, 124, 0.45)",
    monolithHairline: "rgba(244, 239, 230, 0.13)",
    monolithEdge: "rgba(244, 239, 230, 0.26)",
    orbitBack: "rgba(244, 239, 230, 0.15)",
    orbitFront: "rgba(244, 239, 230, 0.42)",
    orbitSoft: "rgba(223, 178, 124, 0.22)",
    orbitSoftFront: "rgba(223, 178, 124, 0.42)",
  },
};

// ---------------------------------------------------------------------------
// Verified Proof Anchors (Aligned 1:1 with notes.exonflow.com & /llms)
// ---------------------------------------------------------------------------

const PROOFS = [
  {
    idx: "01  ·  TEAM & SCALE",
    num: "142",
    unit: "家企业",
    detail: "1→9 人梯队 · 866 万 ARR · NDR 106.65%",
  },
  {
    idx: "02  ·  COMMERCIAL SAAS",
    num: "5",
    unit: "站商用矩阵",
    detail: "知墨架构部 · 15,000+ 用户 · 月 GMV 20W+",
  },
  {
    idx: "03  ·  SYSTEMS & REEL",
    num: "10",
    unit: "支实拍案例",
    detail: "5 套独立系统 · 1 套工程工具链 · 持续更新",
  },
];

// ---------------------------------------------------------------------------
// Build Unified Borderless Gallery Frontispiece (1200 x 636)
// ---------------------------------------------------------------------------

function buildGallery(t) {
  const W = 1200;
  const H = 636;
  const padL = 2; // Optically flush with GitHub Markdown left column!
  const padR = 1198;
  const p = [];

  p.push(
    `<defs>` +
      `<radialGradient id="sculpture-halo" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="${t.haloColor}" stop-opacity="${t.haloOpacity}"/>` +
      `<stop offset="62%" stop-color="${t.haloColor}" stop-opacity="${num(Number(t.haloOpacity) * 0.24)}"/>` +
      `<stop offset="100%" stop-color="${t.haloColor}" stop-opacity="0"/>` +
      `</radialGradient>` +
      `<linearGradient id="plumb-grad" x1="0%" y1="0%" x2="0%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.plumbColor}" stop-opacity="0"/>` +
      `<stop offset="20%" stop-color="${t.plumbColor}" stop-opacity="0.16"/>` +
      `<stop offset="80%" stop-color="${t.plumbColor}" stop-opacity="0.16"/>` +
      `<stop offset="100%" stop-color="${t.plumbColor}" stop-opacity="0"/>` +
      `</linearGradient>` +
      `<radialGradient id="shadow-wide" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="${t.shadowWide}"/>` +
      `<stop offset="100%" stop-color="${t.shadowWide}" stop-opacity="0"/>` +
      `</radialGradient>` +
      `<radialGradient id="shadow-core" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="${t.shadowCore}"/>` +
      `<stop offset="100%" stop-color="${t.shadowCore}" stop-opacity="0"/>` +
      `</radialGradient>` +
      `<linearGradient id="mono-front" x1="15%" y1="0%" x2="85%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.monoFrontA}"/>` +
      `<stop offset="100%" stop-color="${t.monoFrontB}"/>` +
      `</linearGradient>` +
      `<linearGradient id="mono-side" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.monoSideA}"/>` +
      `<stop offset="100%" stop-color="${t.monoSideB}"/>` +
      `</linearGradient>` +
      `<linearGradient id="mono-top" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.monoTopA}"/>` +
      `<stop offset="100%" stop-color="${t.monoTopB}"/>` +
      `</linearGradient>` +
      `<linearGradient id="sub-front" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.subFrontA}"/>` +
      `<stop offset="100%" stop-color="${t.subFrontB}"/>` +
      `</linearGradient>` +
      `<linearGradient id="sub-side" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${t.subSideA}"/>` +
      `<stop offset="100%" stop-color="${t.subSideB}"/>` +
      `</linearGradient>` +
      `</defs>`
  );

  // =========================================================================
  // 1. TOP EDITORIAL COLOPHON (Handwritten Lowkii Signature + Quiet Edition Stamp)
  // =========================================================================
  p.push(renderSignature(padL, 6, 0.76, t));

  const colophon = "SHENZHEN  ·  MONOGRAPH 2026";
  const colW = measure(colophon, "mono", 12, 500, 2.0);
  p.push(`<circle cx="${num(padR - colW - 16)}" cy="27" r="3" fill="${t.accent}" class="pulse"/>`);
  p.push(text(colophon, "mono", 12, padR, 31, t.muted, { wght: 500, tracking: 2.0, anchor: "end" }));

  // =========================================================================
  // 2. RIGHT SCULPTURAL CENTERPIECE (Suspended Architectural Monolith Prism)
  // =========================================================================
  p.push(buildMonolithSculpture(988, 240, t));

  // =========================================================================
  // 3. LEFT MONUMENTAL EDITORIAL TYPOGRAPHY (Zero boxes, generous whitespace)
  // =========================================================================
  const kickerY = 128;
  p.push(
    `<line x1="${padL}" y1="${num(kickerY - 6)}" x2="${padL + 20}" y2="${num(kickerY - 6)}" ` +
      `stroke="${t.accent}" stroke-width="1.6" stroke-linecap="square"/>`
  );
  p.push(text("AI 应用架构师 · FDE 团队负责人", "cjk", 17, padL + 30, kickerY, t.accent, { wght: 500, tracking: 0.9 }));

  // Monumental Instrument Serif Roman + Italic Lockup
  const dispSize = 118;
  p.push(text("Systems Built", "serif", dispSize, padL - 4, 242, t.ink, { wght: 400, tracking: -2.4 }));

  const line2Y = 346;
  const wTo = measure("to ", "serif", dispSize, 400, -1.8);
  const wEndure = measure("Endure", "serif-i", dispSize, 400, -1.8);
  p.push(text("to ", "serif", dispSize, padL - 2, line2Y, t.ink, { wght: 400, tracking: -1.8 }));
  p.push(text("Endure", "serif-i", dispSize, padL - 2 + wTo, line2Y, t.ink, { wght: 400, tracking: -1.8 }));
  p.push(text(".", "serif", dispSize, padL - 2 + wTo + wEndure + 2, line2Y, t.accent, { wght: 400 }));

  // Calm One-Line Positioning (crisp, balanced scale at 832px GitHub display width)
  const subtitle = "专注企业级 AI 系统落地与商业化架构，既能写进生产，也能沉淀为团队标准。";
  assertFits(subtitle, "cjk", 18.5, 748, 400, 0.25);
  p.push(text(subtitle, "cjk", 18.5, padL, 406, t.body, { wght: 400, tracking: 0.25 }));

  // =========================================================================
  // 4. LOWER BORDERLESS PROOF STRIP (Single 1px hairline — zero boxes!)
  // =========================================================================
  const ruleY = 456;
  p.push(
    `<line x1="${padL}" y1="${num(ruleY + 0.5)}" x2="${padR}" y2="${num(ruleY + 0.5)}" ` +
      `stroke="${t.rule}" stroke-width="1" shape-rendering="crispEdges"/>`
  );

  const colXs = [padL, 412, 822];
  const colMaxW = 376;

  PROOFS.forEach((item, i) => {
    const cx = colXs[i];
    p.push(text(item.idx, "mono", 12, cx, ruleY + 38, t.muted, { wght: 500, tracking: 1.7 }));

    const numW = measure(item.num, "serif", 72, 400, -1.6);
    const numY = ruleY + 114;
    p.push(text(item.num, "serif", 72, cx - 2, numY, t.ink, { wght: 400, tracking: -1.6 }));
    p.push(text(item.unit, "cjk", 16.5, cx + numW + 9, numY - 5, t.accent, { wght: 500, tracking: 0.4 }));

    assertFits(item.detail, "cjk", 15, colMaxW, 400, 0.15);
    p.push(text(item.detail, "cjk", 15, cx, ruleY + 150, t.body, { wght: 400, tracking: 0.15 }));
  });

  // =========================================================================
  // 5. RESTRAINED MUSEUM MOTION (CSS Keyframes — Zero JS, Reduced-Motion Safe)
  // =========================================================================
  const css = [
    `.monolith-float{animation:floatCalm 7.6s ease-in-out infinite}`,
    `@keyframes floatCalm{0%,100%{transform:translateY(0)}50%{transform:translateY(-5.5px)}}`,
    `.shadow-breath{animation:shadowCalm 7.6s ease-in-out infinite}`,
    `@keyframes shadowCalm{0%,100%{opacity:1}50%{opacity:.68}}`,
    `.pulse{animation:pulseCalm 3.2s ease-in-out infinite}`,
    `@keyframes pulseCalm{0%,100%{opacity:1}50%{opacity:.34}}`,
    `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`,
  ].join("");

  return wrapSvg(
    W,
    H,
    "Lowkii — AI 应用架构师 · FDE 团队负责人。142 家企业服务与 1→9 人 FDE 梯队，5 站 AI SaaS 商业矩阵，10 支 FDE 实拍案例。",
    p.join(""),
    css
  );
}

// ---------------------------------------------------------------------------
// Generate Light & Dark Borderless Gallery SVGs
// ---------------------------------------------------------------------------

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [name, theme] of Object.entries(THEMES)) {
  const svg = buildGallery(theme);
  const outPath = path.join(OUT_DIR, `gallery-${name}.svg`);
  fs.writeFileSync(outPath, svg, "utf8");
  console.log(`[ok] gallery-${name}.svg: ${(svg.length / 1024).toFixed(1)} KB`);
}
