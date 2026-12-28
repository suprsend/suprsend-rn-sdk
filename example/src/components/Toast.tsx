import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ShowToast = (message: string) => void;

const ToastContext = createContext<ShowToast>(() => {});

const VISIBLE_MS = 3000;

/** Returns a function that shows a short message at the bottom of the screen. */
export function useToast(): ShowToast {
  return useContext(ToastContext);
}

/** Shows one message at a time; a new message replaces the current one. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback<ShowToast>((text) => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
    }
    setMessage(text);
    timer.current = setTimeout(() => setMessage(null), VISIBLE_MS);
  }, []);

  useEffect(
    () => () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
    },
    []
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      {message !== null && (
        <View style={[styles.toast, { bottom: insets.bottom + 16 }]}>
          <Text style={styles.text}>{message}</Text>
        </View>
      )}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: '#323232',
    pointerEvents: 'none',
  },
  text: {
    color: '#FFFFFF',
    fontSize: 14,
  },
});
