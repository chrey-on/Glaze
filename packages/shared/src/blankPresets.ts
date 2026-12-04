import { z } from 'zod';

export const BlankIdSchema = z.enum([
  'tumbler',
  'can',
  'coffee_cup',
  'serum',
  'mailer_box',
  'pouch',
]);
export type BlankId = z.infer<typeof BlankIdSchema>;

export interface BlankPresetMeta {
  id: BlankId;
  assetId: string;
  label: string;
  shortLabel: string;
  category: string;
  defaultTitle: string;
  slots: readonly string[];
}

export const PRODUCT_BLANKS: readonly BlankPresetMeta[] = [
  {
    id: 'tumbler',
    assetId: 'starter-tumbler',
    label: 'Insulated Tumbler',
    shortLabel: 'Tumbler',
    category: 'Drinkware',
    defaultTitle: 'Tumbler Studio — Scene 04',
    slots: ['Body', 'Accent Rim', 'Lid', 'Base'],
  },
  {
    id: 'can',
    assetId: 'blank-can',
    label: '330ml Beverage Can',
    shortLabel: 'Can',
    category: 'Beverage',
    defaultTitle: 'Beverage Can Studio',
    slots: ['Body', 'Top Rim', 'Tab', 'Base'],
  },
  {
    id: 'coffee_cup',
    assetId: 'blank-coffee-cup',
    label: 'Coffee Cup + Sleeve',
    shortLabel: 'Coffee Cup',
    category: 'Café',
    defaultTitle: 'Coffee Cup Studio',
    slots: ['Cup', 'Sleeve', 'Lid'],
  },
  {
    id: 'serum',
    assetId: 'blank-serum',
    label: 'Skincare Serum Bottle',
    shortLabel: 'Serum',
    category: 'Cosmetics',
    defaultTitle: 'Serum Bottle Studio',
    slots: ['Bottle', 'Collar', 'Dropper'],
  },
  {
    id: 'mailer_box',
    assetId: 'blank-mailer-box',
    label: 'Packaging Box',
    shortLabel: 'Box',
    category: 'Packaging',
    defaultTitle: 'Packaging Box Studio',
    slots: ['Box', 'Lid Trim'],
  },
  {
    id: 'pouch',
    assetId: 'blank-pouch',
    label: 'Stand-Up Pouch',
    shortLabel: 'Pouch',
    category: 'Packaging',
    defaultTitle: 'Stand-Up Pouch Studio',
    slots: ['Pouch', 'Zipper Trim'],
  },
];

export function resolveBlankIdFromAssetId(assetId: string): BlankId | null {
  if (assetId === 'starter-tumbler' || assetId === 'blank-tumbler') return 'tumbler';
  const match = PRODUCT_BLANKS.find((b) => b.assetId === assetId);
  return match ? match.id : null;
}
