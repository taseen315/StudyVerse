import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral';

export const colorModes = ['light', 'dark'] as const;

export const studyverseTheme = defineTheme({
  name: 'studyverse',
  extends: neutralTheme,
  typography: {
    heading: {
      family: 'Tiro Bangla',
      fallbacks: '"Libre Baskerville", "Times New Roman", Georgia, serif',
    },
    body: {
      family: 'Tiro Bangla',
      fallbacks: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
    },
    code: {
      family: 'IBM Plex Mono',
      fallbacks: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    },
  },
  motion: {
    tempo: 1,
    character: 'crisp',
  },
  tokens: {
    '--color-accent': ['#6B1D33', '#C4566B'],
    '--color-accent-muted': ['#6B1D331E', '#C4566B33'],
    '--color-on-accent': ['#FFFFFF', '#1E0C13'],
    '--color-text-accent': ['#6B1D33', '#E08A9A'],
    '--color-icon-accent': ['#6B1D33', '#E08A9A'],
    '--color-background-body': ['#FBF6F7', '#1E0C13'],
    '--color-background-surface': ['#FFFFFF', '#2B1620'],
    '--color-background-card': ['#FFFFFF', '#2B1620'],
    '--color-background-popover': ['#FFFFFF', '#341B26'],
    '--color-background-muted': ['#6B1D330C', '#F5E9EC0D'],
    '--color-text-primary': ['#2A1A20', '#F5E9EC'],
    '--color-text-secondary': ['#614A52', '#C9B2B9'],
    '--color-text-disabled': ['#9E8A91', '#7A5F68'],
    '--color-border': ['#2A1A2018', '#F5E9EC1A'],
    '--color-border-emphasized': ['#D8C7CC', '#5A3643'],
    '--color-track': ['#E5D8DC', '#4B2835'],
    '--color-skeleton': ['#E5D8DC', '#4B2835'],
    '--color-overlay': ['#2A1A2055', '#12070B99'],
    '--color-overlay-hover': ['#6B1D330C', '#FFFFFF0D'],
    '--color-overlay-pressed': ['#6B1D3318', '#FFFFFF18'],
    '--color-success': ['#157F3D', '#22C55E'],
    '--color-warning': ['#B45309', '#F59E0B'],
    '--color-error': ['#B91C1C', '#F87171'],
    '--color-info': ['#1D4ED8', '#60A5FA'],
  },
});
