import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { colors } from '../theme';

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Shows a spinner in place of the label. */
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A solid button. Black by default; pass `color` for another fill. */
export function FilledButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  color = colors.black,
  compact = false,
  style,
}: ButtonProps & { color?: string; compact?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.compact,
        { backgroundColor: disabled && !loading ? colors.disabled : color },
        pressed && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.white} />
      ) : (
        <Text style={styles.filledLabel}>{label}</Text>
      )}
    </Pressable>
  );
}

/** A button with a border and no fill. */
export function OutlinedButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  trailing,
  style,
}: ButtonProps & { trailing?: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles.outlined,
        pressed && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.text} />
      ) : (
        <>
          <Text style={styles.outlinedLabel}>{label}</Text>
          {trailing}
        </>
      )}
    </Pressable>
  );
}

/** A button that is only text. */
export function TextButton({ label, onPress, disabled = false }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}
    >
      <Text
        style={[styles.textButtonLabel, disabled && { color: colors.disabled }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** A small upper-case heading above a group of controls. */
export function SectionLabel({
  children,
  style,
}: {
  children: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      <Text style={styles.sectionLabel}>{children.toUpperCase()}</Text>
    </View>
  );
}

/** A single-line text field for ids: no auto-correct or capitals. */
export function Field(props: TextInputProps) {
  return (
    <TextInput
      autoCapitalize="none"
      autoCorrect={false}
      placeholderTextColor={colors.disabled}
      {...props}
      style={[styles.field, props.style]}
    />
  );
}

/** A round avatar with a person drawn in it. */
export function Avatar({ size }: { size: number }) {
  const head = size * 0.36;
  const body = size * 0.78;
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <View
        style={[
          styles.avatarShape,
          {
            top: size * 0.2,
            width: head,
            height: head,
            borderRadius: head / 2,
          },
        ]}
      />
      <View
        style={[
          styles.avatarShape,
          {
            top: size * 0.64,
            width: body,
            height: body,
            borderRadius: body / 2,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: 26,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: {
    minHeight: 44,
    borderRadius: 22,
    paddingHorizontal: 18,
  },
  pressed: {
    opacity: 0.7,
  },
  filledLabel: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  outlined: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'transparent',
  },
  outlinedLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  textButton: {
    paddingVertical: 10,
    alignSelf: 'flex-start',
  },
  textButtonLabel: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  sectionLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  field: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.white,
  },
  avatar: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarShape: {
    position: 'absolute',
    backgroundColor: colors.white,
  },
});
