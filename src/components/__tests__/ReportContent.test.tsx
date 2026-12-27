import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const state = vi.hoisted(() => ({ on: true, user: 'me' as string | null, submit: vi.fn() }));

vi.mock('../../models/privacy', async (original) => ({
  ...(await original<typeof import('../../models/privacy')>()),
  get CONTENT_REPORTS() { return state.on; },
}));
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ session: state.user ? { user: { id: state.user } } : null }),
}));
vi.mock('../../services/bugReports', async (original) => ({
  ...(await original<typeof import('../../services/bugReports')>()),
  submitContentReport: state.submit,
}));

import ReportContent from '../ReportContent';

const expert = <ReportContent title="Report Jane Doe's profile" name="Jane Doe" target={{ kind: 'expert', id: 'e1' }} ownerId="e1" />;

describe('Report on a profile or project', () => {
  beforeEach(() => {
    state.on = true;
    state.user = 'me';
    state.submit.mockReset().mockResolvedValue(41);
  });

  test('is hidden when off, signed out, or on your own profile', () => {
    for (const set of [() => { state.on = false; }, () => { state.on = true; state.user = null; }, () => { state.user = 'e1'; }]) {
      set();
      const { container, unmount } = render(expert);
      expect(container).toBeEmptyDOMElement();
      unmount();
    }
  });

  test('asks for a reason, sends it, then shows the ticket', async () => {
    render(expert);
    fireEvent.click(screen.getByRole('button', { name: 'Report Jane Doe' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please pick a reason.');
    fireEvent.click(screen.getByLabelText('Something else'));
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please tell us what is wrong.');
    expect(state.submit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Tell us more'), { target: { value: 'Wrong photo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    await screen.findByText(/Report #41/);
    expect(state.submit).toHaveBeenCalledWith({ target: { kind: 'expert', id: 'e1' }, reason: 'other', details: 'Wrong photo', personId: null });
  });

  test('a project report can name a teammate, never yourself', async () => {
    render(
      <ReportContent
        label="Report project or teammate"
        title="Report project or teammate"
        target={{ kind: 'project', id: 's1' }}
        project={{ name: 'Solar Rover', members: [{ id: 'me', name: 'Ada', isOwner: true }, { id: 'u2', name: 'Ben', isOwner: false }] }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Report project or teammate' }));
    expect(screen.getByLabelText('The project, "Solar Rover"')).toBeChecked();
    expect(screen.queryByLabelText('Ada')).toBeNull();
    fireEvent.click(screen.getByLabelText('Ben'));
    fireEvent.click(screen.getByLabelText('Bullying or harassment'));
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    await waitFor(() => expect(state.submit).toHaveBeenCalledWith({ target: { kind: 'project', id: 's1' }, reason: 'bullying', details: '', personId: 'u2' }));
  });

  test('a refusal is shown in words', async () => {
    state.submit.mockRejectedValue(new Error('too_many_reports'));
    render(expert);
    fireEvent.click(screen.getByRole('button', { name: 'Report Jane Doe' }));
    fireEvent.click(screen.getByLabelText('False information'));
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("You've sent a lot of reports");
  });
});
