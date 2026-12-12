import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MenuStep from './MenuStep.jsx';
import { apiFetch } from '../api.js';

vi.mock('../api.js', () => ({ apiFetch: vi.fn() }));

const restaurant = { id: 2, reservation_fee: '10.50' };
const reservation = { id: 7, date: '2026-12-20', time: '19:00:00', party_size: 2 };

beforeEach(() => {
  apiFetch.mockReset();
  apiFetch.mockImplementation(async (path) => {
    if (path.includes('categories')) return [{ id: 1, name: 'Desserts' }];
    if (path.includes('items')) {
      return [
        { id: 1, category_id: 1, name: 'Creme Brulee', price: '120.00', is_available: true },
        { id: 2, category_id: 1, name: 'Sold Out Tart', price: '80.00', is_available: false },
      ];
    }
    return null;
  });
});

describe('MenuStep', () => {
  it('only offers dishes that are available', async () => {
    render(<MenuStep restaurant={restaurant} reservation={reservation} onDone={vi.fn()} />);
    expect(await screen.findByText('Creme Brulee')).toBeInTheDocument();
    expect(screen.queryByText('Sold Out Tart')).not.toBeInTheDocument();
  });

  it('adds the dishes and the reservation fee into the estimated total', async () => {
    const user = userEvent.setup();
    render(<MenuStep restaurant={restaurant} reservation={reservation} onDone={vi.fn()} />);
    await screen.findByText('Creme Brulee');

    const plus = screen.getByRole('button', { name: 'Add one Creme Brulee' });
    await user.click(plus);
    await user.click(plus);

    expect(screen.getByText('R 250.50')).toBeInTheDocument(); // 2 x 120 + 10.50 fee
  });

  it('skips the order request when nothing is chosen', async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    render(<MenuStep restaurant={restaurant} reservation={reservation} onDone={onDone} />);
    await screen.findByText('Creme Brulee');

    await user.click(screen.getByRole('button', { name: /skip pre-order/i }));

    expect(onDone).toHaveBeenCalledWith(null, 10.5);
    expect(apiFetch).not.toHaveBeenCalledWith('/orders/', expect.anything());
  });
});