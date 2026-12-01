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
};

/** CSS variables used by a few inline styles (they cannot be remapped from a stylesheet) */
const TIER_VARIABLES = `${SCOPE}{
  --accent-rgb: 139 92 246;
  --base-rgb: 7 6 13;
  --menu-btn-a: #211d31;
  --menu-btn-b: #13111c;
  --menu-btn-c: #08070f;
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

const COLOR_RE =
  /#([0-9a-fA-F]{6})\b|(rgba?)\(\s*(\d+)(\s*,\s*|\s+)(\d+)(\s*,\s*|\s+)(\d+)((?:\s*[,/]\s*[\d.]+%?)?)\s*\)/g;

function mapColors(css: string): string {
  return css.replace(
    COLOR_RE,
    (match, hex, fn, r, s1, g, s2, b, alphaPart) => {
      if (hex) {
        const target = PALETTE[hex.toLowerCase()];
        return target ? `#${target}` : match;
      }
      const key = `${r},${g},${b}`;
      let alpha = 1;
      if (alphaPart) {
        const raw = alphaPart.replace(/^\s*[,/]\s*/, '');
        alpha = raw.endsWith('%') ? parseFloat(raw) / 100 : parseFloat(raw);
      }
      const target = alpha < 1 ? TRANSLUCENT[key] || OPAQUE[key] : OPAQUE[key];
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
