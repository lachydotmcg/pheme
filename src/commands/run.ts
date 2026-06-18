import ora from 'ora';
import chalk from 'chalk';
import { loadConfig, withEnvOverrides, findFeed } from '../config/store.js';
import { runFeed } from '../core/runner.js';
import { fail, success, warn, info } from '../cli/ui.js';

/**
 * Run one feed (or all feeds) immediately, ignoring the schedule.
 * This is the workhorse for testing and for cron/Task-Scheduler one-shots.
 */
export async function runCommand(
  id: string | undefined,
  opts: { all?: boolean; json?: boolean },
): Promise<void> {
  const config = withEnvOverrides(await loadConfig());

  if (!config.apiKey) {
    fail('No Gemini API key. Run `pheme init` or set GEMINI_API_KEY.');
  }

  let feeds = config.feeds;
  if (!opts.all) {
    if (!id) {
      fail('Specify a feed id, or use --all.  e.g. `pheme run morning-tech-brief`');
    }
    const feed = findFeed(config, id!);
    if (!feed) fail(`No feed with id "${id}". Run \`pheme list\`.`);
    feeds = [feed!];
  }

  if (feeds.length === 0) {
    warn('No feeds to run. Create one with `pheme add`.');
    return;
  }

  const results: object[] = [];

  for (const feed of feeds) {
    if (opts.all && !feed.enabled) {
      if (!opts.json) info(`Skipping disabled feed "${feed.name}".`);
      continue;
    }

    const spinner = opts.json ? null : ora(`Gathering news for ${chalk.bold(feed.name)}…`).start();
    const outcome = await runFeed(feed, config);

    if (outcome.error) {
      spinner?.fail(`${feed.name}: ${outcome.error}`);
      if (opts.json) results.push({ feed: feed.id, error: outcome.error });
      continue;
    }

    spinner?.succeed(`${feed.name}: ${outcome.digest?.stories.length ?? 0} stories gathered`);

    if (opts.json) {
      results.push({ feed: feed.id, name: feed.name, digest: outcome.digest });
    } else {
      for (const d of outcome.deliveries) {
        if (d.ok) success(`${d.target}: ${d.detail}`);
        else warn(`${d.target} failed: ${d.detail}`);
      }
    }
  }

  if (opts.json) {
    process.stdout.write(JSON.stringify(results.length === 1 ? results[0] : results, null, 2) + '\n');
  }
}
