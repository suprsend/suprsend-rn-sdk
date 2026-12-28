import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors } from '../theme';

/**
 * Shown while `AuthController.restore` looks for a saved session. The router
 * leaves it once the answer is known.
 */
export function SplashScreen() {
  return (
    <View style={styles.screen}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
