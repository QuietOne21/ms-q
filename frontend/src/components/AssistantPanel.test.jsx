import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AssistantPanel from './AssistantPanel.jsx';
import { apiFetch } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

vi.mock('../api.js', () => ({ apiFetch: vi.fn() }));
vi.mock('../AuthContext.jsx', () => ({ useAuth: vi.fn() }));

function setup() {
  const { container } = render(
    <MemoryRouter>
      <AssistantPanel open onClose={vi.fn()} />
    </MemoryRouter>
  );
  return { user: userEvent.setup(), container };
}

async function send(user, text) {
  await user.type(screen.getByLabelText('Message'), text);
  await user.click(screen.getByRole('button', { name: 'Send' }));
}

const reply = (text, actions = []) => ({ reply: text, actions });

beforeEach(() => {
  apiFetch.mockReset();
  useAuth.mockReturnValue({ user: { id: 1, role: 'customer' } });
});

describe('AssistantPanel', () => {
  it('sends message and an empty history on the first turn', async () => {
    apiFetch.mockResolvedValue(reply('Hello'));
    const { user } = setup();
    await send(user, 'hi');

    expect(await screen.findByText('Hello')).toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledWith('/assistant/chat', {
      method: 'POST',
      body: { message: 'hi', history: [] },
    });
  });

  it('sends previous turns as history, never the current message', async () => {
    apiFetch.mockResolvedValueOnce(reply('Hello')).mockResolvedValueOnce(reply('Here is the menu'));
    const { user } = setup();
    await send(user, 'hi');
    await screen.findByText('Hello');
    await send(user, 'menu?');
    await screen.findByText('Here is the menu');

    expect(apiFetch.mock.calls[1][1].body).toEqual({
      message: 'menu?',
      history: [
        { role: 'user', content: 'hi' },
        { role: 'assistant', content: 'Hello' },
      ],
    });
  });

  it('trims long replies to 2000 characters when sending them back as history', async () => {
    apiFetch.mockResolvedValueOnce(reply('x'.repeat(2500))).mockResolvedValueOnce(reply('ok'));
    const { user } = setup();
    await send(user, 'long please');
    await screen.findByText('x'.repeat(2500));
    await send(user, 'thanks');
    await screen.findByText('ok');

    expect(apiFetch.mock.calls[1][1].body.history[1].content).toHaveLength(2000);
  });

  it('shows a Take me there link for a valid navigate action', async () => {
    apiFetch.mockResolvedValue(
      reply('Opening it', [{ type: 'navigate', target: 'restaurant_detail', restaurant_id: 2 }])
    );
    const { user } = setup();
    await send(user, 'show me the restaurant');

    const link = await screen.findByRole('link', { name: /take me there/i });
    expect(link).toHaveAttribute('href', '/restaurants/2');
  });

  it('shows no link for an unknown target', async () => {
    apiFetch.mockResolvedValue(reply('Sure', [{ type: 'navigate', target: 'evil' }]));
    const { user } = setup();
    await send(user, 'go somewhere');

    await screen.findByText('Sure');
    expect(screen.queryByRole('link', { name: /take me there/i })).not.toBeInTheDocument();
  });

  it('shows the reply as plain text, never as HTML', async () => {
    const hostile = '<img src=x onerror=alert(1)>';
    apiFetch.mockResolvedValue(reply(hostile));
    const { user, container } = setup();
    await send(user, 'hi');

    expect(await screen.findByText(hostile)).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });

  it('puts the text back and shows a generic error when sending fails', async () => {
    apiFetch.mockRejectedValue(Object.assign(new Error('SQL boom'), { status: 500 }));
    const { user } = setup();
    await send(user, 'hi');

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.queryByText(/SQL boom/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Message')).toHaveValue('hi');
  });

  it('asks a logged-out visitor to log in instead of showing the chat', () => {
    useAuth.mockReturnValue({ user: null });
    setup();

    expect(screen.getByText(/log in to use the assistant/i)).toBeInTheDocument();
    expect(screen.queryByLabelText('Message')).not.toBeInTheDocument();
  });
});