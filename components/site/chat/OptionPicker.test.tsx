import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { OptionPicker } from '@/components/site/chat/OptionPicker';

describe('OptionPicker', () => {
  const html = renderToStaticMarkup(
    <OptionPicker
      options={[
        { id: 'simple', label: 'Simple' },
        { id: 'hyde', label: 'HyDE', description: 'hypothetical document' },
      ]}
      value="hyde"
      onChange={() => undefined}
      heading="architecture"
      triggerLabel="Choose an architecture"
      hint="shown in the panel"
    />,
  );

  it('starts closed, labelled, and showing the selected id', () => {
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-label="Choose an architecture"');
    expect(html).toMatch(/>hyde<svg/);
  });

  it('renders no panel until opened', () => {
    expect(html).not.toContain('role="listbox"');
    expect(html).not.toContain('shown in the panel');
  });

  it('shows a display label on the trigger when one is given', () => {
    const labelled = renderToStaticMarkup(
      <OptionPicker
        options={[{ id: 'crag', label: 'Corrective' }]}
        value="crag"
        valueLabel="Corrective"
        onChange={() => undefined}
        heading="architecture"
        triggerLabel="Choose an architecture"
      />,
    );
    expect(labelled).toMatch(/>Corrective<svg/);
    expect(labelled).not.toMatch(/>crag<svg/);
  });
});
