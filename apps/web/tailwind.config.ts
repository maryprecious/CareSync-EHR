import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        canvas: 'rgb(var(--rgb-canvas) / <alpha-value>)',
        surface: 'rgb(var(--rgb-surface) / <alpha-value>)',
        subtle: 'rgb(var(--rgb-subtle) / <alpha-value>)',
        line: 'rgb(var(--rgb-line) / <alpha-value>)',
        'line-strong': 'rgb(var(--rgb-line-strong) / <alpha-value>)',
        ink: 'rgb(var(--rgb-ink) / <alpha-value>)',
        'ink-secondary': 'rgb(var(--rgb-ink-secondary) / <alpha-value>)',
        'ink-muted': 'rgb(var(--rgb-ink-muted) / <alpha-value>)',
        accent: 'rgb(var(--rgb-accent) / <alpha-value>)',
        'accent-hover': 'rgb(var(--rgb-accent-hover) / <alpha-value>)',
        'accent-tint': 'rgb(var(--rgb-accent-tint) / <alpha-value>)',
        critical: 'rgb(var(--rgb-critical) / <alpha-value>)',
        'critical-bg': 'rgb(var(--rgb-critical-bg) / <alpha-value>)',
        warning: 'rgb(var(--rgb-warning) / <alpha-value>)',
        'warning-bg': 'rgb(var(--rgb-warning-bg) / <alpha-value>)',
        normal: 'rgb(var(--rgb-normal) / <alpha-value>)',
        'normal-bg': 'rgb(var(--rgb-normal-bg) / <alpha-value>)',
      },
    },
  },
  plugins: [],
};

export default config;
