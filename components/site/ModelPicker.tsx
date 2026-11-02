import {
  OptionPicker,
  type PickerOption,
} from '@/components/site/chat/OptionPicker';
import type { ChatModelChoice } from '@/lib/chat/schema';

const TWIN_ID = 'twin-llm';

const HINT =
  'twin-llm is a small model tuned on my own writing. Slower, but mine.';

interface ModelPickerProps {
  value: ChatModelChoice;
  onChange: (value: ChatModelChoice) => void;
  twinAvailable: boolean;
}

export function ModelPicker({
  value,
  onChange,
  twinAvailable,
}: ModelPickerProps) {
  const options: PickerOption[] = [
    { id: 'auto', label: 'Auto' },
    twinAvailable
      ? { id: TWIN_ID, label: 'twin-llm' }
      : {
          id: TWIN_ID,
          label: 'twin-llm',
          description: 'under construction',
          disabled: true,
        },
  ];

  return (
    <OptionPicker
      options={options}
      value={value === 'twin' ? TWIN_ID : 'auto'}
      onChange={(id) => onChange(id === TWIN_ID ? 'twin' : 'auto')}
      heading="model"
      triggerLabel="Choose which model answers"
      hint={HINT}
    />
  );
}
