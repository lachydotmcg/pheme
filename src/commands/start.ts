import { loadConfig, withEnvOverrides } from '../config/store.js';
import { Scheduler } from '../core/scheduler.js';
import { fail } from '../cli/ui.js';

/**
 * Start the always-on scheduler. Blocks the process; intended to run under
 * a process manager (pm2, systemd, Docker, Windows Task Scheduler).
 */
export async function startCommand(): Promise<void> {
  const config = withEnvOverrides(await loadConfig());
  if (!config.apiKey) {
    fail('No Gemini API key. Run `pheme init` or set GEMINI_API_KEY.');
  }
  new Scheduler(config).start();
}
