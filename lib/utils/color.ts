import type { CreativeConcept, PlayKitProject } from '@/lib/types/playkit';

const HEX6_RE = /^#?([0-9a-fA-F]{6})$/;
const HEX3_RE = /^#?([0-9a-fA-F]{3})$/;
const HEX8_RE = /^#?([0-9a-fA-F]{8})$/;
const RGB_RE = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i;

function byteToHex(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}

/**
 * Normalizes any hex-like or rgb() color string returned by Gemini or loaded from IndexedDB
 * into a guaranteed valid CSS hex string (#RRGGBB) so CanvasGradient.addColorStop and
 * <input type="color"> never throw SyntaxError.
 */
export function normalizeHexColor(
  raw: string | undefined | null,
  fallback = '#0F172A',
  allowTransparent = false
): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  if (allowTransparent && trimmed.toLowerCase() === 'transparent') {
    return 'transparent';
  }

  const m6 = trimmed.match(HEX6_RE);
  if (m6) return `#${m6[1].toUpperCase()}`;

  const m3 = trimmed.match(HEX3_RE);
  if (m3) {
    const [r, g, b] = m3[1].toUpperCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }

  const m8 = trimmed.match(HEX8_RE);
  if (m8) return `#${m8[1].slice(0, 6).toUpperCase()}`;

  const mRgb = trimmed.match(RGB_RE);
  if (mRgb) {
    return `#${byteToHex(Number(mRgb[1]))}${byteToHex(Number(mRgb[2]))}${byteToHex(Number(mRgb[3]))}`;
  }

  return fallback;
}

export function normalizeConcept(concept: CreativeConcept): CreativeConcept {
  return {
    ...concept,
    palette: {
      background: normalizeHexColor(concept.palette?.background, '#0F172A'),
      backgroundEnd: normalizeHexColor(concept.palette?.backgroundEnd, '#1E293B'),
      surface: normalizeHexColor(concept.palette?.surface, '#FFFFFF'),
      accent: normalizeHexColor(concept.palette?.accent, '#2563EB'),
      textPrimary: normalizeHexColor(concept.palette?.textPrimary, '#F8FAFC'),
      textSecondary: normalizeHexColor(concept.palette?.textSecondary, '#CBD5E1'),
    },
  };
}

export function normalizeProjectColors(project: PlayKitProject): PlayKitProject {
  return {
    ...project,
    brandColors: {
      primary: normalizeHexColor(project.brandColors?.primary, '#2563EB'),
      secondary: normalizeHexColor(project.brandColors?.secondary, '#0F172A'),
      accent: normalizeHexColor(project.brandColors?.accent, '#0EA5E9'),
    },
    analysis: project.analysis
      ? {
          ...project.analysis,
          colorPalette: (project.analysis.colorPalette ?? []).map((c) =>
            normalizeHexColor(c, '#2563EB')
          ),
        }
      : undefined,
    concepts: (project.concepts ?? []).map(normalizeConcept),
    canvases: (project.canvases ?? []).map((doc) => ({
      ...doc,
      backgroundColor: normalizeHexColor(doc.backgroundColor, '#0F172A', true),
      layers: (doc.layers ?? []).map((layer) => ({
        ...layer,
        fill:
          layer.fill !== undefined
            ? normalizeHexColor(
                layer.fill,
                layer.type === 'text' ? '#FFFFFF' : '#0F172A',
                layer.type === 'shape'
              )
            : undefined,
        gradientFrom:
          layer.gradientFrom !== undefined
            ? normalizeHexColor(layer.gradientFrom, '#0F172A')
            : undefined,
        gradientTo:
          layer.gradientTo !== undefined
            ? normalizeHexColor(layer.gradientTo, '#1E293B')
            : undefined,
        stroke:
          layer.stroke !== undefined
            ? normalizeHexColor(layer.stroke, '#334155', true)
            : undefined,
        shadowColor:
          layer.shadowColor !== undefined
            ? normalizeHexColor(layer.shadowColor, '#000000')
            : undefined,
        svgMarkup: layer.svgMarkup ? sanitizeSvgMarkup(layer.svgMarkup) : undefined,
      })),
    })),
  };
}

export function sanitizeSvgMarkup(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  let cleaned = raw
    .trim()
    .replace(/^```(?:svg|xml|html)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:xlink:)?href\s*=\s*(?:"https?:\/\/[^"]*"|'https?:\/\/[^']*')/gi, '')
    .replace(/href\s*=\s*(?:"javascript:[^"]*"|'javascript:[^']*')/gi, '');

  const svgStart = cleaned.indexOf('<svg');
  const svgEnd = cleaned.lastIndexOf('</svg>');
  if (svgStart === -1 || svgEnd === -1) return '';
  cleaned = cleaned.slice(svgStart, svgEnd + 6);

  if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(cleaned)) {
    cleaned = cleaned.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return cleaned;
}
