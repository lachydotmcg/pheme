import prompts from 'prompts';
import ora from 'ora';
import chalk from 'chalk';
import { loadConfig, saveConfig, withEnvOverrides, configPath } from '../config/store.js';
import { GeminiClient } from '../core/gemini.js';
import { ConfigSchema } from '../types.js';
import { info, success, warn } from '../cli/ui.js';

/**
 * Interactive first-run setup: capture the Gemini API key, choose a model,
 * and optionally configure SMTP for email delivery. Re-running edits in place.
 */
export async function initCommand(): Promise<void> {
  console.log(chalk.bold.cyan('\n📣  Welcome to Pheme — let’s get you set up.\n'));
  const existing = await loadConfig();

  const { apiKey } = await prompts({
    type: 'password',
    name: 'apiKey',
    message: 'Gemini API key (from https://aistudio.google.com/apikey)',
    initial: existing.apiKey ?? '',
    validate: (v: string) => (v.trim().length > 10 ? true : 'That key looks too short'),
  });
  if (apiKey === undefined) return; // user hit Ctrl+C

  const { model } = await prompts({
    type: 'select',
    name: 'model',
    message: 'Default model',
    choices: [
      { title: 'gemini-2.5-flash  (fast & cheap, recommended)', value: 'gemini-2.5-flash' },
      { title: 'gemini-2.5-pro    (deeper analysis, pricier)', value: 'gemini-2.5-pro' },
      { title: 'gemini-2.0-flash  (legacy, very cheap)', value: 'gemini-2.0-flash' },
    ],
    initial: 0,
  });

  const { wantEmail } = await prompts({
    type: 'confirm',
    name: 'wantEmail',
    message: 'Configure email (SMTP) delivery now? You can do this later.',
    initial: Boolean(existing.smtp),
  });

  let smtp = existing.smtp;
  if (wantEmail) {
    const ans = await prompts([
      { type: 'text', name: 'host', message: 'SMTP host (e.g. smtp.gmail.com)', initial: existing.smtp?.host ?? '' },
      { type: 'number', name: 'port', message: 'SMTP port', initial: existing.smtp?.port ?? 587 },
      { type: 'confirm', name: 'secure', message: 'Use TLS/SSL (true for port 465)?', initial: existing.smtp?.secure ?? false },
      { type: 'text', name: 'user', message: 'SMTP username', initial: existing.smtp?.user ?? '' },
      { type: 'password', name: 'pass', message: 'SMTP password / app password', initial: existing.smtp?.pass ?? '' },
      { type: 'text', name: 'from', message: 'From address', initial: existing.smtp?.from ?? '' },
    ]);
    if (ans.host) {
      smtp = {
        host: ans.host,
        port: ans.port ?? 587,
        secure: Boolean(ans.secure),
        user: ans.user || undefined,
        pass: ans.pass || undefined,
        from: ans.from || ans.user || '',
      };
    }
  }

  const config = ConfigSchema.parse({
    ...existing,
    apiKey: apiKey.trim() || existing.apiKey,
    model,
    smtp,
  });

  // Verify the key against the live API before saving.
  const spinner = ora('Verifying your Gemini API key…').start();
  try {
    const ok = await new GeminiClient(withEnvOverrides(config)).verifyKey();
    if (ok) spinner.succeed('API key works.');
    else spinner.warn('Got an empty response — saving anyway.');
  } catch (err) {
    spinner.fail('Could not verify the key: ' + (err as Error).message);
    warn('Saving your settings anyway — fix the key and re-run `pheme init` if needed.');
  }

  await saveConfig(config);
  success(`Saved config to ${configPath()}`);
  info('Next: add your first feed with  ' + chalk.bold('pheme add'));
}
