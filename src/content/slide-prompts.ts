/**
 * Ready-to-paste image-generation prompts, one per slide slot and viewport.
 *
 * The admin's "copy prompt" buttons hand these to the operator so the artwork
 * comes back at exactly the canvas recommended by the slot. The dimensions are
 * guidance for a clean composition, not a blocking upload rule: valid artwork
 * with another ratio remains usable through contain/placement controls.
 *
 * Kept dependency-free like `slide-placements` — the brand colour arrives as an
 * argument rather than an import, so the prompt always quotes whatever the live
 * theme says instead of a hex copied here that goes stale the next time the
 * palette moves.
 */
import { SLIDE_PLACEMENTS, type SlidePlacement } from './slide-placements';

export type SlideArtworkKind = 'desktop' | 'mobile';

/** Left for the operator to fill in — deliberately obvious in Persian. */
const SUBJECT_TOKEN = '[موضوع کمپین]';
const HEADLINE_TOKEN = '[متن فارسی تیتر]';

type PromptCopy = {
  /** Opening sentence: what kind of asset this is. */
  opening: string;
  composition: string[];
  visualStyle: string[];
  background: string;
  /** The closing "design specifically for…" reminder. */
  closing: string;
};

const TYPOGRAPHY_DESKTOP = [
  'Persian text must be exactly spelled as provided.',
  'Clean, bold Persian typography.',
  'Correct RTL layout.',
  'No distorted letters.',
  'No random extra words.',
  'No placeholder text.',
];

const TYPOGRAPHY_MOBILE = [
  'Persian text must be exactly spelled as provided.',
  'Correct RTL Persian typography.',
  'Bold, clean and highly readable.',
  'No distorted Persian characters.',
  'No extra generated words.',
  'No unnecessary captions.',
];

const STYLE_3D_DESKTOP = [
  'Premium 3D vector / semi-realistic illustration.',
  'Smooth beveled elements.',
  'Soft glow and controlled highlights.',
  'Elegant depth without excessive effects.',
  'Professional ecommerce campaign aesthetic.',
  'No people unless explicitly requested.',
  'No unnecessary scenery.',
  'No fine decorative details that disappear on smaller screens.',
];

const STYLE_3D_MOBILE = [
  'Premium 3D vector / semi-realistic ecommerce illustration.',
  'Raised glossy elements.',
  'Soft shadows and controlled highlights.',
  'Strong contrast.',
  'Modern, clean and luxurious.',
  'Consistent with the desktop version.',
  'No people unless explicitly requested.',
];

/**
 * An 80px-tall strip cannot carry a 3D product render — at that height any
 * object is a smudge — so the promo bar overrides the style block entirely.
 */
const STYLE_FLAT_STRIP = [
  'Flat, clean vector style — no 3D objects and no product renders.',
  'Solid or very lightly gradient background.',
  'High contrast between the headline and the background.',
  'No photographic elements, no scenery, no people.',
  'No fine detail of any kind: at this height it turns to noise.',
];

const COPY: Record<SlidePlacement, Record<SlideArtworkKind, PromptCopy>> = {
  'home-hero': {
    desktop: {
      opening:
        'Create a premium, polished 3D vector-style ecommerce promotional banner for desktop.',
      composition: [
        'Very wide horizontal ecommerce hero banner.',
        'Keep all important text and products inside the central safe area.',
        'Leave generous negative space on both left and right edges for responsive cropping.',
        'Main headline should be large, bold and immediately readable.',
        'Maximum of one short headline and optionally one very short secondary phrase.',
        'Do not use small text.',
        'Place relevant ecommerce / payment / product objects around the headline without overcrowding.',
        'Use balanced visual weight between left and right sides.',
        'Keep the central 60–70% of the banner visually important.',
        'Avoid placing essential information near the outer 15% of either edge.',
      ],
      visualStyle: STYLE_3D_DESKTOP,
      background:
        'Background should be clean and integrated with the brand palette, with subtle gradients or abstract curved shapes only.',
      closing:
        'design specifically for a desktop hero banner, not a standard 16:9 image. Preserve the ultra-wide composition and keep the main content centered and crop-safe.',
    },
    mobile: {
      opening:
        'Create a premium, polished 3D vector-style ecommerce promotional banner optimized specifically for mobile.',
      composition: [
        'Horizontal mobile ecommerce hero banner.',
        'Use the same brand identity, colors, objects and visual language as the desktop campaign, but completely rearrange the composition for mobile instead of simply cropping the desktop version.',
        'Main headline and key product visual must stay inside the central safe zone.',
        'Keep approximately 10–12% empty safety margin around all edges.',
        'Use fewer objects than the desktop version.',
        'Make the headline larger relative to the canvas.',
        'Keep the visual hierarchy extremely clear.',
        'Product or campaign icon can sit beside or underneath the headline.',
        'Do not place important elements at extreme left or right edges.',
        'No small secondary text.',
        'No clutter or tiny decorative elements.',
        'This same artwork is also shown in a narrow column beside the desktop hero at roughly 450 px wide, so every element must stay legible when the whole banner is that small.',
      ],
      visualStyle: STYLE_3D_MOBILE,
      background:
        'Background should use the same campaign palette with subtle gradients, soft abstract shapes or controlled lighting, while preserving enough empty space around the central message.',
      closing:
        'this must be a dedicated mobile composition, not a resized or cropped desktop banner.',
    },
  },
  'home-banner': {
    desktop: {
      opening:
        'Create a premium, polished 3D vector-style ecommerce campaign banner for the mid-page desktop slot.',
      composition: [
        'Wide horizontal campaign banner, a little less extreme than the hero.',
        'Group two or three related product objects across one half of the frame at a consistent scale and lighting.',
        'Leave the opposite half as clean negative space for the headline.',
        'One short headline only, large and immediately readable.',
        'Do not use small text.',
        'Keep the central 70% visually important and leave the outer 15% of each edge free of essential content.',
        'An accent colour block may anchor one edge and bleed off-frame.',
      ],
      visualStyle: STYLE_3D_DESKTOP,
      background:
        'Background should be clean and integrated with the brand palette, with subtle gradients or abstract curved shapes only.',
      closing:
        'design specifically for this wide mid-page slot, not a standard 16:9 image. Keep the main content centered and crop-safe.',
    },
    mobile: {
      opening:
        'Create a premium, polished 3D vector-style ecommerce campaign banner optimized specifically for mobile.',
      composition: [
        'Horizontal mobile campaign banner.',
        'Rearrange the desktop composition for this canvas rather than cropping it.',
        'Use at most two product objects — three is too many at this width.',
        'Headline large relative to the canvas and vertically centred.',
        'Keep approximately 10–12% empty safety margin around all edges.',
        'No small secondary text, no clutter, no tiny decorative elements.',
      ],
      visualStyle: STYLE_3D_MOBILE,
      background:
        'Background should use the same campaign palette with subtle gradients or soft abstract shapes, preserving empty space around the central message.',
      closing:
        'this must be a dedicated mobile composition, not a resized or cropped desktop banner.',
    },
  },
  'top-promo': {
    desktop: {
      opening:
        'Create a clean, flat ecommerce promotional strip for the thin bar across the top of the site.',
      composition: [
        'Extremely thin single-line promotional strip.',
        'One short headline only, vertically centred, filling most of the strip height.',
        'Nothing else: no product renders, no icons competing with the text.',
        'Optional subtle diagonal stripes at the far left and far right edges only.',
        'Keep the middle of the strip clean so the headline reads instantly.',
        'Avoid any content in the outer 10% of either edge.',
      ],
      visualStyle: STYLE_FLAT_STRIP,
      background:
        'Background should be a solid brand-colour fill, or an extremely subtle horizontal gradient within the same colour.',
      closing:
        'this is an ultra-thin strip, not a banner. Do not compose it like a normal advert — the height is only 80 pixels.',
    },
    mobile: {
      opening:
        'Create a clean, flat ecommerce promotional strip for the thin bar across the top of the site on mobile.',
      composition: [
        'Extremely thin single-line promotional strip, narrower than the desktop version.',
        'One very short headline, vertically centred and filling most of the strip height.',
        'Shorten the wording relative to desktop rather than shrinking the type.',
        'No objects, no icons, no decorative detail.',
      ],
      visualStyle: STYLE_FLAT_STRIP,
      background:
        'Background should be a solid brand-colour fill, or an extremely subtle horizontal gradient within the same colour.',
      closing: 'this is an ultra-thin strip, not a banner. The height is only 80 pixels.',
    },
  },
};

function bullets(lines: string[]): string {
  return lines.map((line) => `* ${line}`).join('\n');
}

/**
 * Builds the full prompt for one slot and viewport.
 *
 * `brandColor` should come from the live theme (`palette.secondary.main`) so the
 * prompt never quotes a stale hex.
 */
export function buildSlidePrompt(
  placement: SlidePlacement,
  kind: SlideArtworkKind,
  brandColor: string,
): string {
  const slot = SLIDE_PLACEMENTS[placement];
  const copy = COPY[placement][kind];
  const [width, height] = kind === 'desktop' ? slot.desktopSize : slot.mobileSize;
  const ratio = kind === 'desktop' ? slot.desktopRatioLabel : slot.mobileRatioLabel;

  return [
    copy.opening,
    `Canvas: exactly ${width} × ${height} px, aspect ratio ${ratio}.`,
    `Theme: ${SUBJECT_TOKEN}`,
    `Main Persian headline: “${HEADLINE_TOKEN}”`,
    `Color palette: ${brandColor} as the dominant color, combined with white / warm ivory and subtle complementary accents. Maintain strong contrast and a clean premium appearance.`,
    '',
    'Composition:',
    bullets(copy.composition),
    '',
    'Typography:',
    bullets(kind === 'desktop' ? TYPOGRAPHY_DESKTOP : TYPOGRAPHY_MOBILE),
    '',
    'Visual style:',
    bullets(copy.visualStyle),
    '',
    copy.background,
    `Important: ${copy.closing}`,
    `Output: ${width} × ${height} PNG, high-resolution, sharp ecommerce-ready image.`,
  ].join('\n');
}
