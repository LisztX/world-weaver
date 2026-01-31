import React from 'react';

// Common Colors for random selection
export const PRESET_COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#f59e0b', // amber
  '#84cc16', // lime
  '#10b981', // emerald
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#6366f1', // indigo
  '#8b5cf6', // violet
  '#d946ef', // fuchsia
  '#f43f5e', // rose
  '#64748b', // slate
  '#71717a', // zinc
  '#78716c', // stone
];

export const RELATIONSHIP_COLORS = [
  '#94a3b8', // default grey
  '#ef4444', // hostile red
  '#f97316', // orange
  '#f59e0b', // amber
  '#84cc16', // lime
  '#10b981', // friendly green
  '#14b8a6', // teal
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#6366f1', // indigo
  '#8b5cf6', // purple
  '#d946ef', // pink
  '#f43f5e', // romantic rose
  '#000000', // black/strong
];

// Icons (Simulated with simple SVG strings or imported if using lucide)
// Since we can't depend on uninstalled packages in this prompt format easily without assumptions, 
// I will assume lucide-react is available as per standard instructions or use text/emoji if strictly limited.
// However, the instructions allow "popular libraries". I will use lucide-react.

export const STORAGE_KEY = "world_weaver_data";
export const FIRST_VISIT_KEY = "world_weaver_visited";
