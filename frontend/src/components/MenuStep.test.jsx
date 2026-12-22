import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
    if (path === '/orders/') return { id: 5 };
    return null;
  });
});

async function setup() {
  const onDone = vi.fn();
  const user = userEvent.setup();
  render(<MenuStep restaurant={restaurant} reservation={reservation} onDone={onDone} />);
  await screen.findByRole('button', { name: /creme brulee/i });
  return { user, onDone };
}

const addTwo = async (user) => {
  await user.click(screen.getByRole('button', { name: 'Increase quantity' }));
  await user.click(screen.getByRole('button', { name: 'Add to order' }));
};

describe('MenuStep', () => {
  it('only offers dishes that are available', async () => {
    await setup();
    expect(screen.queryByText(/sold out tart/i)).not.toBeInTheDocument();
  });

  it('adds the dishes and the reservation fee into the estimated total', async () => {
    const { user } = await setup();
    await addTwo(user);

    expect(screen.getByText(/creme brulee × 2/i)).toBeInTheDocument();
    expect(screen.getByText('R 250.50')).toBeInTheDocument(); // 2 x 120 + 10.50 fee
  });

  it('removes a line from the order', async () => {
    const { user } = await setup();
    await addTwo(user);
    await user.click(screen.getByRole('button', { name: /remove creme brulee from order/i }));

    expect(screen.queryByText(/creme brulee ×/i)).not.toBeInTheDocument();
    expect(screen.getByText('No dishes added yet.')).toBeInTheDocument();
  });

  it('only enables Continue once something is in the order', async () => {
    const { user } = await setup();
    expect(screen.getByRole('button', { name: /continue to payment/i })).toBeDisabled();
    await addTwo(user);
    expect(screen.getByRole('button', { name: /continue to payment/i })).toBeEnabled();
  });

  it('skips the order request when the customer skips the pre-order', async () => {
    const { user, onDone } = await setup();
    await user.click(screen.getByRole('button', { name: /skip pre-order/i }));

    expect(onDone).toHaveBeenCalledWith(null, 10.5);
    expect(apiFetch).not.toHaveBeenCalledWith('/orders/', expect.anything());
  });

  it('sends ids and quantities, never prices, and passes on the order and estimate', async () => {
    const { user, onDone } = await setup();
    await addTwo(user);
    await user.click(screen.getByRole('button', { name: /continue to payment/i }));

    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ id: 5 }, 250.5));
    expect(apiFetch).toHaveBeenCalledWith('/orders/', {
      method: 'POST',
      body: { reservation_id: 7, items: [{ menu_item_id: 1, quantity: 2 }] },
    });
  });
});