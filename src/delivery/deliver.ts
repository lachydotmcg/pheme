import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import nodemailer from 'nodemailer';
import { Config, Digest, Feed } from '../types.js';
import { expandHome } from '../config/store.js';
import {
  alertHeadlines,
  renderHtml,
  renderMarkdown,
  renderTerminal,
} from './render.js';

export interface DeliveryResult {
  target: string;
  ok: boolean;
  detail: string;
}

function slugDate(iso: string): string {
  // 2026-06-04T22:10:00.000Z -> 2026-06-04_2210
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(
    d.getHours(),
  )}${p(d.getMinutes())}`;
}

async function deliverToFile(
  digest: Digest,
  dir: string,
  format: 'md' | 'html',
): Promise<DeliveryResult> {
  const outDir = expandHome(dir);
  if (!existsSync(outDir)) await mkdir(outDir, { recursive: true });
  const name = `${digest.feedId}_${slugDate(digest.generatedAt)}.${format}`;
  const path = join(outDir, name);
  const body = format === 'html' ? renderHtml(digest) : renderMarkdown(digest);
  await writeFile(path, body, 'utf8');
  return { target: 'file', ok: true, detail: path };
}

async function deliverByEmail(
  digest: Digest,
  to: string[],
  config: Config,
): Promise<DeliveryResult> {
  if (!config.smtp?.host) {
    return {
      target: 'email',
      ok: false,
      detail: 'SMTP is not configured. Run `pheme init` or set SMTP_* env vars.',
    };
  }
  const { host, port, secure, user, pass, from } = config.smtp;
  const transport = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user ? { user, pass } : undefined,
  });

  const alerts = alertHeadlines(digest);
  const subject =
    (alerts.length ? `🚨 ${alerts.length} alert(s) · ` : '') +
    `${digest.feedName} — ${new Date(digest.generatedAt).toLocaleDateString()}`;

  await transport.sendMail({
    from,
    to: to.join(', '),
    subject,
    text: renderMarkdown(digest),
    html: renderHtml(digest),
  });
  return { target: 'email', ok: true, detail: `sent to ${to.join(', ')}` };
}

/**
 * Fan a digest out to every configured target for a feed. Failures are
 * captured per-target so one broken channel never blocks the others.
 */
export async function deliver(
  digest: Digest,
  feed: Feed,
  config: Config,
): Promise<DeliveryResult[]> {
  const results: DeliveryResult[] = [];
  const d = feed.delivery;

  if (d.terminal) {
    // eslint-disable-next-line no-console
    console.log(renderTerminal(digest));
    results.push({ target: 'terminal', ok: true, detail: 'printed' });
  }

  if (d.file) {
    try {
      results.push(await deliverToFile(digest, d.file.dir, d.file.format));
    } catch (err) {
      results.push({
        target: 'file',
        ok: false,
        detail: (err as Error).message,
      });
    }
  }

  if (d.email) {
    try {
      results.push(await deliverByEmail(digest, d.email.to, config));
    } catch (err) {
      results.push({
        target: 'email',
        ok: false,
        detail: (err as Error).message,
      });
    }
  }

  return results;
}
