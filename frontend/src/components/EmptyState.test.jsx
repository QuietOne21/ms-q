import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmptyState from './EmptyState.jsx';

const show = (props) =>
  render(
    <MemoryRouter>
      <EmptyState {...props} />
    </MemoryRouter>
  );

describe('EmptyState', () => {
  it('shows the message and a link when one is given', () => {
    show({ title: 'No reservations yet', text: 'Book a table.', to: '/', action: 'Browse restaurants' });

    expect(screen.getByText('No reservations yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse restaurants' })).toHaveAttribute('href', '/');
  });

  it('shows no link when there is nothing to do', () => {
    show({ title: 'No restaurants yet' });

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});