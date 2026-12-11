import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const state = vi.hoisted(() => ({ update: vi.fn() }));
vi.mock('../../services/summitContent', () => ({ updateDisciplineTagline: state.update }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import DisciplineDescriptionDialog from '../verse/DisciplineDescriptionDialog';

const dialog = (onClose = vi.fn()) => render(
  <DisciplineDescriptionDialog open disciplineId="techverse" disciplineLabel="TechVerse" description="CS, Robothon, Product Design" onClose={onClose} />,
);

beforeEach(() => {
  vi.clearAllMocks();
  state.update.mockResolvedValue(undefined);
});

describe('discipline description editor', () => {
  test('opens on the current description and saves the new one', async () => {
    const onClose = vi.fn();
    dialog(onClose);
    const box = screen.getByLabelText('Description');
    expect(box).toHaveValue('CS, Robothon, Product Design');
    await userEvent.clear(box);
    await userEvent.type(box, 'CS, Product Design');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith('techverse', 'CS, Product Design');
    expect(onClose).toHaveBeenCalled();
  });

  test('a refused save shows why and stays open', async () => {
    state.update.mockRejectedValue(new Error("You don't have permission to change this discipline."));
    const onClose = vi.fn();
    dialog(onClose);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("You don't have permission to change this discipline.");
    expect(onClose).not.toHaveBeenCalled();
  });
});
