/**
 * PolarTask Design System Tokens (V1)
 * Source: DESIGN.md
 *
 * Design philosophy: Calm confidence, industrial elegance, momentum
 */

// ========== COLORS ==========

export const colors = {
  // Neutrals (Slate)
  text: {
    primary: '#0F172A',    // slate-900
    secondary: '#475569',  // slate-600
  },
  border: {
    default: '#E2E8F0',    // slate-200
  },
  surface: {
    white: '#FFFFFF',
    subtle: '#F8FAFC',     // slate-50
  },

  // Brand Primary (Indigo)
  brand: {
    primary: '#4F46E5',    // indigo-600
    light: '#EEF2FF',      // indigo-50
    ring: '#C7D2FE',       // indigo-200
  },

  // Semantic Accents
  semantic: {
    success: {
      main: '#059669',     // emerald-600
      bg: '#ECFDF5',       // emerald-50
    },
    warning: {
      main: '#D97706',     // amber-600
      bg: '#FFFBEB',       // amber-50
    },
    danger: {
      main: '#E11D48',     // rose-600
      bg: '#FFF1F2',       // rose-50
    },
  },
}

// ========== SPACING (8pt grid) ==========

export const spacing = {
  xs: '4px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '24px',
  '2xl': '32px',
}

// ========== BORDER RADIUS ==========

export const radius = {
  sm: '8px',
  md: '10px',
  xl: '12px',
  '2xl': '16px',
}

// ========== ELEVATION (Shadows) ==========

export const elevation = {
  0: 'none',
  1: '0 1px 2px rgba(0, 0, 0, 0.06)',          // default card
  2: '0 4px 12px rgba(0, 0, 0, 0.08)',         // hover
  3: '0 10px 24px rgba(0, 0, 0, 0.10)',        // overlays/drag
}

// ========== MOTION ==========

export const motion = {
  // Durations
  duration: {
    d1: '120ms',    // micro transitions (hover, chip add/remove)
    d2: '180ms',    // default UI changes (menus, list add)
    d3: '220ms',    // overlays and structural shifts (modals)
    d4: '320ms',    // rare, longer sequences
  },

  // Easing curves
  easing: {
    standard: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    emphasized: 'cubic-bezier(0.2, 0.8, 0, 1)',
    springy: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  },

  // Scale ranges
  scale: {
    press: 0.98,
    lift: 1.02,
  },
}

// ========== TYPOGRAPHY ==========

export const typography = {
  fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',

  sizes: {
    display: { size: '24px', lineHeight: '32px' },  // page titles
    h1: { size: '18px', lineHeight: '24px' },       // panel titles
    h2: { size: '14px', lineHeight: '20px' },       // section headers
    body: { size: '14px', lineHeight: '20px' },     // default text
    micro: { size: '12px', lineHeight: '16px' },    // meta labels
  },

  weights: {
    regular: 400,
    medium: 500,
    semibold: 600,
  },
}

// ========== COMPONENT TOKENS ==========

export const componentTokens = {
  // Panel (card/container)
  panel: {
    bg: colors.surface.white,
    border: colors.border.default,
    radius: radius['2xl'],
    shadow: elevation[1],
  },

  // Input fields
  input: {
    radius: radius.xl,
    border: '#CBD5E1', // slate-300
    focusRing: '2px solid #A5B4FC', // indigo-300
  },

  // Buttons
  button: {
    primary: {
      bg: colors.brand.primary,
      hover: '#4338CA', // indigo-700
      text: colors.surface.white,
    },
    ghost: {
      bg: colors.surface.white,
      border: colors.border.default,
      hover: colors.surface.subtle,
    },
  },

  // Badges
  badge: {
    muted: {
      bg: '#F1F5F9', // slate-100
      text: '#334155', // slate-700
      ring: colors.border.default,
    },
    accent: {
      bg: colors.brand.light,
      text: '#4338CA', // indigo-700
      ring: colors.brand.ring,
    },
  },
}

// ========== UTILITY CLASSES (for reference) ==========

export const utilityClasses = {
  panel: 'rounded-2xl border border-slate-200 bg-white shadow-sm',
  panelHover: 'hover:shadow-md transition-shadow',
  input: 'rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400',
  buttonGhost: 'inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400',
  buttonPrimary: 'rounded-2xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400',
  badgeMuted: 'px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-700 ring-1 ring-slate-200',
  badgeAccent: 'px-2 py-0.5 rounded-full text-[11px] bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
}
