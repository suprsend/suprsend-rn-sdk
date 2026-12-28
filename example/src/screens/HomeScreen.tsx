import SuprSend, { type ApiResponse } from '@suprsend/react-native-sdk';
import { useEffect } from 'react';
import {
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToast } from '../components/Toast';
import {
  Avatar,
  FilledButton,
  OutlinedButton,
  SectionLabel,
} from '../components/ui';
import { Routes, useRouter } from '../router/AppRouter';
import {
  currentLocation,
  DeviceLocationError,
} from '../services/deviceLocation';
import { colors } from '../theme';

const SAMPLE_EMAIL = 'user@example.com';
// Must be a valid number: the native SDKs check it (555 area codes are rejected).
const SAMPLE_MOBILE = '+918989898989';
// A dummy value to try the calls with; real tokens are registered natively.
const SAMPLE_PUSH_TOKEN = 'dummy_push_token';
const SAMPLE_SLACK = {
  email: SAMPLE_EMAIL,
  access_token: 'xoxb-dummy-token',
};
const SAMPLE_MS_TEAMS = {
  incoming_webhook: { url: 'https://example.com/teams-webhook' },
};

interface Props {
  distinctId: string;
  tenantId: string | null;
}

// Reads the device's location (asking for the permission first) and sends it.
// A failure to read the location comes back as an error response, so it is
// shown like any other failed call.
async function setLocation(): Promise<ApiResponse> {
  try {
    return await SuprSend.user.setLocation(await currentLocation());
  } catch (error) {
    if (error instanceof DeviceLocationError) {
      return {
        status: 'error',
        error: { type: 'VALIDATION_ERROR', message: error.message },
      };
    }
    throw error;
  }
}

export function HomeScreen({ distinctId, tenantId }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();

  // Android 13+ shows the notification permission dialog; older versions
  // grant it when the app is installed. iOS asks in AppDelegate.
  useEffect(() => {
    if (
      Platform.OS === 'android' &&
      typeof Platform.Version === 'number' &&
      Platform.Version >= 33
    ) {
      PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      ).catch(() => {});
    }
  }, []);

  const run = async (label: string, action: () => Promise<ApiResponse>) => {
    try {
      const response = await action();
      toast(
        response.status === 'success'
          ? `${label} ok`
          : `${label} failed: ${response.error?.message ?? response.error?.type ?? 'unknown error'}`
      );
    } catch (error) {
      toast(`${label} failed: ${String(error)}`);
    }
  };

  const action = (label: string, call: () => Promise<ApiResponse>) => (
    <FilledButton
      key={label}
      label={label}
      onPress={() => run(label, call)}
      style={styles.action}
    />
  );

  const { user } = SuprSend;

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + 24, paddingBottom: insets.bottom },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.welcome}>Welcome</Text>
          <Text style={styles.distinctId} numberOfLines={1}>
            {distinctId}
          </Text>
        </View>
        {/* Opens the profile screen, as the com.suprsend://profile link does. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Profile"
          onPress={() => router.push(Routes.profile)}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Avatar size={48} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        <SectionLabel style={styles.section}>Channels</SectionLabel>
        {action('Add email', () => user.addEmail(SAMPLE_EMAIL))}
        {action('Remove email', () => user.removeEmail(SAMPLE_EMAIL))}
        {action('Add SMS', () => user.addSMS(SAMPLE_MOBILE))}
        {action('Remove SMS', () => user.removeSMS(SAMPLE_MOBILE))}
        {action('Add WhatsApp', () => user.addWhatsapp(SAMPLE_MOBILE))}
        {action('Remove WhatsApp', () => user.removeWhatsapp(SAMPLE_MOBILE))}
        {action('Add push', () => user.addPush(SAMPLE_PUSH_TOKEN))}
        {action('Remove push', () => user.removePush(SAMPLE_PUSH_TOKEN))}
        {action('Add Slack', () => user.addSlack(SAMPLE_SLACK))}
        {action('Remove Slack', () => user.removeSlack(SAMPLE_SLACK))}
        {action('Add MS Teams', () => user.addMSTeams(SAMPLE_MS_TEAMS))}
        {action('Remove MS Teams', () => user.removeMSTeams(SAMPLE_MS_TEAMS))}

        <SectionLabel style={styles.section}>Properties (object)</SectionLabel>
        {action('Set', () => user.set({ name: 'Test User', plan: 'pro' }))}
        {action('Set once', () =>
          user.setOnce({ first_seen: new Date().toISOString() })
        )}
        {action('Increment', () => user.increment({ login_count: 1 }))}
        {action('Append', () => user.append({ tags: 'react-native' }))}
        {action('Remove', () => user.remove({ tags: 'react-native' }))}
        {action('Unset', () => user.unset(['plan']))}

        <SectionLabel style={styles.section}>
          Properties (single key)
        </SectionLabel>
        {action('Set (string)', () => user.set('city', 'Bengaluru'))}
        {action('Set (boolean)', () => user.set('is_beta', true))}
        {action('Set (object value)', () =>
          user.set('address', { zip: '560001', country: 'IN' })
        )}
        {action('Set once (string)', () =>
          user.setOnce('referrer', 'react_native_example')
        )}
        {action('Increment (integer)', () => user.increment('app_opens', 1))}
        {action('Increment (decimal)', () =>
          user.increment('wallet_balance', 2.5)
        )}
        {action('Decrement (integer)', () => user.increment('app_opens', -1))}
        {action('Append (string)', () => user.append('interests', 'music'))}
        {action('Append (number)', () => user.append('lucky_numbers', 7))}
        {action('Remove (string)', () => user.remove('interests', 'music'))}
        {action('Remove (number)', () => user.remove('lucky_numbers', 7))}
        {action('Unset (single key)', () => user.unset('city'))}

        <SectionLabel style={styles.section}>Preferences</SectionLabel>
        <OutlinedButton
          label="Notification preferences"
          onPress={() => router.push(Routes.preferences)}
          trailing={<Text style={styles.chevron}>›</Text>}
          style={styles.action}
        />
        {action('Set preferred language', () =>
          user.setPreferredLanguage('en')
        )}
        {action('Set timezone', () => user.setTimezone('Asia/Kolkata'))}

        <SectionLabel style={styles.section}>Location</SectionLabel>
        {/* Asks for the location permission and sends the device's location. */}
        {action('Set location', setLocation)}

        <SectionLabel style={styles.section}>Events</SectionLabel>
        {action('Track event', () =>
          SuprSend.track('home_button_clicked', { source: 'home_screen' })
        )}
        {tenantId !== null &&
          action(`Track event for tenant ${tenantId}`, () =>
            SuprSend.track(
              'home_button_clicked',
              { source: 'home_screen' },
              { tenantId }
            )
          )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  headerText: {
    flex: 1,
    marginRight: 12,
  },
  welcome: {
    fontSize: 14,
    color: colors.text,
  },
  distinctId: {
    marginTop: 4,
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
  },
  pressed: {
    opacity: 0.7,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  section: {
    marginTop: 8,
    marginBottom: 8,
  },
  action: {
    marginBottom: 12,
  },
  chevron: {
    marginLeft: 8,
    fontSize: 20,
    lineHeight: 22,
    color: colors.muted,
  },
});
