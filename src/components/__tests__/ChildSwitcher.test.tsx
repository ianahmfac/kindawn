import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { TestProviders } from '../../../tests/fixtures/render';

import { ChildSwitcher } from '../ChildSwitcher';

const children = [
  { id: '11111111-1111-7111-8111-111111111111', name: 'Alya' },
  { id: '22222222-2222-7222-8222-222222222222', name: 'Bima' },
];

describe('ChildSwitcher', () => {
  it('shows a single child as static accessible text', async () => {
    const onSelect = jest.fn();
    await render(
      <TestProviders>
        <ChildSwitcher
          childOptions={[children[0]]}
          activeChildId={children[0].id}
          onSelect={onSelect}
          testID="child-switcher"
        />
      </TestProviders>,
    );

    expect(screen.getByLabelText('Anak aktif: Alya')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('opens the sheet and switches the active child with a real selection', async () => {
    const onSelect = jest.fn();
    await render(
      <TestProviders>
        <ChildSwitcher
          childOptions={children}
          activeChildId={children[0].id}
          onSelect={onSelect}
          testID="child-switcher"
        />
      </TestProviders>,
    );

    const trigger = screen.getByRole('button', { name: 'Ganti anak dari Alya' });
    await fireEvent.press(trigger);
    await waitFor(() => expect(screen.getByText('Pilih anak')).toBeTruthy());
    expect(screen.getByLabelText('Pilih Alya')).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('child-switcher-option-22222222-2222-7222-8222-222222222222'),
    );
    expect(onSelect).toHaveBeenCalledWith(children[1].id);
  });

  it('renders nothing when there are no children', async () => {
    await render(
      <TestProviders>
        <ChildSwitcher childOptions={[]} activeChildId={null} onSelect={jest.fn()} />
      </TestProviders>,
    );
    expect(screen.queryByTestId('child-switcher')).toBeNull();
  });
});
