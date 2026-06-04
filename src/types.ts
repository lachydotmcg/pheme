import { z } from 'zod';

/**
 * Where a digest gets delivered. A single feed can fan out to several.
 */
export const DeliverySchema = z.object({
  terminal: z.boolean().default(true),
  file: z
    .object({
      /** Directory digests are written to. `~` is expanded. */
      dir: z.string(),
      /** `md` writes Markdown, `html` writes a styled HTML page. */
      format: z.enum(['md', 'html']).default('md'),
    })
    .optional(),
  email: z
    .object({
      to: z.array(z.string().email()).min(1),
    })
    .optional(),
});
export type Delivery = z.infer<typeof DeliverySchema>;

/**
 * A "feed" is one subscription: a set of topics, a schedule, a tone,
 * and one or more delivery targets. Pheme tracks any number of them.
 */
export const FeedSchema = z.object({
  /** Stable slug used on the CLI, e.g. `world-tech`. */
  id: z.string().regex(/^[a-z0-9-]+$/, 'id must be kebab-case (a-z, 0-9, -)'),
  /** Human-friendly name shown in digests, e.g. "World & Tech". */
  name: z.string().min(1),
  /** Plain-language topics, e.g. ["AI policy", "the Matildas", "ASX 200"]. */
  topics: z.array(z.string().min(1)).min(1),
  /** Cron expression for when the digest runs (local time). */
  cron: z.string().min(1),
  /** Editorial voice handed to Gemini. */
  tone: z
    .enum(['neutral', 'concise', 'analytical', 'casual', 'briefing'])
    .default('briefing'),
  /** Roughly how many stories to include. */
  maxStories: z.number().int().min(1).max(25).default(8),
  /** Restrict to the last N hours of news. */
  lookbackHours: z.number().int().min(1).max(168).default(24),
  /** If set, Gemini flags anything matching these as a priority ALERT. */
  alertKeywords: z.array(z.string()).default([]),
  delivery: DeliverySchema,
  enabled: z.boolean().default(true),
});
export type Feed = z.infer<typeof FeedSchema>;

export const SmtpSchema = z.object({
  host: z.string(),
  port: z.number().int().default(587),
  secure: z.boolean().default(false),
  user: z.string().optional(),
  pass: z.string().optional(),
  from: z.string(),
});
export type Smtp = z.infer<typeof SmtpSchema>;

export const ConfigSchema = z.object({
  /** Schema version, so future migrations are clean. */
  version: z.literal(1).default(1),
  /** Gemini API key from Google AI Studio. */
  apiKey: z.string().optional(),
  /** Default model for all feeds. */
  model: z.string().default('gemini-2.5-flash'),
  smtp: SmtpSchema.optional(),
  feeds: z.array(FeedSchema).default([]),
});
export type Config = z.infer<typeof ConfigSchema>;

/** One story in a generated digest. */
export interface Story {
  headline: string;
  summary: string;
  whyItMatters?: string;
  sources: { title: string; url: string }[];
  isAlert: boolean;
}

/** The full result of running a feed once. */
export interface Digest {
  feedId: string;
  feedName: string;
  generatedAt: string; // ISO timestamp
  intro: string;
  stories: Story[];
  /** Grounding URLs surfaced by Gemini's Google Search tool. */
  groundingUrls: string[];
}
