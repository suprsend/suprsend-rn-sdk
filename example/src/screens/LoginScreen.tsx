import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Field, FilledButton, SectionLabel } from '../components/ui';
import type { LoginOptions } from '../services/AuthController';
import { colors } from '../theme';

interface Props {
  onSubmit: (distinctId: string, options: LoginOptions) => Promise<void>;
}

export function LoginScreen({ onSubmit }: Props) {
  const insets = useSafeAreaInsets();
  const [distinctId, setDistinctId] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [useUserToken, setUseUserToken] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const id = distinctId.trim();
  const canSubmit = id !== '' && !submitting;

  const submit = async () => {
    if (!canSubmit) {
      return;
    }
    const tenant = tenantId.trim();
    setSubmitting(true);
    try {
      // The router leaves this screen once the session is set.
      await onSubmit(id, {
        useUserToken,
        tenantId: tenant === '' ? null : tenant,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.title}>Sign in</Text>
          <Text style={styles.subtitle}>
            Enter a distinct id to identify this user with SuprSend.
          </Text>

          <SectionLabel style={styles.label}>Distinct id</SectionLabel>
          <Field
            accessibilityLabel="Distinct id"
            value={distinctId}
            onChangeText={setDistinctId}
            placeholder="e.g. user@example.com"
            returnKeyType="go"
            onSubmitEditing={submit}
          />

          <SectionLabel style={styles.label}>Tenant id (optional)</SectionLabel>
          <Field
            accessibilityLabel="Tenant id"
            value={tenantId}
            onChangeText={setTenantId}
            placeholder="e.g. acme"
            returnKeyType="go"
            onSubmitEditing={submit}
          />

          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel="Use user token"
            accessibilityState={{ checked: useUserToken, disabled: submitting }}
            disabled={submitting}
            onPress={() => setUseUserToken((value) => !value)}
            style={styles.checkboxRow}
          >
            <View style={[styles.checkbox, useUserToken && styles.checked]}>
              {useUserToken && <Text style={styles.checkmark}>✓</Text>}
            </View>
            <View style={styles.checkboxText}>
              <Text style={styles.checkboxTitle}>Use user token</Text>
              <Text style={styles.subtitle}>
                Enhanced security: fetch a signed token from your backend and
                refresh it automatically.
              </Text>
            </View>
          </Pressable>

          <FilledButton
            label="Continue"
            color={colors.primary}
            disabled={!canSubmit}
            loading={submitting}
            onPress={submit}
            style={styles.submit}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  label: {
    marginTop: 18,
    marginBottom: 6,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 16,
  },
  checkbox: {
    width: 20,
    height: 20,
    marginTop: 1,
    borderRadius: 3,
    borderWidth: 2,
    borderColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  checkmark: {
    color: colors.white,
    fontSize: 13,
    lineHeight: 15,
    fontWeight: '700',
  },
  checkboxText: {
    flex: 1,
    marginLeft: 12,
  },
  checkboxTitle: {
    fontSize: 14,
    color: colors.text,
  },
  submit: {
    marginTop: 20,
  },
});
