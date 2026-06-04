import { Config, Digest, Feed } from '../types.js';
import { GeminiClient } from './gemini.js';
import { deliver, DeliveryResult } from '../delivery/deliver.js';

export interface RunOutcome {
  feedId: string;
  digest?: Digest;
  deliveries: DeliveryResult[];
  error?: string;
}

/**
 * Run a single feed end-to-end: generate the digest, then deliver it.
 * Errors are returned rather than thrown so the scheduler keeps running
 * even if one feed (or the network) misbehaves.
 */
export async function runFeed(
  feed: Feed,
  config: Config,
  gemini?: GeminiClient,
): Promise<RunOutcome> {
  try {
    const client = gemini ?? new GeminiClient(config);
    const digest = await client.generateDigest(feed);
    const deliveries = await deliver(digest, feed, config);
    return { feedId: feed.id, digest, deliveries };
  } catch (err) {
    return {
      feedId: feed.id,
      deliveries: [],
      error: (err as Error).message,
    };
  }
}
