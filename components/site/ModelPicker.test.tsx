import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { OptionPicker } from '@/components/site/chat/OptionPicker';
import { ModelPicker } from '@/components/site/ModelPicker';

type PickerProps = ComponentProps<typeof OptionPicker>;

function pickerProps(props: ComponentProps<typeof ModelPicker>): PickerProps {
  return ModelPicker(props).props;
}

describe('ModelPicker', () => {
  it('shows twin-llm as under construction until the twin is available', () => {
    const { options } = pickerProps({
      value: 'auto',
      onChange: () => undefined,
      twinAvailable: false,
    });
    expect(options).toEqual([
      { id: 'auto', label: 'Auto' },
      {
        id: 'twin-llm',
        label: 'twin-llm',
        description: 'under construction',
        disabled: true,
      },
    ]);
  });

  it('enables twin-llm once the twin is available', () => {
    const { options } = pickerProps({
      value: 'auto',
      onChange: () => undefined,
      twinAvailable: true,
    });
    expect(options[1]).toEqual({ id: 'twin-llm', label: 'twin-llm' });
  });

  it('maps between the chat model choice and the picker id', () => {
    const onChange = vi.fn();
    const props = pickerProps({ value: 'twin', onChange, twinAvailable: true });
    expect(props.value).toBe('twin-llm');
    props.onChange('twin-llm');
    props.onChange('auto');
    expect(onChange.mock.calls).toEqual([['twin'], ['auto']]);
  });

  it('carries the twin-llm hint into the panel', () => {
    const props = pickerProps({
      value: 'auto',
      onChange: () => undefined,
      twinAvailable: false,
    });
    expect(props.hint).toContain('tuned on my own writing');
  });
});
