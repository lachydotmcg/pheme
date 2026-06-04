import { GoogleGenAI } from '@google/genai';
import { Config, Digest, Feed, Story } from '../types.js';

const TONE_GUIDANCE: Record<Feed['tone'], string> = {
  neutral: 'Write in a neutral, factual wire-service style. No opinion.',
  concise: 'Be ruthlessly concise. One or two tight sentences per story.',
  analytical:
    'Add light analysis: connect each story to wider trends and likely consequences.',
  casual:
    'Use a friendly, conversational voice as if briefing a smart friend over coffee.',
  briefing:
    'Write like a morning intelligence briefing: crisp, scannable, and decision-useful.',
};

/**
 * The model must return strict JSON we can render. We ask via the prompt and
 * parse defensively, because Google Search grounding disables responseSchema.
 */
function buildPrompt(feed: Feed): string {
  const now = new Date();
  const topics = feed.topics.map((t) => `- ${t}`).join('\n');
  const alerts =
    feed.alertKeywords.length > 0
      ? `\nFlag a story with "isAlert": true if it relates to any of these priority watch terms: ${feed.alertKeywords.join(
          ', ',
        )}.`
      : '\nUse "isAlert": true only for genuinely urgent, breaking developments.';

  return `You are Pheme, an AI news editor. Today is ${now.toString()}.

Use Google Search to find REAL, recent news from roughly the last ${feed.lookbackHours} hours about these topics:
${topics}

Select the ${feed.maxStories} most important and genuinely newsworthy stories. Skip duplicates, opinion fluff, and anything older than the window unless it is essential context.

${TONE_GUIDANCE[feed.tone]}
${alerts}

Respond with ONLY a JSON object (no markdown fences, no commentary) in exactly this shape:
{
  "intro": "one or two sentence overview of the day's news for these topics",
  "stories": [
    {
      "headline": "short, specific headline",
      "summary": "2-4 sentence summary of what happened",
      "whyItMatters": "one sentence on significance (optional, omit if obvious)",
      "isAlert": false,
      "sources": [{ "title": "publication name", "url": "https://..." }]
    }
  ]
}

Rules:
- Every story MUST include at least one real source URL you actually found via search.
- Do not invent stories, quotes, or URLs. If you cannot verify something, leave it out.
- Order stories by importance, most important first.
- Keep "headline" under 120 characters.`;
}

/** Strip accidental ```json fences and grab the first JSON object. */
function extractJson(text: string): string {
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    return t.slice(start, end + 1);
  }
  return t;
}

interface RawDigest {
  intro?: string;
  stories?: Array<Partial<Story> & { sources?: unknown }>;
}

function coerceStories(raw: RawDigest['stories']): Story[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((s) => ({
    headline: String(s.headline ?? 'Untitled').trim(),
    summary: String(s.summary ?? '').trim(),
    whyItMatters: s.whyItMatters ? String(s.whyItMatters).trim() : undefined,
    isAlert: Boolean(s.isAlert),
    sources: Array.isArray(s.sources)
      ? (s.sources as Array<Record<string, unknown>>)
          .filter((x) => x && typeof x.url === 'string')
          .map((x) => ({
            title: String(x.title ?? 'source'),
            url: String(x.url),
          }))
      : [],
  }));
}

export class GeminiClient {
  private ai: GoogleGenAI;
  private model: string;

  constructor(config: Config) {
    if (!config.apiKey) {
      throw new Error(
        'No Gemini API key set. Run `pheme init` or set GEMINI_API_KEY.\n' +
          'Get one free at https://aistudio.google.com/apikey',
      );
    }
    this.ai = new GoogleGenAI({ apiKey: config.apiKey });
    this.model = config.model;
  }

  /** Generate one digest for a feed, grounded in live Google Search results. */
  async generateDigest(feed: Feed): Promise<Digest> {
    const response = await this.ai.models.generateContent({
      model: this.model,
      contents: buildPrompt(feed),
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.3,
      },
    });

    const text = response.text ?? '';
    if (!text) {
      throw new Error('Gemini returned an empty response.');
    }

    let parsed: RawDigest;
    try {
      parsed = JSON.parse(extractJson(text));
    } catch {
      throw new Error(
        'Gemini did not return valid JSON. Raw response:\n' + text.slice(0, 500),
      );
    }

    // Pull grounding URLs from the response metadata for an extra source trail.
    const groundingUrls = new Set<string>();
    const chunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    for (const c of chunks) {
      const uri = c.web?.uri;
      if (uri) groundingUrls.add(uri);
    }

    return {
      feedId: feed.id,
      feedName: feed.name,
      generatedAt: new Date().toISOString(),
      intro: String(parsed.intro ?? '').trim(),
      stories: coerceStories(parsed.stories),
      groundingUrls: [...groundingUrls],
    };
  }

  /** Lightweight call used by `pheme init` to confirm the key works. */
  async verifyKey(): Promise<boolean> {
    const res = await this.ai.models.generateContent({
      model: this.model,
      contents: 'Reply with the single word: ok',
    });
    return Boolean(res.text);
  }
}
