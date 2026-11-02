import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TwinChat } from '@/components/site/TwinChat';

const STARTERS = [
  "What's the Wumpus paper about?",
  'What RAG systems has Amritesh built?',
  "What's his experience with reinforcement learning?",
  'Why should we interview him?',
  'What is this website built with?',
];

const escapeHtml = (text: string): string => text.replaceAll("'", '&#x27;');

describe('TwinChat empty state', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('renders every starter question as a button', () => {
    const html = renderToStaticMarkup(<TwinChat />);
    for (const question of STARTERS) {
      expect(html).toContain(`>${escapeHtml(question)}</button>`);
    }
  });

  it('shows the model picker closed, with auto selected', () => {
    const html = renderToStaticMarkup(<TwinChat />);
    expect(html).toMatch(
      /aria-expanded="false" aria-label="Choose which model answers"[^>]*>auto<svg/,
    );
    expect(html).not.toContain('role="listbox"');
  });

  it('does not fetch while rendering', () => {
    renderToStaticMarkup(<TwinChat />);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps its empty-state markup', () => {
    expect(renderToStaticMarkup(<TwinChat />)).toMatchSnapshot();
  });
});
