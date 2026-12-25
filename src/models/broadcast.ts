// A notification an admin sends to everyone, and what it will look like. The
// same rules as the app's lib/models/broadcast.dart; the `broadcast` function
// (app repo) does the real sending.

export type BroadcastChannel = 'email' | 'push' | 'both';

export interface BroadcastDraft {
  channel: BroadcastChannel;
  subject: string;
  html: string;
  pushTitle: string;
  pushBody: string;
}

export interface BroadcastRecord {
  id: string;
  createdAt: string;
  senderName: string | null;
  subject: string | null;
  pushTitle: string | null;
  pushCount: number;
  sent: number;
  /** Not emailed yet; Finish sending picks these up. */
  waiting: number;
  /** Handed over with no clear answer, so they may have gone out. */
  unsure: number;
  failed: number;
}

export interface BroadcastStatus {
  emailCount: number;
  pushEnabled: boolean;
  /** Who gets a push on their phone, and who sees it in the bell. */
  pushCount: number;
  bellCount: number;
  history: BroadcastRecord[];
}

export const hasEmail = (c: BroadcastChannel) => c !== 'push';
export const hasPush = (c: BroadcastChannel) => c !== 'email';

/** Only the parts being sent, as the function takes them. */
export function draftBody(d: BroadcastDraft): Record<string, string> {
  return {
    ...(hasEmail(d.channel) ? { subject: d.subject, html: d.html } : {}),
    ...(hasPush(d.channel) ? { push_title: d.pushTitle, push_body: d.pushBody } : {}),
  };
}

export function recordFrom(row: Record<string, unknown>): BroadcastRecord {
  const text = (v: unknown) => (typeof v === 'string' && v ? v : null);
  return {
    id: String(row.id),
    createdAt: String(row.created_at),
    senderName: text(row.sender_name),
    subject: text(row.subject),
    pushTitle: text(row.push_title),
    pushCount: Number(row.push_count ?? 0),
    sent: Number(row.sent ?? 0),
    waiting: Number(row.waiting ?? 0),
    unsure: Number(row.unsure ?? 0),
    failed: Number(row.failed ?? 0),
  };
}

export const peopleCount = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;

/** "Emailed 99 people. 2 failed." */
export function recordSummary(r: BroadcastRecord): string {
  return [
    r.subject != null && `Emailed ${peopleCount(r.sent)}.`,
    r.pushTitle != null && `Push sent to ${peopleCount(r.pushCount ?? 0)}.`,
    r.waiting > 0 && `${r.waiting} still waiting.`,
    r.failed > 0 && `${r.failed} failed.`,
    r.unsure > 0 && `${r.unsure} may not have arrived.`,
  ].filter(Boolean).join(' ');
}

const UNSUBSCRIBE = /\{\s*unsubscribe\s*\}/gi;

/**
 * The Summit's email design, for the preview. The same text is in the app
 * repo's supabase/functions/_shared/email.ts, which every real email uses.
 */
export const EMAIL_CARD_OPEN = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#EEF5F1">
  <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#16211C;font-size:16px;line-height:1.5;max-width:560px;margin:0 auto;padding:32px 24px;background:#ffffff">
    `;
export const EMAIL_CARD_FOOTER = `
    <p style="margin:32px 0 0;color:#5b6b63;font-size:13px">You're getting this email because you have an Emerald Summit '27 account.<br><a href="{unsubscribe}" style="color:#5b6b63;text-decoration:underline">Unsubscribe</a><br>Emerald High School Academic Foundation<br>4101 Dublin Blvd, Ste F323, Dublin, CA 94568</p>`;
/** For pasted HTML with a link of its own but no address (ADDRESS_FOOTER in the same file). */
export const EMAIL_CARD_ADDRESS = `
    <p style="margin:32px 0 0;color:#5b6b63;font-size:13px">Emerald High School Academic Foundation<br>4101 Dublin Blvd, Ste F323, Dublin, CA 94568</p>`;
export const EMAIL_CARD_CLOSE = `
  </div>
</body></html>`;

/** HTML that is a page of its own keeps its own design. */
const WHOLE_PAGE = /<(!doctype|html|head|body)[\s>]/i;

/** Added to a whole page with no {unsubscribe} link. FOOTER in the app repo's supabase/functions/broadcast/render.ts. */
export const EMAIL_FOOTER =
  `<div style="max-width:560px;margin:0 auto;padding:16px 24px 32px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:13px;line-height:1.5;color:#5b6b63">You're getting this email because you have an Emerald Summit '27 account.<br><a href="{unsubscribe}" style="color:#5b6b63;text-decoration:underline">Unsubscribe</a><br>Emerald High School Academic Foundation<br>4101 Dublin Blvd, Ste F323, Dublin, CA 94568</div>`;

/** Added to a whole page that has its own link but not our address (FOOTER_ADDRESS there). */
export const EMAIL_FOOTER_ADDRESS =
  `<div style="max-width:560px;margin:0 auto;padding:16px 24px 32px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:13px;line-height:1.5;color:#5b6b63">Emerald High School Academic Foundation<br>4101 Dublin Blvd, Ste F323, Dublin, CA 94568</div>`;

const HAS_ADDRESS = /4101\s+dublin\s+bl/i;

/** {first name} and {name}. With no name the placeholder goes, along with the space before it. */
export function fillName(text: string, fullName: string): string {
  const full = fullName.trim().replace(/\s+/g, ' ');
  if (!full) return text.replace(/\s*\{\s*(first\s*)?name\s*\}/gi, '');
  return text
    .replace(/\{\s*first\s*name\s*\}/gi, () => full.split(' ')[0])
    .replace(/\{\s*name\s*\}/gi, () => full);
}

const escapeHtml = (v: string) =>
  v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** The HTML as this person would get it, for the preview: in the Summit's design, unless it is a whole page. */
export function renderEmail(html: string, fullName: string): string {
  const hasLink = html.search(UNSUBSCRIBE) >= 0;
  const hasAddress = HAS_ADDRESS.test(html);
  let out = html;
  if (!WHOLE_PAGE.test(html)) {
    out = EMAIL_CARD_OPEN + html + (!hasLink ? EMAIL_CARD_FOOTER : hasAddress ? '' : EMAIL_CARD_ADDRESS) + EMAIL_CARD_CLOSE;
  } else if (!hasLink || !hasAddress) {
    const end = out.toLowerCase().lastIndexOf('</body>');
    const footer = hasLink ? EMAIL_FOOTER_ADDRESS : EMAIL_FOOTER;
    out = end < 0 ? out + footer : out.slice(0, end) + footer + out.slice(end);
  }
  return fillName(out, escapeHtml(fullName)).replace(UNSUBSCRIBE, '#');
}

/**
 * For the preview's sandboxed frame: links ask for a new window, which the
 * sandbox blocks, so a click can't replace the preview. Goes after the
 * doctype, or the email would be drawn by older layout rules.
 */
export function previewDocument(rendered: string): string {
  const base = '<base target="_blank">';
  const at = /<head(\s[^>]*)?>/i.exec(rendered) ?? /<html(\s[^>]*)?>/i.exec(rendered) ?? /<!doctype[^>]*>/i.exec(rendered);
  if (!at) return `<!doctype html>${base}${rendered}`;
  const end = at.index + at[0].length;
  return rendered.slice(0, end) + base + rendered.slice(end);
}

/** The part of a push a phone shows: the first paragraph, up to 200 characters. */
export function pushPreviewBody(body: string): string {
  const first = body.split(/\n\s*\n/).map((p) => p.trim()).find(Boolean) ?? '';
  // By whole characters, so an emoji is never cut in half.
  const chars = Array.from(first);
  return chars.length > 200 ? `${chars.slice(0, 199).join('').trimEnd()}…` : first;
}

/** What has to be typed out before a send: the subject, or a push's title. */
export const confirmText = (d: BroadcastDraft) => (hasEmail(d.channel) ? d.subject : d.pushTitle);

/** Whether the text was typed out. Capitals, punctuation and emoji don't count; every word does. */
export function typedOut(typed: string, text: string): boolean {
  const words = (v: string) => v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return words(text) ? words(typed) === words(text) : typed.trim() === text.trim();
}

/** What to fix before the preview, or null. */
export function draftProblem(d: BroadcastDraft): string | null {
  if (hasEmail(d.channel)) {
    if (!d.subject) return 'Add a subject.';
    if (!d.html) return 'Paste the email’s HTML.';
    if (!/<[a-z!]/i.test(d.html)) return 'That isn’t HTML. Paste the whole code, tags included.';
  }
  if (hasPush(d.channel)) {
    if (!d.pushTitle) return 'Add a push title.';
    if (!d.pushBody) return 'Add a push message.';
  }
  // A mistyped placeholder, like "{first name" or "{first_name}", would go out as it is.
  const broken = (text: string) => /\{\s*(first|name\b|unsub)/i.test(fillName(text, 'A').replace(UNSUBSCRIBE, ''));
  if (Object.values(draftBody(d)).some(broken)) {
    return 'Check the curly brackets. They should read {first name}, {name} or {unsubscribe}.';
  }
  return null;
}
