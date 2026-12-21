/**
 * Tappd Atelier (premium) colour theme.
 *
 * The app's colours are written straight into the components (e.g. bg-[#090a0f], text-[#38bdf8]).
 * Instead of rewriting every component, switching to Atelier copies every stylesheet rule that
 * contains one of the blue/black colours below, swaps in the purple/black colour, and scopes the
 * copy to <html data-tier="atelier">. Switching back to free just removes that attribute, so the
 * original blue theme is untouched underneath. New components keep working with no extra effort,
 * as long as they use colours from this table.
 *
 * Edit PALETTE to tune the Atelier look. Keep as they are: WhatsApp green, delete red, logo gold.
 */

export type Tier = 'free' | 'atelier';

const STORAGE_KEY = 'tappd-tier';
const STYLE_ID = 'tappd-atelier-theme';
const SCOPE = ':root[data-tier="atelier"]';

/** free colour (6-digit hex, lower case)  ->  Atelier colour */
const PALETTE: Record<string, string> = {
  // Backgrounds: base black -> surface -> raised surface
  '030305': '07060d',
  '0b0c13': '0b0a12', // base black (violet tint)
  '07080c': '0b0a12',
  '05060a': '09080f',
  '040508': '06050b',
  '090a0f': '13111c', // surface
  '090b10': '13111c',
  '0c0e15': '13111c',
  '0d0f17': '1b1828', // raised surface (buttons, rows)
  '0d1018': '1b1828',
  '11131b': '1b1828',
  '12141c': '1b1828',
  '12151f': '1b1828',
  '141620': '1b1828',
  '181c28': '211d31',
  '11192a': '241e3d', // selected
  '101828': '221c38', // hover
  '152238': '2b2450',
  '161c2e': '211d31',
  '121624': '1b1828',
  '131622': '1b1828',
  '0e111a': '1b1828',
  '0b0d14': '0b0a12',
  '07090f': '0b0a12',
  // Text
  f8fafc: 'f8f7fc',
  e2e8f0: 'e9e6f4',
  b6bccb: 'bdb8d1',
  '9aa0b0': 'a29db8', // muted text
  '8b91a1': '8f89a8',
  // Highlights and accents
  cbd5e1: 'c4b5fd', // highlight (focus ring, hairlines)
  '38bdf8': 'a78bfa', // primary accent
  '00f0ff': 'a78bfa',
  e0f2fe: 'ede9fe',
  a8b2c2: 'b4aed0',
};

/** Translucent versions of a colour need their own mapping (glows, borders). r,g,b -> r,g,b */
const TRANSLUCENT: Record<string, [number, number, number]> = {
  '248,250,252': [196, 181, 253], // borders: rgba(196,181,253,a)
  '56,189,248': [139, 92, 246], // glow: #8B5CF6
  '203,213,225': [196, 181, 253],
  '0,240,255': [167, 139, 250],
  '3,3,5': [7, 6, 13],
  '186,230,253': [221, 214, 254], // pale highlight on the selected card (sky-200 -> violet-200)
};

/** CSS variables used by a few inline styles (they cannot be remapped from a stylesheet) */
const TIER_VARIABLES = `${SCOPE}{
  --accent-rgb: 139 92 246;
  --base-rgb: 7 6 13;
  --menu-sat-bg: #5120a0;
  --menu-sat-border: rgba(255, 255, 255, 0.24);
  --menu-tap-a: #726cee;
  --menu-tap-b: #4d43d3;
  --menu-tap-ring: #b6b4f6;
  --menu-tap-glow: rgba(139, 92, 246, 0.55);
  --menu-x-a: #5e2ab0;
  --menu-x-b: #47198f;
  --menu-x-ring: #8f7be8;
  --menu-x-glow: rgba(139, 92, 246, 0.5);
}
${SCOPE} [style*="rgb(11, 12, 19)"]{ background: linear-gradient(180deg, #0b0a12 0%, #07060d 100%) !important; }
`;

// ---------------------------------------------------------------------------------------------

function hexToRgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}

const OPAQUE: Record<string, [number, number, number]> = {};
for (const [from, to] of Object.entries(PALETTE)) OPAQUE[hexToRgb(from).join(',')] = hexToRgb(to);

function toHex([r, g, b]: [number, number, number]): string {
  return [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('');
}

/**
 * Matches every colour format the stylesheet can contain:
 *  - #rrggbb and #rrggbbaa   (the production build turns "#38bdf8 at 80%" into #38bdf8cc)
 *  - rgb()/rgba()            (dev build and browser-serialised values)
 *  - oklab(L a b / alpha)    (the production build bakes colour-mix() into oklab values)
 * Without the last two, the blue hover borders / glows stayed blue in the deployed Atelier theme.
 */
const NUM = '[+-]?(?:\\d+\\.?\\d*|\\.\\d+)';
const COLOR_RE = new RegExp(
  '#([0-9a-fA-F]{8}|[0-9a-fA-F]{6})\\b' +
    '|(rgba?)\\(\\s*(\\d+)(\\s*,\\s*|\\s+)(\\d+)(\\s*,\\s*|\\s+)(\\d+)((?:\\s*[,/]\\s*[\\d.]+%?)?)\\s*\\)' +
    `|oklab\\(\\s*(${NUM})(%?)\\s+(${NUM})\\s+(${NUM})(?:\\s*/\\s*([\\d.]+%?))?\\s*\\)`,
  'g'
);

/** OKLab -> sRGB (0-255, rounded). Used to recognise colours the build has pre-computed. */
function oklabToRgb(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const [r, g, bl] = lin.map((c) => {
    const v = Math.min(1, Math.max(0, c));
    const enc = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
    return Math.round(enc * 255);
  });
  return [r, g, bl];
}

/** Look a colour up in a table; allow +-1 per channel because oklab round-trips are not exact */
function lookup(
  table: Record<string, [number, number, number]>,
  [r, g, b]: [number, number, number],
  fuzzy: boolean
): [number, number, number] | undefined {
  const exact = table[`${r},${g},${b}`];
  if (exact || !fuzzy) return exact;
  for (let dr = -1; dr <= 1; dr++)
    for (let dg = -1; dg <= 1; dg++)
      for (let db = -1; db <= 1; db++) {
        const hit = table[`${r + dr},${g + dg},${b + db}`];
        if (hit) return hit;
      }
  return undefined;
}

const fmtAlpha = (alpha: number) => String(Math.round(alpha * 1000) / 1000);

function mapColors(css: string): string {
  return css.replace(
    COLOR_RE,
    (match, hex, fn, r, s1, g, s2, b, alphaPart, labL, labPct, labA, labB, labAlpha) => {
      // #rrggbb / #rrggbbaa
      if (hex) {
        const rgb = hexToRgb(hex.slice(0, 6));
        const alpha = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
        const target = alpha < 1 ? lookup(TRANSLUCENT, rgb, false) || lookup(OPAQUE, rgb, false) : lookup(OPAQUE, rgb, false);
        if (!target) return match;
        return `#${toHex(target)}${hex.length === 8 ? hex.slice(6, 8) : ''}`;
      }
      // oklab(L a b / alpha)
      if (labL !== undefined) {
        const L = labPct ? parseFloat(labL) / 100 : parseFloat(labL);
        const rgb = oklabToRgb(L, parseFloat(labA), parseFloat(labB));
        let alpha = 1;
        if (labAlpha) alpha = labAlpha.endsWith('%') ? parseFloat(labAlpha) / 100 : parseFloat(labAlpha);
        const target = alpha < 1 ? lookup(TRANSLUCENT, rgb, true) || lookup(OPAQUE, rgb, true) : lookup(OPAQUE, rgb, true);
        if (!target) return match;
        return alpha < 1
          ? `rgba(${target[0]}, ${target[1]}, ${target[2]}, ${fmtAlpha(alpha)})`
          : `rgb(${target[0]}, ${target[1]}, ${target[2]})`;
      }
      // rgb() / rgba()
      let alpha = 1;
      if (alphaPart) {
        const raw = alphaPart.replace(/^\s*[,/]\s*/, '');
        alpha = raw.endsWith('%') ? parseFloat(raw) / 100 : parseFloat(raw);
      }
      const rgb: [number, number, number] = [Number(r), Number(g), Number(b)];
      const target = alpha < 1 ? lookup(TRANSLUCENT, rgb, false) || lookup(OPAQUE, rgb, false) : lookup(OPAQUE, rgb, false);
      if (!target) return match;
      return `${fn}(${target[0]}${s1}${target[1]}${s2}${target[2]}${alphaPart})`;
    }
  );
}

/** Split a selector list on top-level commas only (not those inside :is(...) or [...]) */
function splitSelectors(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of list) {
    if (ch === '(' || ch === '[') depth += 1;
    if (ch === ')' || ch === ']') depth -= 1;
    if (ch === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else current += ch;
  }
  parts.push(current);
  return parts;
}

function scopeSelector(list: string): string {
  return splitSelectors(list)
    .map((raw) => {
      const sel = raw.trim();
      if (/^(:root|html)(?![\w-])/.test(sel)) return sel.replace(/^(:root|html)/, SCOPE);
      return `${SCOPE} ${sel}`;
    })
    .join(', ');
}

function copyRules(rules: CSSRuleList, out: string[]) {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSStyleRule) {
      const mapped = mapColors(rule.cssText);
      if (mapped === rule.cssText) continue; // nothing blue/black in it
      const selectorText = rule.selectorText;
      const body = mapped.slice(mapped.indexOf('{'));
      out.push(`${scopeSelector(selectorText)} ${body}`);
    } else if (rule instanceof CSSMediaRule) {
      const inner: string[] = [];
      copyRules(rule.cssRules, inner);
      if (inner.length) out.push(`@media ${rule.conditionText}{${inner.join('\n')}}`);
    } else if (rule instanceof CSSSupportsRule) {
      const inner: string[] = [];
      copyRules(rule.cssRules, inner);
      if (inner.length) out.push(`@supports ${rule.conditionText}{${inner.join('\n')}}`);
    } else if ('cssRules' in rule && /^@layer/.test(rule.cssText) && (rule as CSSGroupingRule).cssRules) {
      // @layer name { ... }: copy its rules unlayered so they beat the originals
      copyRules((rule as CSSGroupingRule).cssRules, out);
    }
  }
}

let cachedCss: string | null = null;

function buildThemeCss(): string {
  const out: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    if (sheet.ownerNode instanceof HTMLElement && sheet.ownerNode.id === STYLE_ID) continue;
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules; // cross-origin sheets (Google Fonts) throw; they have no app colours
    } catch {
      continue;
    }
    copyRules(rules, out);
  }
  return `${out.join('\n')}\n${TIER_VARIABLES}`;
}

// ---------------------------------------------------------------------------------------------

export function getStoredTier(): Tier {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'atelier' ? 'atelier' : 'free';
  } catch {
    return 'free';
  }
}

function storeTier(tier: Tier) {
  try {
    window.localStorage.setItem(STORAGE_KEY, tier);
  } catch {
    /* private mode etc.: the theme still switches for this visit */
  }
}

export function applyTier(tier: Tier) {
  const root = document.documentElement;
  if (tier === 'atelier') {
    let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    if (cachedCss === null) cachedCss = buildThemeCss();
    style.textContent = cachedCss;
    root.setAttribute('data-tier', 'atelier');
  } else {
    root.removeAttribute('data-tier');
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', tier === 'atelier' ? '#0b0a12' : '#030305');
  storeTier(tier);
}

// Exported for tests
export const __test = { mapColors, scopeSelector, toHex };
