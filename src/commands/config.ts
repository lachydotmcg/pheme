import chalk from 'chalk';
import { loadConfig, configPath } from '../config/store.js';
import { info } from '../cli/ui.js';

/** Show the current config with secrets masked. */
export async function configCommand(): Promise<void> {
  const config = await loadConfig();
  const mask = (s?: string) =>
    s ? s.slice(0, 4) + '••••' + s.slice(-4) : chalk.dim('(not set)');

  console.log(chalk.bold('\n⚙️   Pheme configuration\n'));
  console.log(`  ${chalk.dim('file:')}    ${configPath()}`);
  console.log(`  ${chalk.dim('apiKey:')}  ${mask(config.apiKey)}`);
  console.log(`  ${chalk.dim('model:')}   ${config.model}`);
  if (config.smtp) {
    console.log(`  ${chalk.dim('smtp:')}    ${config.smtp.host}:${config.smtp.port} as ${config.smtp.from}`);
  } else {
    console.log(`  ${chalk.dim('smtp:')}    ${chalk.dim('(not configured)')}`);
  }
  console.log(`  ${chalk.dim('feeds:')}   ${config.feeds.length}`);
  console.log('');
  info('Edit interactively with  ' + chalk.bold('pheme init'));
}
