import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';

import { RoutineFolderNameModal } from '@/components/workout/RoutineFolderNameModal';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    onClose,
    title,
    footer,
    children,
  }: {
    visible: boolean;
    onClose: () => void;
    title: string;
    footer?: ReactNode;
    children: ReactNode;
  }) =>
    visible ? (
      <div data-testid="bottom-sheet">
        <h1>{title}</h1>
        <button onClick={onClose}>close-modal</button>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({
    visible,
    onClose,
    onConfirm,
  }: {
    visible: boolean;
    onClose: () => void;
    onConfirm: () => void;
  }) =>
    visible ? (
      <div>
        <button onClick={onConfirm}>discard-confirm</button>
        <button onClick={onClose}>discard-cancel</button>
      </div>
    ) : null,
}));
jest.mock('@/components/theme/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
    error,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    error?: string;
  }) => (
    <div>
      <label htmlFor="folder-name">{label}</label>
      <input
        id="folder-name"
        value={value}
        onChange={(event) => onChangeText(event.target.value)}
      />
      {error ? <p>{error}</p> : null}
    </div>
  ),
}));
jest.mock('@/components/theme/FormFooter', () => ({
  FormFooter: ({
    label,
    onPress,
    disabled,
    testID,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button onClick={onPress} disabled={disabled} data-testid={testID}>
      {label}
    </button>
  ),
}));

function renderModal(overrides: Partial<ComponentProps<typeof RoutineFolderNameModal>> = {}) {
  const onSave = jest.fn(async () => true);
  const onClose = jest.fn();
  const props: ComponentProps<typeof RoutineFolderNameModal> = {
    visible: true,
    mode: 'create',
    initialName: '',
    onClose,
    onSave,
    ...overrides,
  };
  const result = render(<RoutineFolderNameModal {...props} />);
  return {
    onSave: props.onSave,
    onClose,
    rerender: (next: Partial<typeof props>) =>
      result.rerender(<RoutineFolderNameModal {...props} {...next} />),
  };
}

const input = () => screen.getByLabelText('common.name');
const save = () => screen.getByTestId('folder-name-save');

describe('RoutineFolderNameModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a folder with the trimmed name and closes on success', async () => {
    const { onSave, onClose } = renderModal();

    expect(screen.getByTestId('bottom-sheet')).toBeTruthy();
    expect(screen.getByRole('heading').textContent).toBe('workouts.manageFolderData.createFolder');
    fireEvent.change(input(), { target: { value: '  Winter volume  ' } });
    await act(async () => {
      fireEvent.click(save());
    });

    expect(onSave).toHaveBeenCalledWith('Winter volume');
    expect(onClose).toHaveBeenCalled();
  });

  it('requires a name and stays open when saving fails', async () => {
    const { onSave, onClose } = renderModal({
      onSave: jest.fn(async () => false),
    });

    fireEvent.click(save());
    expect(screen.getByText('workouts.folders.nameRequired')).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(input(), { target: { value: 'Winter' } });
    expect(screen.queryByText('workouts.folders.nameRequired')).toBeNull();
    await act(async () => {
      fireEvent.click(save());
    });
    expect(onSave).toHaveBeenCalledWith('Winter');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('renames a folder and resets the field when reopened with another name', () => {
    const { rerender } = renderModal({
      mode: 'rename',
      initialName: 'Old name',
    });

    expect(screen.getByRole('heading').textContent).toBe('workouts.manageFolderData.editFolder');
    expect((input() as HTMLInputElement).value).toBe('Old name');
    expect(save().textContent).toBe('common.save');

    rerender({ visible: false });
    rerender({ visible: true, mode: 'rename', initialName: 'New name' });
    expect((input() as HTMLInputElement).value).toBe('New name');
  });

  it('asks before discarding typed changes', () => {
    const { onClose } = renderModal();

    fireEvent.change(input(), { target: { value: 'Typed' } });
    fireEvent.click(screen.getByText('close-modal'));
    expect(screen.getByText('discard-confirm')).toBeTruthy();

    fireEvent.click(screen.getByText('discard-cancel'));
    expect(screen.queryByText('discard-confirm')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('close-modal'));
    fireEvent.click(screen.getByText('discard-confirm'));
    expect(onClose).toHaveBeenCalled();
  });

  it('closes at once when nothing was typed', () => {
    const { onClose } = renderModal();

    fireEvent.click(screen.getByText('close-modal'));
    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByText('discard-confirm')).toBeNull();
  });
});
