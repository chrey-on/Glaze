import { z } from 'zod';

export const PedestalStyleSchema = z.enum(['concrete_block', 'cylinder', 'none']);
export type PedestalStyle = z.infer<typeof PedestalStyleSchema>;

export const LightingPresetIdSchema = z.enum(['studio_softbox', 'warm_rim', 'daylight']);
export type LightingPresetId = z.infer<typeof LightingPresetIdSchema>;

export const SwatchIdSchema = z.enum([
  'matte_black',
  'brushed_gold',
  'ceramic_white',
  'slate',
  'custom',
]);
export type SwatchId = z.infer<typeof SwatchIdSchema>;

export const HexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const CameraRigSchema = z.object({
  azimuthDeg: z.number().min(-180).max(180).default(24),
  elevationDeg: z.number().min(5).max(75).default(15),
  distanceFactor: z.number().min(1.25).max(3.6).default(2.05),
  fov: z.number().min(22).max(65).default(34),
  targetYOffset: z.number().min(-0.4).max(0.4).default(0.04),
});
export type CameraRig = z.infer<typeof CameraRigSchema>;

export const MaterialOverrideSchema = z.object({
  slot: z.string().min(1).max(80).default('all'),
  presetId: SwatchIdSchema.default('matte_black'),
  baseColorHex: HexColorSchema.default('#17181C'),
  roughness: z.number().min(0.04).max(1.0).default(0.52),
  metalness: z.number().min(0.0).max(1.0).default(0.14),
  clearcoat: z.number().min(0.0).max(1.0).default(0.06),
});
export type MaterialOverride = z.infer<typeof MaterialOverrideSchema>;

export const LightingConfigSchema = z.object({
  preset: LightingPresetIdSchema.default('warm_rim'),
  exposure: z.number().min(0.5).max(2.2).default(1.08),
  keyIntensity: z.number().min(0.2).max(5.0).default(2.4),
  fillIntensity: z.number().min(0.0).max(3.0).default(0.75),
  rimIntensity: z.number().min(0.0).max(5.0).default(2.9),
  rimColorHex: HexColorSchema.default('#E8B973'),
  envRotationDeg: z.number().min(0).max(360).default(35),
  backdropHex: HexColorSchema.default('#121317'),
});
export type LightingConfig = z.infer<typeof LightingConfigSchema>;

export const PedestalConfigSchema = z.object({
  style: PedestalStyleSchema.default('concrete_block'),
  colorHex: HexColorSchema.default('#B8B5AE'),
  roughness: z.number().min(0.2).max(1.0).default(0.88),
});
export type PedestalConfig = z.infer<typeof PedestalConfigSchema>;

export const LabelFinishSchema = z.enum(['matte', 'gloss', 'foil']);
export type LabelFinish = z.infer<typeof LabelFinishSchema>;

export const LabelConfigSchema = z.object({
  text: z.string().max(48).default(''),
  finish: LabelFinishSchema.default('foil'),
  scale: z.number().min(0.25).max(1.5).default(0.85),
  offsetY: z.number().min(-0.35).max(0.35).default(0),
  accentHex: HexColorSchema.default('#D4B47B'),
});
export type LabelConfig = z.infer<typeof LabelConfigSchema>;

export const ExportConfigSchema = z.object({
  width: z.number().int().min(1024).max(3840).default(3840),
  height: z.number().int().min(576).max(2160).default(2160),
  transparentBg: z.boolean().default(false),
  shadowCatcher: z.boolean().default(true),
});
export type ExportConfig = z.infer<typeof ExportConfigSchema>;

export const SceneConfigSchema = z.object({
  version: z.literal(1).default(1),
  title: z.string().min(1).max(100).default('Tumbler Studio — Scene 04'),
  prompt: z
    .string()
    .max(1000)
    .default('Minimalist concrete pedestal, warm gold rim light, matte black finish'),
  pedestal: PedestalConfigSchema,
  camera: CameraRigSchema,
  lighting: LightingConfigSchema,
  materialOverrides: z.array(MaterialOverrideSchema).max(16).default([]),
  label: LabelConfigSchema.optional(),
  export: ExportConfigSchema,
});
export type SceneConfig = z.infer<typeof SceneConfigSchema>;
