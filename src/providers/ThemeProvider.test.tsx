import { Component, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider, useTheme } from '@/providers/ThemeProvider';

const STORAGE_KEY = 'crm-theme';

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <span data-testid="boundary-failed" /> : this.props.children;
  }
}

function Consumer() {
  const { theme, toggleTheme, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme">{theme}</span>
      <button onClick={toggleTheme}>toggle</button>
      <button onClick={() => setTheme('dark')}>make-dark</button>
    </div>
  );
}

function renderTheme() {
  render(
    <ThemeProvider>
      <Consumer />
    </ThemeProvider>,
  );
}

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ThemeProvider', () => {
  it('follows the system preference when nothing is stored', () => {
    stubMatchMedia(true);
    renderTheme();

    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('dark');
  });

  it('defaults to light when the system does not prefer dark', () => {
    stubMatchMedia(false);
    renderTheme();

    expect(screen.getByTestId('theme')).toHaveTextContent('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('prefers a stored theme over the system preference', () => {
    localStorage.setItem(STORAGE_KEY, 'light');
    stubMatchMedia(true);
    renderTheme();

    expect(screen.getByTestId('theme')).toHaveTextContent('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('toggles the theme, updates the root class and persists the choice', async () => {
    const user = userEvent.setup();
    stubMatchMedia(false);
    renderTheme();

    await user.click(screen.getByRole('button', { name: 'toggle' }));

    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'toggle' }));
    expect(screen.getByTestId('theme')).toHaveTextContent('light');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('light');
  });

  it('applies an explicit theme via setTheme', async () => {
    const user = userEvent.setup();
    stubMatchMedia(false);
    renderTheme();

    await user.click(screen.getByRole('button', { name: 'make-dark' }));

    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('dark');
  });

  it('throws when useTheme is used outside the provider', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    stubMatchMedia(false);

    render(
      <Boundary>
        <Consumer />
      </Boundary>,
    );

    expect(screen.getByTestId('boundary-failed')).toBeInTheDocument();
    errorSpy.mockRestore();
  });
});
