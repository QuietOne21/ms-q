import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PaymentStep from './PaymentStep.jsx';
import { apiFetch } from '../api.js';

vi.mock('../api.js', () => ({ apiFetch: vi.fn() }));

const restaurant = { id: 2, name: 'Vino Santo' };
const reservation = { id: 7, date: '2026-12-20', time: '19:00:00', party_size: 2 };
const paid = { id: 9, amount: '260.50', status: 'successful', payment_reference: 'sim_abc123' };

function setup() {
  render(
    <MemoryRouter>
      <PaymentStep restaurant={restaurant} reservation={reservation} estimate={250.5} />
    </MemoryRouter>
  );
  return userEvent.setup();
}

async function fillCard(user, number = '4242424242424242') {
  await user.type(screen.getByLabelText('Cardholder name'), 'A Customer');
  await user.type(screen.getByLabelText('Card number'), number);
  await user.type(screen.getByLabelText('Expiry (MM/YY)'), '1230');
  await user.type(screen.getByLabelText('CVV'), '123');
}

beforeEach(() => apiFetch.mockReset());

describe('PaymentStep', () => {
  it('blocks an invalid card without calling the backend', async () => {
    const user = setup();
    await fillCard(user, '4242424242424241'); // one digit off
    await user.click(screen.getByRole('button', { name: 'Pay now' }));

    expect(await screen.findByText(/card number is not valid/i)).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('sends only the reservation id and never any card detail', async () => {
    apiFetch.mockResolvedValue(paid);
    const user = setup();
    await fillCard(user);
    await user.click(screen.getByRole('button', { name: 'Pay now' }));

    await screen.findByText('Payment received');
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(apiFetch).toHaveBeenCalledWith('/payments/', {
      method: 'POST',
      body: { reservation_id: 7 },
    });
    expect(JSON.stringify(apiFetch.mock.calls)).not.toContain('4242');
  });

  it('shows the reference number and the amount after payment', async () => {
    apiFetch.mockResolvedValue(paid);
    const user = setup();
    await fillCard(user);
    await user.click(screen.getByRole('button', { name: 'Pay now' }));

    expect(await screen.findByText('sim_abc123')).toBeInTheDocument();
    expect(screen.getByText('R 260.50')).toBeInTheDocument();
  });

  it('keeps the form and offers a retry when the payment is declined', async () => {
    apiFetch.mockRejectedValue(Object.assign(new Error('Payment failed. Please try again.'), { status: 402 }));
    const user = setup();
    await fillCard(user);
    await user.click(screen.getByRole('button', { name: 'Pay now' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/go through/i);
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('explains an expired reservation clearly', async () => {
    apiFetch.mockRejectedValue(
      Object.assign(new Error("Cannot pay for a reservation with status 'cancelled'"), { status: 400 })
    );
    const user = setup();
    await fillCard(user);
    await user.click(screen.getByRole('button', { name: 'Pay now' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/expired/i);
  });
});