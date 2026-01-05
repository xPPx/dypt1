export const TONE_IDS = [
  'neutral',
  'heroic',
  'snarky',
  'goblin',
  'ominous',
  'tavern',
] as const;

export type ToneId = typeof TONE_IDS[number];

export const DEFAULT_TONE_ID: ToneId = 'neutral';

export const TONE_OPTIONS: {
  id: ToneId;
  label: string;
  description: string;
  sampleFile: string;
}[] = [
  {
    id: 'neutral',
    label: 'Neutral narrator',
    description: 'Clear, even delivery.',
    sampleFile: 'neutral.wav',
  },
  {
    id: 'heroic',
    label: 'Heroic',
    description: 'Bright, confident, mythic energy.',
    sampleFile: 'heroic.wav',
  },
  {
    id: 'snarky',
    label: 'Snarky',
    description: 'Dry, sarcastic bite.',
    sampleFile: 'snarky.wav',
  },
  {
    id: 'goblin',
    label: 'Goblin',
    description: 'Chaotic, excitable, scrappy tone.',
    sampleFile: 'goblin.wav',
  },
  {
    id: 'ominous',
    label: 'Ominous',
    description: 'Dark, slow, brooding delivery.',
    sampleFile: 'ominous.wav',
  },
  {
    id: 'tavern',
    label: 'Tavern',
    description: 'Warm, tipsy storyteller vibe.',
    sampleFile: 'tavern.wav',
  },
];
