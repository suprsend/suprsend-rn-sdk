import type { ApiResponse } from '@suprsend/react-native-sdk';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar } from '../components/AppBar';
import { useToast } from '../components/Toast';
import {
  Avatar,
  Field,
  FilledButton,
  OutlinedButton,
  SectionLabel,
  TextButton,
} from '../components/ui';
import { colors } from '../theme';

interface Props {
  distinctId: string;
  tenantId: string | null;
  /** A `null` tenantId clears the active tenant. */
  onChangeTenant: (tenantId: string | null) => Promise<ApiResponse>;
  onLogout: () => Promise<void>;
}

/**
 * Opened from Home or by the `com.suprsend://profile` deep link; the router
 * builds it the same way for both.
 */
export function ProfileScreen({
  distinctId,
  tenantId,
  onChangeTenant,
  onLogout,
}: Props) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  // Starts with the current tenant; empty when the user hasn't set one.
  const [tenant, setTenant] = useState(tenantId ?? '');
  const [changingTenant, setChangingTenant] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const switchTenant = async (
    next: string | null,
    successMessage: string,
    label: string
  ) => {
    if (changingTenant) {
      return;
    }
    setChangingTenant(true);
    try {
      const response = await onChangeTenant(next);
      if (response.status === 'success') {
        if (next === null) {
          setTenant('');
        }
        toast(successMessage);
      } else {
        toast(`${label} failed: ${response.error?.message ?? 'unknown error'}`);
      }
    } catch (error) {
      toast(`${label} failed: ${String(error)}`);
    } finally {
      setChangingTenant(false);
    }
  };

  const changeTenant = () => {
    const next = tenant.trim();
    if (next !== '') {
      switchTenant(next, `Changed tenant to ${next}`, 'Change tenant');
    }
  };

  // Back to the default tenant.
  const clearTenant = () =>
    switchTenant(null, 'Cleared tenant', 'Clear tenant');

  const logout = async () => {
    if (loggingOut) {
      return;
    }
    setLoggingOut(true);
    try {
      // The session is cleared and the router shows the login screen.
      await onLogout();
    } catch (error) {
      toast(`Logout failed: ${String(error)}`);
      setLoggingOut(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppBar title="Profile" />
      <View style={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.avatar}>
          <Avatar size={88} />
        </View>

        <SectionLabel style={styles.centered}>Distinct id</SectionLabel>
        <Text style={styles.distinctId}>{distinctId}</Text>

        <SectionLabel style={styles.label}>Tenant id</SectionLabel>
        <View style={styles.tenantRow}>
          <Field
            accessibilityLabel="Tenant id"
            value={tenant}
            onChangeText={setTenant}
            placeholder="e.g. acme"
            returnKeyType="go"
            onSubmitEditing={changeTenant}
            style={styles.tenantField}
          />
          <FilledButton
            label="Change"
            compact
            loading={changingTenant}
            onPress={changeTenant}
          />
        </View>
        <TextButton
          label="Clear tenant"
          disabled={changingTenant}
          onPress={clearTenant}
        />

        <View style={styles.spacer} />
        <OutlinedButton label="Logout" loading={loggingOut} onPress={logout} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  avatar: {
    alignItems: 'center',
    marginBottom: 24,
  },
  centered: {
    alignItems: 'center',
  },
  distinctId: {
    marginTop: 6,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  label: {
    marginTop: 24,
    marginBottom: 6,
  },
  tenantRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tenantField: {
    flex: 1,
    marginRight: 8,
  },
  spacer: {
    flex: 1,
  },
});
