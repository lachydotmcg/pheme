import chalk from 'chalk';
import { Digest } from '../types.js';

function prettyDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Colourful, scannable output for the terminal. */
export function renderTerminal(digest: Digest): string {
  const lines: string[] = [];
  lines.push('');
  lines.push(chalk.bold.cyan(`📣  ${digest.feedName}`));
  lines.push(chalk.dim(prettyDate(digest.generatedAt)));
  lines.push('');
  if (digest.intro) {
    lines.push(chalk.italic(digest.intro));
    lines.push('');
  }

  digest.stories.forEach((s, i) => {
    const num = chalk.dim(`${String(i + 1).padStart(2, ' ')}.`);
    const flag = s.isAlert ? chalk.bgRed.white.bold(' ALERT ') + ' ' : '';
    lines.push(`${num} ${flag}${chalk.bold(s.headline)}`);
    if (s.summary) lines.push(`    ${s.summary}`);
    if (s.whyItMatters) {
      lines.push(`    ${chalk.yellow('Why it matters:')} ${s.whyItMatters}`);
    }
    for (const src of s.sources) {
      lines.push(`    ${chalk.dim('↳')} ${chalk.blue.underline(src.url)} ${chalk.dim(`(${src.title})`)}`);
    }
    lines.push('');
  });

  if (digest.stories.length === 0) {
    lines.push(chalk.dim('   No stories found in this window.'));
    lines.push('');
  }

  lines.push(chalk.dim('— delivered by Pheme'));
  return lines.join('\n');
}

/** Markdown suitable for files, GitHub, Obsidian, etc. */
export function renderMarkdown(digest: Digest): string {
  const out: string[] = [];
  out.push(`# 📣 ${digest.feedName}`);
  out.push('');
  out.push(`_${prettyDate(digest.generatedAt)}_`);
  out.push('');
  if (digest.intro) {
    out.push(`> ${digest.intro}`);
    out.push('');
  }

  digest.stories.forEach((s, i) => {
    const flag = s.isAlert ? '🚨 **ALERT** — ' : '';
    out.push(`## ${i + 1}. ${flag}${s.headline}`);
    out.push('');
    if (s.summary) out.push(s.summary);
    if (s.whyItMatters) {
      out.push('');
      out.push(`**Why it matters:** ${s.whyItMatters}`);
    }
    if (s.sources.length) {
      out.push('');
      out.push(
        'Sources: ' +
          s.sources.map((src) => `[${src.title}](${src.url})`).join(' · '),
      );
    }
    out.push('');
  });

  if (digest.stories.length === 0) {
    out.push('_No stories found in this window._');
    out.push('');
  }

  out.push('---');
  out.push('');
  out.push('<sub>Delivered by [Pheme](https://github.com/lachydotmcg/pheme)</sub>');
  return out.join('\n');
}

/** Self-contained, inline-styled HTML — good for email and a file you can open. */
export function renderHtml(digest: Digest): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const stories = digest.stories
    .map((s, i) => {
      const alert = s.isAlert
        ? `<span style="background:#dc2626;color:#fff;font-size:11px;font-weight:700;padding:2px 8px;border-radius:4px;letter-spacing:.5px;">ALERT</span> `
        : '';
      const why = s.whyItMatters
        ? `<p style="margin:8px 0 0;color:#92400e;font-size:14px;"><strong>Why it matters:</strong> ${esc(
            s.whyItMatters,
          )}</p>`
        : '';
      const sources = s.sources.length
        ? `<p style="margin:10px 0 0;font-size:13px;">${s.sources
            .map(
              (src) =>
                `<a href="${esc(src.url)}" style="color:#2563eb;text-decoration:none;">${esc(
                  src.title,
                )}</a>`,
            )
            .join(' &middot; ')}</p>`
        : '';
      return `
      <tr><td style="padding:20px 0;border-bottom:1px solid #e5e7eb;">
        <h2 style="margin:0 0 6px;font-size:18px;color:#111827;">${i + 1}. ${alert}${esc(
          s.headline,
        )}</h2>
        <p style="margin:0;color:#374151;font-size:15px;line-height:1.55;">${esc(s.summary)}</p>
        ${why}
        ${sources}
      </td></tr>`;
    })
    .join('');

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f3f4f6;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;padding:32px;">
        <tr><td>
          <p style="margin:0;font-size:13px;color:#6b7280;letter-spacing:1px;text-transform:uppercase;">📣 Pheme Digest</p>
          <h1 style="margin:4px 0 2px;font-size:24px;color:#111827;">${esc(digest.feedName)}</h1>
          <p style="margin:0 0 16px;color:#6b7280;font-size:13px;">${esc(
            prettyDate(digest.generatedAt),
          )}</p>
          ${
            digest.intro
              ? `<p style="margin:0 0 8px;font-style:italic;color:#374151;font-size:15px;">${esc(
                  digest.intro,
                )}</p>`
              : ''
          }
        </td></tr>
        <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${stories}</table></td></tr>
        <tr><td style="padding-top:20px;color:#9ca3af;font-size:12px;text-align:center;">
          Delivered by <a href="https://github.com/lachydotmcg/pheme" style="color:#6b7280;">Pheme</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

/** Short plain-text alert summary, for subject lines and notifications. */
export function alertHeadlines(digest: Digest): string[] {
  return digest.stories.filter((s) => s.isAlert).map((s) => s.headline);
}
