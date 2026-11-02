import { describe, expect, it } from 'vitest';
import { matchMetaIntent, metaAnswer } from '@/lib/rag-lab/meta';
import { catalogFixture } from './fixtures';

describe('matchMetaIntent', () => {
  it.each([
    ['greeting', ['hi', 'Hello!', 'hey there', 'Good morning.']],
    [
      'what_is_this',
      [
        'What is this?',
        "what's this page",
        'What is RAG Lab',
        'what am i looking at',
      ],
    ],
    ['what_can_you_do', ['What can you do?', 'how do I use this', 'help']],
    [
      'which_should_i_pick',
      [
        'Which one should I pick?',
        'which architecture is best',
        'what should I try first',
      ],
    ],
    [
      'what_do_you_know',
      [
        'What do you know?',
        `What${String.fromCodePoint(0x2019)}s in your corpus?`,
        'what can I ask about',
      ],
    ],
  ])('maps phrasings to %s', (intent, questions) => {
    for (const question of questions) {
      expect(matchMetaIntent(question)).toBe(intent);
    }
  });

  it.each([
    'What is the Kepler space telescope?',
    'hi, what is DNA?',
    'What do you know about the immune system?',
    'Which architecture uses a web search?',
    'help me understand gradient descent',
  ])('leaves a corpus question alone: %s', (question) => {
    expect(matchMetaIntent(question)).toBeNull();
  });
});

describe('metaAnswer', () => {
  it("serves the catalog's text for the matched intent", () => {
    expect(metaAnswer('hello', catalogFixture())).toBe(
      'Hello. Pick an architecture.',
    );
  });

  it('falls through when the catalog lacks the intent', () => {
    const catalog = { ...catalogFixture(), meta_answers: {} };
    expect(metaAnswer('hello', catalog)).toBeNull();
  });
});
