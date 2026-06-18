#!/usr/bin/env node
import 'dotenv/config';
import { Command } from 'commander';
import chalk from 'chalk';
import { initCommand } from './commands/init.js';
import { addCommand } from './commands/add.js';
import { listCommand } from './commands/list.js';
import { removeCommand, toggleCommand } from './commands/remove.js';
import { runCommand } from './commands/run.js';
import { startCommand } from './commands/start.js';
import { configCommand } from './commands/config.js';

const program = new Command();

program
  .name('pheme')
  .description(
    'Pheme — a self-hosted AI news scheduler powered by Google Gemini.\n' +
      'Pick your topics and a time; get a grounded daily digest in your terminal, a file, or your inbox.',
  )
  .version('0.1.0', '-v, --version')
  .configureHelp({ sortSubcommands: true });

program
  .command('init')
  .description('Set up your Gemini API key, model, and (optional) email delivery')
  .action(run(initCommand));

program
  .command('add')
  .description('Create a new feed (topics + schedule + delivery)')
  .action(run(addCommand));

program
  .command('list')
  .alias('ls')
  .description('List all configured feeds')
  .action(run(listCommand));

program
  .command('run [feedId]')
  .description('Generate and deliver a feed right now (ignores the schedule)')
  .option('-a, --all', 'Run every enabled feed')
  .option('-j, --json', 'Output digest as JSON (suppresses spinner and human-readable output)')
  .action(run((id: string | undefined, opts: { all?: boolean; json?: boolean }) => runCommand(id, opts)));

program
  .command('start')
  .description('Start the always-on scheduler (runs feeds at their scheduled times)')
  .action(run(startCommand));

program
  .command('remove <feedId>')
  .alias('rm')
  .description('Delete a feed')
  .action(run((id: string) => removeCommand(id)));

program
  .command('enable <feedId>')
  .description('Enable a feed')
  .action(run((id: string) => toggleCommand(id, true)));

program
  .command('disable <feedId>')
  .description('Disable a feed without deleting it')
  .action(run((id: string) => toggleCommand(id, false)));

program
  .command('config')
  .description('Show current configuration (secrets masked)')
  .action(run(configCommand));

program.addHelpText(
  'after',
  `
${chalk.bold('Examples:')}
  $ pheme init                       ${chalk.dim('# one-time setup')}
  $ pheme add                        ${chalk.dim('# create a feed')}
  $ pheme run morning-brief          ${chalk.dim('# test it immediately')}
  $ pheme start                      ${chalk.dim('# run on schedule, forever')}

${chalk.dim('Docs & issues:')} https://github.com/lachydotmcg/pheme
`,
);

/** Wrap an async action so rejections surface cleanly instead of as traces. */
function run<A extends unknown[]>(fn: (...args: A) => Promise<void>) {
  return async (...args: A) => {
    try {
      await fn(...args);
    } catch (err) {
      console.error(`${chalk.red('✗')} ${(err as Error).message}`);
      process.exit(1);
    }
  };
}

program.parseAsync(process.argv);
