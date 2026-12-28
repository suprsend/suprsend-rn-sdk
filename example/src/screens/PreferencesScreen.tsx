import SuprSend, {
  ChannelLevelPreferenceOptions,
  PreferenceOptions,
  type Category,
  type CategoryDigestSchedule,
  type PreferenceApiResponse,
  type PreferenceData,
} from '@suprsend/react-native-sdk';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar } from '../components/AppBar';
import { useToast } from '../components/Toast';
import { SectionLabel } from '../components/ui';
import { colors } from '../theme';

const { preferences } = SuprSend.user;

// Puts `category`, as the server returned it, in place of the one with the
// same slug.
function withCategory(
  data: PreferenceData,
  category: Category
): PreferenceData {
  return {
    ...data,
    sections: data.sections?.map((section) => ({
      ...section,
      subcategories: section.subcategories?.map((existing) =>
        existing.category === category.category ? category : existing
      ),
    })),
  };
}

/**
 * Shows the user's notification preferences: categories with their channels
 * and digest schedule, and the overall channel preferences.
 */
export function PreferencesScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [data, setData] = useState<PreferenceData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    const response = await preferences.getPreferences();
    if (!mounted.current) {
      return;
    }
    setLoading(false);
    if (response.status === 'success') {
      setData((current) => response.body ?? current);
      setError(null);
    } else {
      setError(
        `${response.error?.type ?? 'ERROR'}: ${response.error?.message ?? 'Could not load preferences'}`
      );
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    // An update is sent about 1 s after a change; the server's result arrives
    // through these events.
    const updated = SuprSend.emitter.on('preferences_updated', (response) => {
      if (response.body != null) {
        setData(response.body);
      }
    });
    const failed = SuprSend.emitter.on('preferences_error', (response) => {
      toast(`Update failed: ${response.error?.message ?? 'unknown error'}`);
    });
    load();
    return () => {
      mounted.current = false;
      updated.remove();
      failed.remove();
    };
  }, [load, toast]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    if (mounted.current) {
      setRefreshing(false);
    }
  };

  // These updates return the changed data at once.
  const apply = async (update: Promise<PreferenceApiResponse>) => {
    const response = await update;
    if (!mounted.current) {
      return;
    }
    if (response.status === 'success') {
      setData((current) => response.body ?? current);
    } else {
      toast(response.error?.message ?? 'Update failed');
    }
  };

  // A digest schedule is sent at once, and the server's category comes back.
  const chooseDigest = async (
    category: Category,
    schedule: CategoryDigestSchedule
  ) => {
    const response = await preferences.updateDigestScheduleInCategory(
      category.category,
      { id: schedule.id }
    );
    if (!mounted.current) {
      return;
    }
    if (response.status === 'success') {
      const updated = response.body;
      if (updated != null) {
        setData((current) => current && withCategory(current, updated));
      }
      toast(`Digest set to ${schedule.label}`);
    } else {
      toast(
        `Digest update failed: ${response.error?.message ?? 'unknown error'}`
      );
    }
  };

  const header = (title: string, description?: string | null) => (
    <View style={styles.header}>
      <SectionLabel>{title}</SectionLabel>
      {description != null && (
        <Text style={styles.description}>{description}</Text>
      )}
    </View>
  );

  const categoryCard = (category: Category) => {
    const schedules = category.digest_schedule_options ?? [];
    const active =
      schedules.find((schedule) => schedule.is_user_selected) ??
      schedules.find((schedule) => schedule.is_default);
    const channels = category.channels ?? [];
    return (
      <View key={category.category} style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>{category.name}</Text>
            {category.description != null && (
              <Text style={styles.description}>{category.description}</Text>
            )}
          </View>
          <Toggle
            accessibilityLabel={category.name}
            value={category.preference === PreferenceOptions.OPT_IN}
            disabled={!category.is_editable}
            onValueChange={(on) =>
              apply(
                preferences.updateCategoryPreference(
                  category.category,
                  on ? PreferenceOptions.OPT_IN : PreferenceOptions.OPT_OUT
                )
              )
            }
          />
        </View>

        {channels.length > 0 && (
          <View style={styles.chips}>
            {channels.map((channel) => (
              <Chip
                key={channel.channel}
                label={channel.channel}
                selected={channel.preference === PreferenceOptions.OPT_IN}
                disabled={!channel.is_editable}
                onPress={(selected) =>
                  apply(
                    preferences.updateChannelPreferenceInCategory(
                      channel.channel,
                      selected
                        ? PreferenceOptions.OPT_IN
                        : PreferenceOptions.OPT_OUT,
                      category.category
                    )
                  )
                }
              />
            ))}
          </View>
        )}

        {schedules.length > 0 && (
          <View style={styles.digest}>
            <Text style={styles.digestLabel}>Digest</Text>
            <View style={styles.digestChips}>
              {schedules.map((schedule) => (
                <Chip
                  key={schedule.id}
                  label={schedule.label}
                  selected={schedule === active}
                  onPress={() => {
                    if (schedule !== active) {
                      chooseDigest(category, schedule);
                    }
                  }}
                />
              ))}
            </View>
          </View>
        )}
      </View>
    );
  };

  let body;
  if (loading) {
    body = (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  } else if (data === null) {
    body = (
      <View style={styles.center}>
        <Text style={styles.message}>{error ?? 'No preferences'}</Text>
      </View>
    );
  } else {
    const channelPreferences = data.channel_preferences ?? [];
    body = (
      <ScrollView
        contentContainerStyle={[
          styles.list,
          { paddingBottom: insets.bottom + 24 },
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} />
        }
      >
        {(data.sections ?? []).map((section, index) => (
          <View key={`${index}:${section.name ?? ''}`}>
            {section.name != null && header(section.name, section.description)}
            {(section.subcategories ?? []).map(categoryCard)}
          </View>
        ))}

        {channelPreferences.length > 0 && (
          <>
            {header(
              'Overall channels',
              'Turn on to receive only required notifications on a channel.'
            )}
            <View style={styles.card}>
              {channelPreferences.map((channel) => (
                <View key={channel.channel} style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{channel.channel}</Text>
                    <Text style={styles.description}>
                      {channel.is_restricted
                        ? 'Required only'
                        : 'All notifications'}
                    </Text>
                  </View>
                  <Toggle
                    accessibilityLabel={channel.channel}
                    value={channel.is_restricted}
                    onValueChange={(restricted) =>
                      apply(
                        preferences.updateOverallChannelPreference(
                          channel.channel,
                          restricted
                            ? ChannelLevelPreferenceOptions.REQUIRED
                            : ChannelLevelPreferenceOptions.ALL
                        )
                      )
                    }
                  />
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <AppBar title="Notification preferences" />
      {body}
    </View>
  );
}

// A switch in the app's colours. Android's default one has no visible track on a white card.
function Toggle({
  accessibilityLabel,
  value,
  disabled = false,
  onValueChange,
}: {
  accessibilityLabel: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <Switch
      accessibilityLabel={accessibilityLabel}
      value={value}
      disabled={disabled}
      onValueChange={onValueChange}
      trackColor={{
        false: colors.border,
        true: Platform.OS === 'android' ? colors.primaryTint : colors.primary,
      }}
      thumbColor={
        Platform.OS === 'android'
          ? value
            ? colors.primary
            : colors.white
          : undefined
      }
      ios_backgroundColor={colors.border}
      style={disabled && styles.toggleDisabled}
    />
  );
}

// A pill that is on or off. `onPress` gets the state it should change to.
function Chip({
  label,
  selected,
  disabled = false,
  onPress,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: (selected: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={() => onPress(!selected)}
      style={[
        styles.chip,
        selected && styles.chipSelected,
        disabled && styles.chipDisabled,
      ]}
    >
      <Text style={styles.chipLabel}>
        {selected ? '✓ ' : ''}
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  message: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  header: {
    paddingHorizontal: 4,
    paddingTop: 16,
    paddingBottom: 8,
  },
  description: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  card: {
    marginBottom: 8,
    borderRadius: 12,
    backgroundColor: colors.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowText: {
    flex: 1,
    marginRight: 12,
  },
  rowTitle: {
    fontSize: 16,
    color: colors.text,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  chip: {
    marginRight: 8,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipSelected: {
    borderColor: colors.primaryTint,
    backgroundColor: colors.primaryTint,
  },
  chipDisabled: {
    opacity: 0.5,
  },
  toggleDisabled: {
    opacity: 0.5,
  },
  chipLabel: {
    fontSize: 13,
    color: colors.text,
  },
  digest: {
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  digestLabel: {
    marginBottom: 8,
    fontSize: 14,
    color: colors.text,
  },
  digestChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
