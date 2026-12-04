import { z } from 'zod';
import {
  CameraRigSchema,
  HexColorSchema,
  LightingConfigSchema,
  SceneConfigSchema,
} from './sceneSchema.js';

export const StageRequestSchema = z.object({
  prompt: z.string().min(1).max(1000),
  brandPalette: z.array(HexColorSchema).max(6).default([]),
  slots: z.array(z.string().min(1).max(80)).max(32).default(['Body', 'Accent Rim', 'Lid', 'Base']),
  baseConfig: SceneConfigSchema.optional(),
});
export type StageRequest = z.infer<typeof StageRequestSchema>;

export const StageResponseSchema = z.object({
  config: SceneConfigSchema,
  source: z.enum(['llm', 'fallback']),
  notes: z.string(),
  durationMs: z.number().nonnegative(),
});
export type StageResponse = z.infer<typeof StageResponseSchema>;

export const VariationBatchRequestSchema = z.object({
  prompt: z.string().max(1000).default(''),
  brandPalette: z.array(HexColorSchema).max(6).default([]),
  slots: z.array(z.string().min(1).max(80)).max(32).default(['Body', 'Accent Rim', 'Lid', 'Base']),
  assetId: z.string().min(1).max(80).default('starter-tumbler'),
  baseConfig: SceneConfigSchema.optional(),
});
export type VariationBatchRequest = z.infer<typeof VariationBatchRequestSchema>;

export const JobStatusSchema = z.enum(['queued', 'staging', 'rendering', 'done', 'failed', 'cancelled']);
export type JobStatus = z.infer<typeof JobStatusSchema>;

export const JobTypeSchema = z.enum(['variation', 'watch_render', 'export_4k']);
export type JobType = z.infer<typeof JobTypeSchema>;

export const JobRecordSchema = z.object({
  id: z.string(),
  batchId: z.string().nullable(),
  type: JobTypeSchema,
  status: JobStatusSchema,
  progress: z.number().int().min(0).max(100),
  assetId: z.string(),
  variationIndex: z.number().int().min(0).max(16).nullable(),
  label: z.string().optional(),
  config: SceneConfigSchema.nullable(),
  renderId: z.string().nullable(),
  error: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type JobRecord = z.infer<typeof JobRecordSchema>;

export const AssetRecordSchema = z.object({
  id: z.string(),
  originalName: z.string(),
  format: z.enum(['glb', 'obj', 'zip', 'starter']),
  sizeBytes: z.number().int().nonnegative(),
  slots: z.array(z.string()),
  source: z.enum(['upload', 'watch', 'starter']),
  fileUrl: z.string().nullable(),
  sha256: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type AssetRecord = z.infer<typeof AssetRecordSchema>;

export const CritiqueMetricsSchema = z.object({
  clippedEdges: z.array(z.enum(['top', 'bottom', 'left', 'right'])),
  fillRatio: z.number().min(0).max(1),
  medianLuminance: z.number().min(0).max(1),
  highlightClipRatio: z.number().min(0).max(1),
});
export type CritiqueMetrics = z.infer<typeof CritiqueMetricsSchema>;

export const CritiqueResultSchema = z.object({
  issues: z.array(z.string()),
  summary: z.string(),
  source: z.enum(['deterministic', 'vision+deterministic']),
  suggestedPatch: z
    .object({
      camera: CameraRigSchema.partial().optional(),
      lighting: LightingConfigSchema.partial().optional(),
    })
    .optional(),
});
export type CritiqueResult = z.infer<typeof CritiqueResultSchema>;

export const CritiqueRequestSchema = z.object({
  config: SceneConfigSchema,
  metrics: CritiqueMetricsSchema,
  previewDataUrl: z.string().max(4_000_000).optional(),
});
export type CritiqueRequest = z.infer<typeof CritiqueRequestSchema>;

export const RenderRecordSchema = z.object({
  id: z.string(),
  jobId: z.string().nullable(),
  assetId: z.string(),
  filename: z.string(),
  url: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  transparent: z.boolean(),
  config: SceneConfigSchema,
  critique: CritiqueResultSchema.nullable(),
  source: z.enum(['export', 'variation', 'watch']),
  createdAt: z.string(),
});
export type RenderRecord = z.infer<typeof RenderRecordSchema>;

export const ProviderSettingsSchema = z.object({
  baseUrl: z.string().url().default('http://127.0.0.1:31415/v1'),
  apiKey: z.string().max(500).default('no-key-required'),
  model: z.string().min(1).max(120).default('auto'),
  visionModel: z.string().max(120).default(''),
});
export type ProviderSettings = z.infer<typeof ProviderSettingsSchema>;

export const ProviderSettingsPublicSchema = ProviderSettingsSchema.extend({
  hasApiKey: z.boolean(),
  apiKeyMasked: z.string(),
});
export type ProviderSettingsPublic = z.infer<typeof ProviderSettingsPublicSchema>;

export const WsServerEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('job:updated'), job: JobRecordSchema }),
  z.object({ type: z.literal('watch:new_asset'), asset: AssetRecordSchema, job: JobRecordSchema }),
  z.object({ type: z.literal('render:created'), render: RenderRecordSchema }),
  z.object({ type: z.literal('server:pong'), ts: z.number() }),
]);
export type WsServerEvent = z.infer<typeof WsServerEventSchema>;
