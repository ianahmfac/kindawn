import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet, Text, View } from 'react-native';

import { TestProviders } from '../../../tests/fixtures/render';
import { useTheme } from '@/design/useTheme';

import { Button } from '../Button';
import { EmptyState } from '../EmptyState';
import { Field } from '../Field';
import { IconButton } from '../IconButton';
import { ListRow } from '../ListRow';
import { PressableScale, pressableFeedbackStyle } from '../PressableScale';
import { Stepper } from '../Stepper';
import { ThemeToggle } from '../ThemeToggle';
import { ToastProvider, useToast } from '../Toast';

function flattenedStyle(style: unknown) {
  return StyleSheet.flatten(style as never) as Record<string, unknown>;
}

function ThemeNameProbe() {
  const { themeName } = useTheme();
  return <Text testID="theme-name">{themeName}</Text>;
}

function ToastTrigger() {
  const { showToast } = useToast();
  return (
    <View>
      <Button
        testID="show-toast"
        label="Simpan"
        onPress={() =>
          showToast({
            message: 'Catatan tersimpan',
            actionLabel: 'Urungkan',
            onAction: () => {
              (globalThis as { __toastUndone?: boolean }).__toastUndone = true;
            },
          })
        }
      />
    </View>
  );
}

describe('shared design primitives', () => {
  it('Button meets minimum targets, disabled and loading states, and accessible names', async () => {
    const onPress = jest.fn();
    const view = await render(
      <TestProviders>
        <Button testID="save-button" label="Simpan" onPress={onPress} />
      </TestProviders>,
    );

    const button = screen.getByTestId('save-button');
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeTruthy();
    expect(flattenedStyle(button.props.style).minHeight as number).toBeGreaterThanOrEqual(48);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);

    await view.rerender(
      <TestProviders>
        <Button testID="save-button" label="Simpan" onPress={onPress} disabled />
      </TestProviders>,
    );
    expect(screen.getByRole('button', { name: 'Simpan' }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(screen.getByTestId('save-button'));
    expect(onPress).toHaveBeenCalledTimes(1);

    await view.rerender(
      <TestProviders>
        <Button testID="save-button" label="Simpan" onPress={onPress} loading />
      </TestProviders>,
    );
    expect(screen.getByRole('button', { name: 'Simpan' }).props.accessibilityState).toMatchObject({
      busy: true,
    });
    await view.unmount();

    await render(
      <TestProviders initialMode="night">
        <Button testID="night-button" label="Simpan" onPress={onPress} />
      </TestProviders>,
    );
    expect(
      flattenedStyle(screen.getByTestId('night-button').props.style).minHeight as number,
    ).toBeGreaterThanOrEqual(64);
  });

  it('PressableScale defines a real pressed state', async () => {
    const onPress = jest.fn();
    expect(pressableFeedbackStyle(true, false)).toEqual({
      opacity: 0.92,
      transform: [{ scale: 0.98 }],
    });
    expect(pressableFeedbackStyle(true, true)).toBeNull();
    expect(pressableFeedbackStyle(false, false)).toBeNull();

    await render(
      <TestProviders>
        <PressableScale testID="pressable" onPress={onPress} style={{ minHeight: 48 }}>
          <Text>Tekan</Text>
        </PressableScale>
      </TestProviders>,
    );
    const pressable = screen.getByTestId('pressable');
    expect(flattenedStyle(pressable.props.style).minHeight).toBe(48);
    await fireEvent.press(pressable);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('IconButton meets minimum targets and scales up in night mode', async () => {
    const onPress = jest.fn();
    const view = await render(
      <TestProviders>
        <IconButton accessibilityLabel="Tutup" glyph="×" onPress={onPress} testID="icon-button" />
      </TestProviders>,
    );
    const dayStyle = flattenedStyle(screen.getByTestId('icon-button').props.style);
    expect(dayStyle.minHeight ?? dayStyle.height).toBeGreaterThanOrEqual(48);
    expect(dayStyle.width).toBeGreaterThanOrEqual(48);
    expect(screen.getByRole('button', { name: 'Tutup' })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('icon-button'));
    expect(onPress).toHaveBeenCalledTimes(1);
    await view.unmount();

    await render(
      <TestProviders initialMode="night">
        <IconButton
          accessibilityLabel="Tutup"
          glyph="×"
          onPress={onPress}
          testID="icon-button-night"
        />
      </TestProviders>,
    );
    expect(
      flattenedStyle(screen.getByTestId('icon-button-night').props.style).height as number,
    ).toBeGreaterThanOrEqual(64);
  });

  it('Field, Stepper, ListRow, and EmptyState behave and expose accessible names', async () => {
    const onChangeText = jest.fn();
    const onChangeStepper = jest.fn();
    const onRowPress = jest.fn();
    await render(
      <TestProviders>
        <Field
          label="Email"
          value=""
          onChangeText={onChangeText}
          error="Alamat email belum benar."
          inputTestID="email-input"
        />
        <Stepper
          label="Jumlah"
          value={5}
          min={5}
          max={7}
          onChange={onChangeStepper}
          testID="stepper"
        />
        <ListRow label="Tentang" description="Versi aplikasi" onPress={onRowPress} testID="row" />
        <EmptyState title="Belum ada catatan" body="Mulai dari catatan pertama." />
      </TestProviders>,
    );

    expect(screen.getByText('Email')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByLabelText('Email')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('email-input'), 'siti@example.test');
    expect(onChangeText).toHaveBeenCalledWith('siti@example.test');

    expect(screen.getByTestId('stepper-decrease').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    expect(screen.getByLabelText('Jumlah: kurangi')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('stepper-increase'));
    expect(onChangeStepper).toHaveBeenCalledWith(6);

    await fireEvent.press(screen.getByRole('button', { name: 'Tentang' }));
    expect(onRowPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Belum ada catatan')).toBeTruthy();
  });

  it('ThemeToggle switches mode and Toast exposes an actionable message', async () => {
    await render(
      <TestProviders>
        <ThemeToggle />
        <ThemeNameProbe />
        <ToastTrigger />
      </TestProviders>,
    );

    expect(screen.getByTestId('theme-name').props.children).toBe('day');
    await fireEvent.press(screen.getByTestId('theme-option-night'));
    await waitFor(() => expect(screen.getByTestId('theme-name').props.children).toBe('night'));
    expect(screen.getByTestId('theme-option-night').props.accessibilityState).toMatchObject({
      selected: true,
    });

    await fireEvent.press(screen.getByTestId('show-toast'));
    expect(screen.getByText('Catatan tersimpan')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Urungkan' }));
    expect((globalThis as { __toastUndone?: boolean }).__toastUndone).toBe(true);
    await waitFor(() => expect(screen.queryByTestId('toast')).toBeNull());
  });

  it('keeps ToastProvider exported for app composition', () => {
    expect(ToastProvider).toBeDefined();
  });
});
