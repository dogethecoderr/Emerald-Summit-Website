import { describe, expect, test } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SessionExpertsView from '../SessionExperts';
import type { SessionExpert } from '../../../services/sessionRegistration';

const jane: SessionExpert = {
  id: '1', name: 'Jane Doe', photoUrl: 'https://example.test/jane.jpg', title: 'Robotics Engineer', company: 'Acme',
  expertise: 'Robotics', bio: 'I build warehouse robots.', linkedInUrl: 'https://www.linkedin.com/in/jane',
  tracks: [
    { id: 's1', title: 'CADathon Workshop', discipline: 'techverse' },
    { id: 's2', title: 'Computer Science Exhibits', discipline: 'techverse' },
  ],
};
const sam: SessionExpert = {
  id: '2', name: 'Sam Lee', photoUrl: null, title: 'Designer', company: 'Studio', expertise: null, bio: 'I design.', linkedInUrl: null,
  tracks: [{ id: 's3', title: 'Product Design', discipline: 'imaginex' }],
};

describe('expert cards on a track page', () => {
  test('nothing shows without experts', () => {
    const { container } = render(<MemoryRouter><SessionExpertsView experts={[]} accent="#10b981" /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
  });

  test('each card shows the whole public profile: About, tracks and a LinkedIn icon, with no See more', () => {
    render(<MemoryRouter><SessionExpertsView experts={[jane, sam]} accent="#10b981" /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Experts' })).toBeInTheDocument();
    expect(screen.getByText('Robotics Engineer')).toBeInTheDocument();
    expect(screen.getByText('Acme')).toBeInTheDocument();
    expect(screen.getByText('Robotics')).toBeInTheDocument();
    expect(screen.getByText('SL')).toBeInTheDocument(); // no photo: initials
    expect(screen.getByText('I build warehouse robots.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /See more/ })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();

    const janeCard = screen.getByText('Jane Doe').closest('li')!;
    expect(within(janeCard).getByRole('link', { name: 'Jane Doe on LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/jane');
    // Every track they serve in, each linking to its page.
    expect(within(janeCard).getByText('Serving as an expert in')).toBeInTheDocument();
    expect(within(janeCard).getByRole('link', { name: /CADathon Workshop/ })).toHaveAttribute('href', '/sessions/s1');
    expect(within(janeCard).getByRole('link', { name: /Computer Science Exhibits/ })).toHaveAttribute('href', '/sessions/s2');
  });

  test('no LinkedIn icon when the expert keeps it private', () => {
    render(<MemoryRouter><SessionExpertsView experts={[sam]} accent="#10b981" /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Expert' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Product Design/ })).toHaveAttribute('href', '/sessions/s3');
    expect(screen.queryByRole('link', { name: /LinkedIn/ })).not.toBeInTheDocument();
  });
});
