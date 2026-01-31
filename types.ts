export interface Character {
  id: string;
  name: string;
  description: string; // Background/Appearance summary
  tags: string[];
  color: string; // User custom color for graph node
  avatarUrl?: string; // Base64 or URL
}

export interface Relationship {
  id: string;
  sourceId: string;
  targetId: string;
  label: string; // e.g., "Father", "Enemy", "Lover"
  description?: string;
  color?: string; // Custom color for the link
}

export interface PlotLane {
  id: string;
  name: string;
}

export interface PlotEvent {
  id: string;
  title: string;
  timestamp: string; // Logical time string (e.g., "Year 2024", "Day 1")
  content: string;
  characterIds: string[]; // Who is involved
  color: string; // User custom color for timeline
  order: number; // For sorting
  laneId?: string; // Belongs to which plot line
}

export interface WorldData {
  characters: Character[];
  relationships: Relationship[];
  events: PlotEvent[];
  lanes: PlotLane[]; // Multiple timelines
  lastUpdated: number;
}

export type ViewMode = 'dashboard' | 'characters' | 'relationships' | 'timeline' | 'settings';

export interface AiGenerationRequest {
  prompt: string;
  type: 'character' | 'relationship' | 'event';
}
