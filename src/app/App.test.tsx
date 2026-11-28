import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEMO_PHRASE } from '../lib/constants';
import { STRINGS } from '../lib/strings';
import { App } from './App';

describe('Bolo App prototype flow', () => {
  it('renders seed messages on load', () => {
    render(<App />);
    const seed1 = document.querySelector('[data-testid="message-seed-1"] p');
    expect(seed1?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Kal milte hain?');

    const seed2 = document.querySelector('[data-testid="message-seed-2"] p');
    expect(seed2?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Haan, shaam 5 baje theek rahega. Thanks yaar!'
    );
  });

  it('shows review card with urgent suggestion when demo phrase is used', () => {
    render(<App />);

    const demoBtn = screen.getByRole('button', { name: STRINGS['demo.button'] });
    fireEvent.click(demoBtn);

    expect(screen.getByRole('heading', { name: STRINGS['review.title'] })).toBeInTheDocument();

    const textarea = screen.getByRole('textbox');
    expect((textarea as HTMLTextAreaElement).value).toBe(DEMO_PHRASE);

    const urgentRadio = screen.getByRole('radio', { name: 'Urgent' });
    expect(urgentRadio).toHaveAttribute('aria-checked', 'true');
  });

  it('allows tone override and sends the message', async () => {
    // Stub speechSynthesis so the speak adapter doesn't throw in jsdom
    const cancelMock = vi.fn();
    const speakMock = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      writable: true,
      value: { cancel: cancelMock, speak: speakMock },
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      writable: true,
      value: class {
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        lang = '';
        rate = 1;
        pitch = 1;
        volume = 1;
        constructor(public text: string) {
          // Immediately fire onend so synthesize promise resolves
          Promise.resolve().then(() => this.onend?.());
        }
      },
    });

    render(<App />);

    // Open review card
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: STRINGS['demo.button'] }));
    });

    // Change tone to Warm
    act(() => {
      fireEvent.click(screen.getByRole('radio', { name: 'Warm' }));
    });
    expect(screen.getByRole('radio', { name: 'Warm' })).toHaveAttribute('aria-checked', 'true');

    // Send – async action (synthesize + store update)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: STRINGS['review.send'] }));
    });

    // Wait for the review card to close (state updated after async sendMessage completes)
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: STRINGS['review.title'] })
      ).not.toBeInTheDocument();
    }, { timeout: 3000 });

    // Sent message shows Warm badge
    expect(screen.getAllByText('Warm').length).toBeGreaterThan(0);
  });
});
