import { Cron } from 'croner';
import chalk from 'chalk';
import { Config, Feed } from '../types.js';
import { GeminiClient } from './gemini.js';
import { runFeed } from './runner.js';

function ts(): string {
  return chalk.dim(`[${new Date().toLocaleTimeString()}]`);
}

/**
 * Long-running scheduler. Registers one Cron job per enabled feed and
 * blocks until the process is killed. Designed to be run under a process
 * manager (pm2, systemd, Docker, Task Scheduler) for always-on delivery.
 */
export class Scheduler {
  private jobs: Cron[] = [];

  constructor(private config: Config) {}

  start(): void {
    const enabled = this.config.feeds.filter((f) => f.enabled);

    if (enabled.length === 0) {
      console.log(
        chalk.yellow('No enabled feeds. Add one with `pheme add`, then retry.'),
      );
      return;
    }

    // Reuse one Gemini client across all jobs.
    const gemini = new GeminiClient(this.config);

    for (const feed of enabled) {
      const job = new Cron(feed.cron, { name: feed.id }, () =>
        this.fire(feed, gemini),
      );
      this.jobs.push(job);
      const next = job.nextRun();
      console.log(
        `${chalk.green('✓')} Scheduled ${chalk.bold(feed.name)} ` +
          chalk.dim(`(${feed.cron})`) +
          (next ? chalk.dim(` → next: ${next.toLocaleString()}`) : ''),
      );
    }

    console.log(
      chalk.cyan(`\nPheme is watching ${enabled.length} feed(s). Ctrl+C to stop.\n`),
    );

    const shutdown = () => {
      console.log(chalk.dim('\nStopping scheduler…'));
      this.stop();
      process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }

  private async fire(feed: Feed, gemini: GeminiClient): Promise<void> {
    console.log(`${ts()} Running ${chalk.bold(feed.name)}…`);
    const outcome = await runFeed(feed, this.config, gemini);
    if (outcome.error) {
      console.error(`${ts()} ${chalk.red('✗')} ${feed.name}: ${outcome.error}`);
      return;
    }
    const ok = outcome.deliveries.filter((d) => d.ok).length;
    const failed = outcome.deliveries.filter((d) => !d.ok);
    console.log(
      `${ts()} ${chalk.green('✓')} ${feed.name}: ${outcome.digest?.stories.length ?? 0} stories, ` +
        `${ok} delivery(ies) ok`,
    );
    for (const f of failed) {
      console.error(`${ts()}   ${chalk.red('↳ ' + f.target + ' failed:')} ${f.detail}`);
    }
  }

  stop(): void {
    for (const job of this.jobs) job.stop();
    this.jobs = [];
  }
}
