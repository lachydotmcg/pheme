import prompts from 'prompts';
import { loadConfig, saveConfig, findFeed } from '../config/store.js';
import { fail, success } from '../cli/ui.js';

/** Delete a feed by id (with confirmation). */
export async function removeCommand(id: string): Promise<void> {
  const config = await loadConfig();
  const feed = findFeed(config, id);
  if (!feed) {
    fail(`No feed with id "${id}". Run \`pheme list\` to see them.`);
  }

  const { ok } = await prompts({
    type: 'confirm',
    name: 'ok',
    message: `Delete feed "${feed!.name}" (${id})?`,
    initial: false,
  });
  if (!ok) return;

  config.feeds = config.feeds.filter((f) => f.id !== id);
  await saveConfig(config);
  success(`Removed "${feed!.name}".`);
}

/** Toggle a feed's enabled flag. */
export async function toggleCommand(id: string, enabled: boolean): Promise<void> {
  const config = await loadConfig();
  const feed = findFeed(config, id);
  if (!feed) {
    fail(`No feed with id "${id}".`);
  }
  feed!.enabled = enabled;
  await saveConfig(config);
  success(`${enabled ? 'Enabled' : 'Disabled'} "${feed!.name}".`);
}
