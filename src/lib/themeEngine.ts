import { THEME_PRESETS } from '../data/defaults';
import { StyleSettings } from '../types/vein';

const RADIUS_MAP: Record<StyleSettings['radius'], { sm: string; lg: string; pill: string }> = {
  sharp: { sm: '6px', lg: '8px', pill: '8px' },
  minimal: { sm: '8px', lg: '12px', pill: '999px' },
  soft: { sm: '11px', lg: '15px', pill: '999px' },
  pill: { sm: '14px', lg: '18px', pill: '999px' },
};

const BORDER_MAP: Record<StyleSettings['borderWeight'], string> = {
  whisper: '1px',
  hairline: '1px',
  crisp: '1.5px',
};

const DENSITY_MAP: Record<StyleSettings['density'], { pad: string; gap: string }> = {
  compact: { pad: '8px', gap: '6px' },
  balanced: { pad: '10px', gap: '8px' },
  airy: { pad: '14px', gap: '12px' },
};

const FONT_MAP: Record<StyleSettings['fontFamily'], string> = {
  instrument: `'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,
  space: `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,
  mono: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace`,
};

export function applyStyleSettings(styles: StyleSettings): void {
  const root = document.documentElement;
  const preset = THEME_PRESETS.find((t) => t.id === styles.themeId) || THEME_PRESETS[0];

  for (const [k, v] of Object.entries(preset.vars)) {
    root.style.setProperty(k, v);
  }

  if (styles.customAccent && /^#[0-9a-fA-F]{6}$/.test(styles.customAccent)) {
    root.style.setProperty('--accent', styles.customAccent);
    root.style.setProperty('--accent-soft', `${styles.customAccent}18`);
  }

  const rad = RADIUS_MAP[styles.radius] || RADIUS_MAP.minimal;
  root.style.setProperty('--radius-sm', rad.sm);
  root.style.setProperty('--radius-lg', rad.lg);
  root.style.setProperty('--radius-pill', rad.pill);

  root.style.setProperty('--border-w', BORDER_MAP[styles.borderWeight] || '1px');

  const den = DENSITY_MAP[styles.density] || DENSITY_MAP.balanced;
  root.style.setProperty('--pad', den.pad);
  root.style.setProperty('--gap', den.gap);

  root.style.setProperty('--font-ui', FONT_MAP[styles.fontFamily] || FONT_MAP.instrument);
  root.style.setProperty('font-size', `${Math.round(14 * (styles.fontScale || 1))}px`);
  root.setAttribute('data-theme-mode', preset.mode);
  root.setAttribute('data-theme-id', preset.id);
}
