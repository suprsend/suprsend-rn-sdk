import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Routes, useRouter } from '../router/AppRouter';
import { colors } from '../theme';

/**
 * A title bar with a back button. A deep link can open a screen with nothing
 * to go back to, and the button then goes to Home.
 */
export function AppBar({ title }: { title: string }) {
  const router = useRouter();
  const canPop = router.canPop();
  return (
    <View style={styles.bar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={canPop ? 'Back' : 'Home'}
        hitSlop={12}
        onPress={() => (canPop ? router.pop() : router.go(Routes.home))}
        style={({ pressed }) => [styles.leading, pressed && styles.pressed]}
      >
        <Text style={canPop ? styles.arrow : styles.home}>
          {canPop ? '←' : 'Home'}
        </Text>
      </Pressable>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  leading: {
    minWidth: 40,
    height: 40,
    justifyContent: 'center',
    marginRight: 8,
  },
  pressed: {
    opacity: 0.6,
  },
  arrow: {
    fontSize: 24,
    color: colors.text,
  },
  home: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: '500',
    color: colors.text,
  },
});
