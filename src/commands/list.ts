import chalk from 'chalk';
import { loadConfig } from '../config/store.js';
import { describeCron, info } from '../cli/ui.js';

/** Print all configured feeds with their schedule and delivery targets. */
export async function listCommand(): Promise<void> {
  const config = await loadConfig();
  if (config.feeds.length === 0) {
    info('No feeds yet. Create one with  ' + chalk.bold('pheme add'));
    return;
  }

  console.log(chalk.bold(`\n📋  ${config.feeds.length} feed(s)\n`));
  for (const f of config.feeds) {
    const status = f.enabled ? chalk.green('●') : chalk.dim('○ disabled');
    const targets: string[] = [];
    if (f.delivery.terminal) targets.push('terminal');
    if (f.delivery.file) targets.push(`file:${f.delivery.file.format}`);
    if (f.delivery.email) targets.push(`email→${f.delivery.email.to.length}`);

    console.log(`${status} ${chalk.bold(f.name)} ${chalk.dim(`(${f.id})`)}`);
    console.log(`    ${chalk.dim('topics:')}   ${f.topics.join(', ')}`);
    console.log(`    ${chalk.dim('schedule:')} ${describeCron(f.cron)} ${chalk.dim(`[${f.cron}]`)}`);
    console.log(`    ${chalk.dim('tone:')}     ${f.tone}, up to ${f.maxStories} stories, ${f.lookbackHours}h lookback`);
    if (f.alertKeywords.length) {
      console.log(`    ${chalk.dim('alerts:')}   ${chalk.yellow(f.alertKeywords.join(', '))}`);
    }
    console.log(`    ${chalk.dim('deliver:')}  ${targets.join(', ') || 'none'}`);
    console.log('');
  }
}
