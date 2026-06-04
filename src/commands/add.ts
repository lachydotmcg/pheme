import prompts from 'prompts';
import chalk from 'chalk';
import { loadConfig, saveConfig, findFeed } from '../config/store.js';
import { FeedSchema, Feed } from '../types.js';
import { fail, success, info, timeToCron, describeCron } from '../cli/ui.js';

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/** Interactive wizard to create a new feed (a scheduled news subscription). */
export async function addCommand(): Promise<void> {
  const config = await loadConfig();
  console.log(chalk.bold.cyan('\n➕  Create a new feed\n'));

  const answers = await prompts([
    {
      type: 'text',
      name: 'name',
      message: 'Feed name (e.g. "Morning Tech Brief")',
      validate: (v: string) => (v.trim() ? true : 'Required'),
    },
    {
      type: 'list',
      name: 'topics',
      message: 'Topics to track (comma-separated)',
      separator: ',',
      validate: (v: string) => (v.trim() ? true : 'Add at least one topic'),
    },
    {
      type: 'text',
      name: 'time',
      message: 'Delivery time each day (24h HH:MM)',
      initial: '07:00',
      validate: (v: string) => (timeToCron(v) ? true : 'Use HH:MM, e.g. 07:30'),
    },
    {
      type: 'select',
      name: 'tone',
      message: 'Editorial tone',
      choices: [
        { title: 'Briefing — crisp morning intel', value: 'briefing' },
        { title: 'Concise — just the facts, short', value: 'concise' },
        { title: 'Analytical — adds context & trends', value: 'analytical' },
        { title: 'Neutral — wire-service style', value: 'neutral' },
        { title: 'Casual — friendly and conversational', value: 'casual' },
      ],
      initial: 0,
    },
    {
      type: 'number',
      name: 'maxStories',
      message: 'Max stories per digest',
      initial: 8,
      min: 1,
      max: 25,
    },
    {
      type: 'number',
      name: 'lookbackHours',
      message: 'How many hours back to look',
      initial: 24,
      min: 1,
      max: 168,
    },
    {
      type: 'list',
      name: 'alertKeywords',
      message: 'Alert keywords (comma-separated, optional)',
      separator: ',',
    },
  ]);

  if (!answers.name) return; // cancelled

  // Delivery targets (multiselect).
  const { targets } = await prompts({
    type: 'multiselect',
    name: 'targets',
    message: 'Where should this be delivered?',
    choices: [
      { title: 'Terminal', value: 'terminal', selected: true },
      { title: 'File (Markdown/HTML)', value: 'file' },
      { title: 'Email', value: 'email' },
    ],
    hint: 'Space to toggle, Enter to confirm',
  });
  const chosen: string[] = targets ?? ['terminal'];

  const delivery: Feed['delivery'] = { terminal: chosen.includes('terminal') };

  if (chosen.includes('file')) {
    const fileAns = await prompts([
      { type: 'text', name: 'dir', message: 'Output folder', initial: '~/pheme-digests' },
      {
        type: 'select',
        name: 'format',
        message: 'File format',
        choices: [
          { title: 'Markdown (.md)', value: 'md' },
          { title: 'HTML (.html)', value: 'html' },
        ],
      },
    ]);
    delivery.file = { dir: fileAns.dir || '~/pheme-digests', format: fileAns.format || 'md' };
  }

  if (chosen.includes('email')) {
    const emailAns = await prompts({
      type: 'list',
      name: 'to',
      message: 'Recipient email(s), comma-separated',
      separator: ',',
    });
    const to = (emailAns.to ?? []).map((s: string) => s.trim()).filter(Boolean);
    if (to.length) delivery.email = { to };
    if (!config.smtp) {
      info('Email selected but SMTP is not configured yet — run `pheme init` to set it up.');
    }
  }

  let id = slugify(answers.name);
  // Ensure uniqueness.
  if (findFeed(config, id)) {
    let n = 2;
    while (findFeed(config, `${id}-${n}`)) n++;
    id = `${id}-${n}`;
  }

  const parsed = FeedSchema.safeParse({
    id,
    name: answers.name.trim(),
    topics: (answers.topics ?? []).map((s: string) => s.trim()).filter(Boolean),
    cron: timeToCron(answers.time),
    tone: answers.tone,
    maxStories: answers.maxStories,
    lookbackHours: answers.lookbackHours,
    alertKeywords: (answers.alertKeywords ?? [])
      .map((s: string) => s.trim())
      .filter(Boolean),
    delivery,
    enabled: true,
  });

  if (!parsed.success) {
    fail('Could not create feed: ' + parsed.error.issues.map((i) => i.message).join('; '));
  }

  config.feeds.push(parsed.data);
  await saveConfig(config);

  success(`Created feed "${parsed.data.name}" (${chalk.bold(id)})`);
  info(`Runs ${describeCron(parsed.data.cron)}. Test it now with  ${chalk.bold(`pheme run ${id}`)}`);
}
