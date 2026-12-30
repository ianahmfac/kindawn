import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/design/useTheme';

export type ToastOptions = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Actionable toasts such as Undo stay for at least 5 seconds. */
  durationMs?: number;
};

type ToastState = ToastOptions & { id: number };

export type ToastContextValue = {
  showToast: (options: ToastOptions) => void;
  hideToast: () => void;
};

export const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  const { colors, radii, spacing, typography, touchTargets } = theme;
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counter = useRef(0);

  const clearTimer = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const hideToast = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const showToast = useCallback(
    (options: ToastOptions) => {
      clearTimer();
      counter.current += 1;
      const id = counter.current;
      const minimum = options.actionLabel ? 5000 : 2500;
      const duration = Math.max(options.durationMs ?? minimum, minimum);
      setToast({ ...options, id });
      timer.current = setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
      }, duration);
    },
    [clearTimer],
  );

  useEffect(() => clearTimer, [clearTimer]);

  const value = useMemo(() => ({ showToast, hideToast }), [showToast, hideToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <View
          pointerEvents="box-none"
          style={[styles.overlay, { bottom: Math.max(insets.bottom, spacing[4]) + spacing[4] }]}
        >
          <View
            testID="toast"
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[
              styles.toast,
              {
                backgroundColor: colors.ink,
                borderRadius: radii.card,
                gap: spacing[3],
                paddingHorizontal: spacing[4],
                paddingVertical: spacing[3],
              },
            ]}
          >
            <Text
              style={{
                color: colors.background,
                flex: 1,
                fontFamily: typography.body.fontFamily,
                fontSize: typography.body.fontSize,
                lineHeight: typography.body.lineHeight,
              }}
            >
              {toast.message}
            </Text>
            {toast.actionLabel && toast.onAction ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={toast.actionLabel}
                onPress={() => {
                  const action = toast.onAction;
                  hideToast();
                  action?.();
                }}
                style={({ pressed }) => ({
                  justifyContent: 'center',
                  minHeight: touchTargets.iosMin,
                  paddingHorizontal: spacing[2],
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Text
                  style={{
                    color: colors.accent,
                    fontFamily: typography.label.fontFamily,
                    fontSize: typography.label.fontSize,
                    lineHeight: typography.label.lineHeight,
                  }}
                >
                  {toast.actionLabel}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

const styles = StyleSheet.create({
  overlay: {
    left: 16,
    position: 'absolute',
    right: 16,
  },
  toast: {
    alignItems: 'center',
    alignSelf: 'center',
    flexDirection: 'row',
    maxWidth: 560,
    width: '100%',
  },
});
