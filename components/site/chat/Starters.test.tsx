import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { Starters } from '@/components/site/chat/Starters';

const QUESTIONS = ['How does chunking work?', 'Which retriever is fastest?'];

interface ButtonProps {
  onClick: () => void;
  children: ReactNode;
}

function buttonsOf(tree: ReactElement<{ children: ReactNode }>) {
  const found: ReactElement<ButtonProps>[] = [];
  const walk = (node: ReactNode): void => {
    if (Array.isArray(node)) {
      node.forEach(walk);
    } else if (isValidElement<ButtonProps>(node) && node.type === 'button') {
      found.push(node);
    }
  };
  walk(tree.props.children);
  return found;
}

describe('Starters', () => {
  it('renders one button per question', () => {
    const html = renderToStaticMarkup(
      <Starters questions={QUESTIONS} onPick={() => undefined} />,
    );
    expect(html.match(/<button /g)).toHaveLength(QUESTIONS.length);
    for (const question of QUESTIONS) expect(html).toContain(question);
  });

  it('hands the clicked question and its position to onPick', () => {
    const onPick = vi.fn();
    const tree = Starters({ questions: QUESTIONS, onPick });
    buttonsOf(tree)[1]?.props.onClick();
    expect(onPick).toHaveBeenCalledWith(QUESTIONS[1], 1);
  });

  it('keeps clicks apart when two questions read the same', () => {
    const onPick = vi.fn();
    const repeated = ['Same question?', 'Same question?'];
    const tree = Starters({ questions: repeated, onPick });
    buttonsOf(tree)[1]?.props.onClick();
    expect(onPick).toHaveBeenCalledWith('Same question?', 1);
  });

  it('shows the heading only when one is given', () => {
    const bare = renderToStaticMarkup(
      <Starters questions={QUESTIONS} onPick={() => undefined} />,
    );
    const headed = renderToStaticMarkup(
      <Starters
        questions={QUESTIONS}
        onPick={() => undefined}
        heading="try one"
      />,
    );
    expect(bare).not.toContain('<p');
    expect(headed).toContain('>try one</p>');
  });

  it('adds a tag to a question only when one is given', () => {
    const html = renderToStaticMarkup(
      <Starters
        questions={QUESTIONS}
        tags={['Corrective']}
        onPick={() => undefined}
      />,
    );
    expect(html).toContain('>Corrective</span>How does chunking work?');
    expect(html.match(/<span/g)).toHaveLength(1);
  });
});
