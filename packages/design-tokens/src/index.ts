export const provisionalTokens = {
  colors: {
    background: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceSecondary: '#F1F5F9',
    border: '#E2E8F0',
    primary: '#2563EB',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#64748B',
    success: '#16A34A',
    warning: '#D97706',
    error: '#DC2626',
  },
  typography: {
    sans: 'Inter',
    mono: 'JetBrains Mono',
  },
  spacing: {
    baseUnitPx: 8,
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  radius: {
    sm: 4,
    md: 6,
    lg: 8,
  },
  breakpoints: {
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
    '2xl': 1536,
  },
  tableDensity: {
    compactRowPx: 36,
    defaultRowPx: 44,
  },
} as const;

