import type { LabelSettings } from './labels-types';

/**
 * Themes are pure CSS over one shared DOM, so every field toggle keeps working
 * in every theme and a new design can never silently drop the barcode or price.
 */
export type LabelTheme = 'classic' | 'modern' | 'minimal' | 'ticket' | 'elegant';

export const THEME_LABELS: Record<LabelTheme, string> = {
  classic: 'کلاسیک — کادر تمیز و خوانا',
  modern: 'مدرن — نوار عنوان تیره',
  minimal: 'مینیمال — بدون کادر، هوای بیشتر',
  ticket: 'برچسب قیمت — قیمت درشت پایین',
  elegant: 'شیک — قاب دو خطی',
};

/** Warm accent shared with the storefront redesign. */
const ACCENT = '#C2410C';

type ThemeContext = {
  /** Millimetre size helper already scaled by the operator's font setting. */
  size: (mm: number) => string;
  settings: LabelSettings;
};

function classic({ settings }: ThemeContext): string {
  return `
    .lb { border: ${settings.showBorder ? '0.3mm solid #111' : '0.3mm solid transparent'}; border-radius: 1.2mm; }
    .lb-head { border-bottom: 0.2mm solid #d8d8d8; padding-bottom: 0.4mm; }
    .lb-price { border-top: 0.2mm solid #ddd; }
  `;
}

function modern({ size, settings }: ThemeContext): string {
  return `
    .lb {
      border: ${settings.showBorder ? `0.3mm solid ${ACCENT}` : '0.3mm solid transparent'};
      border-radius: 1.6mm;
      padding-top: 0;
      overflow: hidden;
    }
    .lb-head {
      background: ${ACCENT};
      color: #fff;
      margin: 0 -${Math.max(1, settings.layout.widthMm * 0.04).toFixed(2)}mm 0.5mm;
      padding: 0.7mm ${Math.max(1, settings.layout.widthMm * 0.04).toFixed(2)}mm;
      font-size: ${size(2)};
    }
    .lb-head .lb-brand { color: rgba(255,255,255,.85); }
    .lb-title { color: #111; }
    .lb-price {
      border-top: 0.3mm solid ${ACCENT};
      color: ${ACCENT};
    }
  `;
}

function minimal({ size }: ThemeContext): string {
  return `
    .lb { border: 0.3mm solid transparent; }
    .lb-head { color: #777; font-weight: 600; font-size: ${size(1.7)}; }
    .lb-title { font-weight: 700; }
    .lb-price { border-top: none; font-weight: 800; }
    .lb-meta { color: #888; }
  `;
}

function ticket({ size, settings }: ThemeContext): string {
  return `
    .lb {
      border: ${settings.showBorder ? '0.35mm dashed #333' : '0.35mm dashed transparent'};
      border-radius: 0;
      position: relative;
    }
    .lb-head { font-size: ${size(1.8)}; letter-spacing: 0.02em; }
    .lb-title { font-size: ${size(2.3)}; }
    .lb-price {
      border-top: 0.35mm dashed #333;
      font-size: ${size(3.4)};
      font-weight: 900;
      padding-top: 0.7mm;
      letter-spacing: -0.01em;
    }
  `;
}

function elegant({ size, settings }: ThemeContext): string {
  return `
    .lb {
      border: ${settings.showBorder ? '0.5mm double #222' : '0.5mm double transparent'};
      border-radius: 0.6mm;
      text-align: center;
    }
    .lb-head {
      justify-content: center;
      gap: 1.5mm;
      font-size: ${size(1.7)};
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #555;
    }
    .lb-attrs, .lb-meta { justify-content: center; text-align: center; }
    .lb-title { font-weight: 700; letter-spacing: -0.005em; }
    .lb-price { border-top: 0.2mm solid #222; font-weight: 700; letter-spacing: 0.02em; }
  `;
}

const BUILDERS: Record<LabelTheme, (context: ThemeContext) => string> = {
  classic,
  modern,
  minimal,
  ticket,
  elegant,
};

/** CSS overrides appended after the base label stylesheet. */
export function buildThemeCss(settings: LabelSettings): string {
  const scale = settings.fontScale;
  const size = (mm: number) => `${(mm * scale).toFixed(2)}mm`;
  const builder = BUILDERS[settings.theme] ?? classic;
  return builder({ size, settings });
}
