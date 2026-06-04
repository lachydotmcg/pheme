import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { mkdir, readFile, writeFile, chmod } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { Config, ConfigSchema } from '../types.js';

/**
 * Pheme stores its config under ~/.pheme/config.json by default.
 * Override with PHEME_HOME (useful for tests, Docker, or multiple profiles).
 */
export function phemeHome(): string {
  return process.env.PHEME_HOME
    ? resolve(process.env.PHEME_HOME)
    : join(homedir(), '.pheme');
}

export function configPath(): string {
  return join(phemeHome(), 'config.json');
}

/** Expand a leading `~` to the user's home directory. */
export function expandHome(p: string): string {
  if (p === '~') return homedir();
  if (p.startsWith('~/') || p.startsWith('~\\')) {
    return join(homedir(), p.slice(2));
  }
  return p;
}

const EMPTY: Config = ConfigSchema.parse({});

export async function loadConfig(): Promise<Config> {
  const path = configPath();
  if (!existsSync(path)) return structuredClone(EMPTY);
  try {
    const raw = await readFile(path, 'utf8');
    return ConfigSchema.parse(JSON.parse(raw));
  } catch (err) {
    throw new Error(
      `Could not read config at ${path}: ${(err as Error).message}\n` +
        `Fix the file or delete it and run \`pheme init\` again.`,
    );
  }
}

export async function saveConfig(config: Config): Promise<void> {
  const dir = phemeHome();
  if (!existsSync(dir)) await mkdir(dir, { recursive: true });
  const path = configPath();
  // Validate before writing so we never persist a broken config.
  const clean = ConfigSchema.parse(config);
  await writeFile(path, JSON.stringify(clean, null, 2), 'utf8');
  // Best-effort lock-down: the file can hold an API key & SMTP password.
  try {
    await chmod(path, 0o600);
  } catch {
    /* chmod is a no-op on some Windows setups; ignore. */
  }
}

/**
 * Merge env vars over the saved config. Env always wins so headless/CI
 * deployments can inject secrets without touching the config file.
 */
export function withEnvOverrides(config: Config): Config {
  const merged: Config = structuredClone(config);

  if (process.env.GEMINI_API_KEY) merged.apiKey = process.env.GEMINI_API_KEY;
  if (process.env.PHEME_MODEL) merged.model = process.env.PHEME_MODEL;

  if (process.env.SMTP_HOST) {
    merged.smtp = {
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587,
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER || merged.smtp?.user,
      pass: process.env.SMTP_PASS || merged.smtp?.pass,
      from: process.env.SMTP_FROM || merged.smtp?.from || '',
    };
  }

  return merged;
}

export function findFeed(config: Config, id: string) {
  return config.feeds.find((f) => f.id === id);
}
