import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import SendNotificationPage from '../SendNotificationPage';
import { draftProblem, EMAIL_CARD_ADDRESS, EMAIL_CARD_CLOSE, EMAIL_CARD_OPEN, previewDocument, renderEmail, typedOut, type BroadcastDraft } from '../../models/broadcast';

const invoke = vi.hoisted(() => vi.fn());
const role = vi.hoisted(() => ({ value: { ready: true, redirect: null as string | null } }));
vi.mock('../../lib/supabase', () => ({ supabase: { functions: { invoke } } }));
vi.mock('../../components/AppShell', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('../../hooks/useRequireProfile', () => ({ useRequireRole: () => role.value }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ profile: { name: 'Maya Lee' } }) }));

const row = { id: 'x', created_at: '2026-12-24T18:00:00Z', subject: 'Hi', sent: 99, waiting: 0 };
const calls = (mode: string) => invoke.mock.calls.map((c) => c[1].body).filter((b) => b.mode === mode);
let sendAnswer: () => unknown;

beforeEach(() => {
  role.value = { ready: true, redirect: null };
  window.scrollTo = vi.fn() as never;
  sendAnswer = () => ({ data: { ok: true, broadcast: row }, error: null });
  invoke.mockReset().mockImplementation(async (_fn: string, { body }: { body: { mode: string } }) => {
    if (body.mode === 'status') return { data: { ok: true, email_count: 99, push_enabled: false, history: [] }, error: null };
    if (body.mode === 'test') return { data: { ok: true, sent_to: 'maya@x.org' }, error: null };
    return sendAnswer();
  });
});

const open = () => render(<MemoryRouter><SendNotificationPage /></MemoryRouter>);
async function writeEmail() {
  await userEvent.type(await screen.findByLabelText('Email subject'), 'Happy holidays');
  await userEvent.click(screen.getByLabelText('Email HTML'));
  await userEvent.paste('<p>Hi {first name}</p>');
  await userEvent.click(screen.getByRole('button', { name: 'Preview' }));
}
async function confirmSend() {
  await userEvent.click(screen.getByRole('button', { name: 'Send to everyone' }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByRole('button', { name: 'Send' })).toBeDisabled();
  const box = within(dialog).getByRole('textbox', { name: 'Type the subject to confirm' });
  await userEvent.click(box);
  await userEvent.paste('Happy holidays');
  expect(box).toHaveValue('');
  await userEvent.type(box, 'Happy holiday');
  expect(within(dialog).getByRole('button', { name: 'Send' })).toBeDisabled();
  await userEvent.type(box, 's');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Send' }));
}

describe('what the email looks like', () => {
  test('name filled in and escaped, footer inside the body, own link kept', () => {
    expect(renderEmail('<body>{name}</BODY>', '<b> Lee')).toMatch(/^<body>&lt;b&gt; Lee<div.*Unsubscribe<\/a>.*CA 94568<\/div><\/BODY>$/);
    expect(renderEmail('<a href="{unsubscribe}">stop</a>', 'Maya')).toBe(
      `${EMAIL_CARD_OPEN}<a href="#">stop</a>${EMAIL_CARD_ADDRESS}${EMAIL_CARD_CLOSE}`,
    );
  });
  test('our mailing address is always there, and only once', () => {
    for (const html of [
      '<p>Hi</p>',
      '<p><a href="{unsubscribe}">stop</a></p>',
      '<p><a href="{unsubscribe}">stop</a> 4101 DUBLIN BLVD</p>',
      '<html><body>Hi</body></html>',
      '<html><body><a href="{unsubscribe}">stop</a></body></html>',
    ]) expect(renderEmail(html, 'Maya').match(/4101 dublin blvd/gi)).toHaveLength(1);
  });

  test('anything less than a whole page goes in the Summit design, with one Unsubscribe', () => {
    const html = renderEmail('<header>Hi {first name}</header>', 'Maya Lee');
    expect(html.startsWith(`${EMAIL_CARD_OPEN}<header>Hi Maya</header>`)).toBe(true);
    expect(html.match(/Unsubscribe/g)).toHaveLength(1);
    expect(renderEmail('<!doctype html><p>Hi</p>', 'Maya')).not.toContain('#EEF5F1');
  });
  test('the preview keeps the doctype first', () => {
    expect(previewDocument('<!doctype html><p>a')).toBe('<!doctype html><base target="_blank"><p>a');
    expect(previewDocument('<p>a')).toMatch(/^<!doctype html>/);
  });
  test('typing out the subject: every word, not the emoji or punctuation', () => {
    expect(typedOut('happy holidays first name', 'Happy holidays, {first name}! 🎄')).toBe(true);
    expect(typedOut('Can’t wait', "Can't wait")).toBe(true);
    expect(typedOut('Happy', 'Happy holidays')).toBe(false);
    expect(typedOut('', '🎄')).toBe(false);
  });
  test('mistyped placeholders are caught, CSS is not', () => {
    const d: BroadcastDraft = { channel: 'email', subject: 'Hi', html: '<style>.name{margin:0}</style>{first name}', pushTitle: '', pushBody: '' };
    expect(draftProblem(d)).toBeNull();
    expect(draftProblem({ ...d, subject: 'Hi {first name' })).toMatch(/curly brackets/);
    expect(draftProblem({ ...d, html: 'words' })).toMatch(/isn’t HTML/);
  });
});

describe('Send a notification', () => {
  test('someone who is not an admin gets nothing, and nothing is asked of the server', () => {
    role.value = { ready: false, redirect: '/home' };
    open();
    expect(screen.queryByText(/CAUTION/)).toBeNull();
    expect(invoke).not.toHaveBeenCalled();
  });

  test('caution, preview, test, then send', async () => {
    open();
    expect(screen.getByText(/CAUTION: NOTIFICATIONS FROM THIS PAGE CAN BE SENT TO ANYONE/)).toBeInTheDocument();
    await writeEmail();
    const frame = screen.getByTitle('Email preview');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(frame.getAttribute('srcdoc')).toContain('<p>Hi Maya</p>');
    await userEvent.click(screen.getByRole('button', { name: 'Email me a test' }));
    expect(calls('test')).toHaveLength(1);
    expect(calls('send')).toHaveLength(0);
    await confirmSend();
    expect(calls('send')).toEqual([{ mode: 'send', id: expect.any(String), subject: 'Happy holidays', html: '<p>Hi {first name}</p>' }]);
    expect(await screen.findByLabelText('Email subject')).toHaveValue('');
  });

  test('sending again after a lost answer uses the same id', async () => {
    open();
    await writeEmail();
    sendAnswer = () => ({ data: null, error: new Error('network') });
    await confirmSend();
    await userEvent.click(await screen.findByRole('button', { name: 'Back to editing' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Preview' }));
    await confirmSend();
    const [a, b] = calls('send');
    expect(b.id).toBe(a.id);
  });

  test('a push can be seen but not sent while push is off', async () => {
    open();
    await userEvent.click(await screen.findByRole('tab', { name: 'Push' }));
    await userEvent.type(screen.getByLabelText('Push title'), 'The app is here');
    await userEvent.type(screen.getByLabelText('Push message'), 'Get it now');
    expect(within(screen.getByRole('group', { name: 'Push preview' })).getByText('The app is here')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.getByRole('button', { name: 'Send to everyone' })).toBeDisabled();
  });
});
