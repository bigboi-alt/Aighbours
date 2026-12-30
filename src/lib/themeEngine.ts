import { THEME_PRESETS } from '../data/defaults';
import { StyleSettings } from '../types/vein';

const RADIUS_MAP: Record<StyleSettings['radius'], { main: string; card: string; pill: string }> = {
  sharp: { main: '3px', card: '4px', pill: '4px' },
  minimal: { main: '6px', card: '8px', pill: '8px' },
  soft: { main: '10px', card: '12px', pill: '14px' },
  pill: { main: '12px', card: '16px', pill: '999px' },
};

const BORDER_MAP: Record<StyleSettings['borderWeight'], string> = {
  whisper: '1px',
  hairline: '1px',
  crisp: '1.5px',
};

const DENSITY_MAP: Record<StyleSettings['density'], { pad: string; gap: string }> = {
  compact: { pad: '8px', gap: '6px' },
  balanced: { pad: '12px', gap: '10px' },
  airy: { pad: '18px', gap: '14px' },
};

const FONT_MAP: Record<StyleSettings['fontFamily'], string> = {
  mono: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace`,
  instrument: `'Instrument Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,
  space: `'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,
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

  const rad = RADIUS_MAP[styles.radius] || RADIUS_MAP.sharp;
  root.style.setProperty('--radius-sm', rad.main);
  root.style.setProperty('--radius-lg', rad.card);
  root.style.setProperty('--radius-pill', rad.pill);

  root.style.setProperty('--border-w', BORDER_MAP[styles.borderWeight] || '1px');

  const den = DENSITY_MAP[styles.density] || DENSITY_MAP.balanced;
  root.style.setProperty('--pad', den.pad);
  root.style.setProperty('--gap', den.gap);

  root.style.setProperty('--font-ui', FONT_MAP[styles.fontFamily] || FONT_MAP.mono);
  root.style.setProperty('font-size', `${Math.round(13.5 * (styles.fontScale || 1))}px`);
  root.setAttribute('data-theme-mode', preset.mode);
  root.setAttribute('data-theme-id', preset.id);
}
