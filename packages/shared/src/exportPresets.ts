export type ExportPresetId =
  | '4k_16_9'
  | '2k_16_9'
  | 'square_1_1'
  | 'feed_4_5'
  | 'story_9_16';

export interface ExportPresetMeta {
  id: ExportPresetId;
  label: string;
  shortLabel: string;
  aspectLabel: string;
  width: number;
  height: number;
}

export const EXPORT_PRESETS: readonly ExportPresetMeta[] = [
  {
    id: '4k_16_9',
    label: '4K Hero',
    shortLabel: '4K',
    aspectLabel: '16:9',
    width: 3840,
    height: 2160,
  },
  {
    id: '2k_16_9',
    label: '2K Web',
    shortLabel: '2K',
    aspectLabel: '16:9',
    width: 2560,
    height: 1440,
  },
  {
    id: 'square_1_1',
    label: 'Shopee / IG',
    shortLabel: '1:1',
    aspectLabel: '1:1',
    width: 2048,
    height: 2048,
  },
  {
    id: 'feed_4_5',
    label: 'Social Feed',
    shortLabel: '4:5',
    aspectLabel: '4:5',
    width: 1600,
    height: 2000,
  },
  {
    id: 'story_9_16',
    label: 'Story / Cover',
    shortLabel: '9:16',
    aspectLabel: '9:16',
    width: 1080,
    height: 1920,
  },
];

export function getExportPresetShortLabel(width: number, height: number): string {
  const match = EXPORT_PRESETS.find((p) => p.width === width && p.height === height);
  return match ? match.shortLabel : `${width}×${height}`;
}
