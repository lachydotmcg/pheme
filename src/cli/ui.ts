import chalk from 'chalk';

/** Print an error message and exit with a non-zero code. */
export function fail(message: string): never {
  console.error(`${chalk.red('✗')} ${message}`);
  process.exit(1);
}

export function info(message: string): void {
  console.log(`${chalk.cyan('›')} ${message}`);
}

export function success(message: string): void {
  console.log(`${chalk.green('✓')} ${message}`);
}

export function warn(message: string): void {
  console.log(`${chalk.yellow('!')} ${message}`);
}

/**
 * Human-friendly description of a handful of common cron patterns, so
 * `pheme list` reads nicely without a full cron parser.
 */
export function describeCron(cron: string): string {
  const known: Record<string, string> = {
    '0 7 * * *': 'every day at 7:00 AM',
    '0 8 * * *': 'every day at 8:00 AM',
    '0 9 * * *': 'every day at 9:00 AM',
    '0 18 * * *': 'every day at 6:00 PM',
    '0 7 * * 1-5': 'weekdays at 7:00 AM',
    '0 */6 * * *': 'every 6 hours',
    '0 * * * *': 'every hour',
  };
  if (known[cron]) return known[cron];
  // Fall back to "minute hour" -> "HH:MM daily" for the simple daily case.
  const m = cron.match(/^(\d{1,2}) (\d{1,2}) \* \* \*$/);
  if (m) {
    const hh = String(m[2]).padStart(2, '0');
    const mm = String(m[1]).padStart(2, '0');
    return `every day at ${hh}:${mm}`;
  }
  return cron;
}

/** Turn a HH:MM 24h time string into a daily cron expression. */
export function timeToCron(time: string): string | null {
  const m = time.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${min} ${h} * * *`;
}
