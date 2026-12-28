import {
  SUPRSEND_AUTH_TOKEN_URL,
  SUPRSEND_HOST,
  SUPRSEND_PUBLIC_KEY,
} from '@env';
import SuprSend from '@suprsend/react-native-sdk';
import { useEffect, useSyncExternalStore } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider, useToast } from './components/Toast';
import { AppRouter, Routes, RouterView, type Route } from './router/AppRouter';
import { HomeScreen } from './screens/HomeScreen';
import { LoginScreen } from './screens/LoginScreen';
import { PreferencesScreen } from './screens/PreferencesScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SplashScreen } from './screens/SplashScreen';
import { AuthController, type LoginOptions } from './services/AuthController';
import { AuthTokenService } from './services/AuthTokenService';
import { DeepLinkService } from './services/DeepLinkService';
import { colors } from './theme';

const publicKey = (SUPRSEND_PUBLIC_KEY ?? '').trim();
const host = (SUPRSEND_HOST ?? '').trim();

// Configure SuprSend once, when the app starts, before any other method.
if (publicKey !== '') {
  SuprSend.configure(publicKey, {
    host: host === '' ? undefined : host,
    appName: 'SuprSend Example',
    appVersion: '3.0.0',
  });
  SuprSend.enableLogging();
}

const auth = new AuthController(
  new AuthTokenService(SUPRSEND_AUTH_TOKEN_URL ?? '')
);
const router = new AppRouter(auth);
const deepLinks = new DeepLinkService(router);

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <ToastProvider>
        {publicKey === '' ? <MissingPublicKey /> : <Main />}
      </ToastProvider>
    </SafeAreaProvider>
  );
}

function Main() {
  const toast = useToast();
  const session = useSyncExternalStore(auth.subscribe, auth.getSession);

  useEffect(() => {
    // Restores a saved session; the router shows the splash screen until it
    // is known.
    auth.restore().then((response) => {
      if (response?.status === 'error') {
        toast(`Identify failed: ${response.error?.message ?? 'unknown error'}`);
      }
    });
    // Listens for com.suprsend:// deep links: the one that started the app,
    // and those that arrive while it runs.
    deepLinks.init();
    return () => deepLinks.dispose();
  }, [toast]);

  const login = async (distinctId: string, options: LoginOptions) => {
    const response = await auth.login(distinctId, options);
    if (response.status === 'error') {
      toast(`Identify failed: ${response.error?.message ?? 'unknown error'}`);
    }
  };

  const renderScreen = (route: Route) => {
    switch (route) {
      case Routes.splash:
        return <SplashScreen />;
      case Routes.login:
        return <LoginScreen onSubmit={login} />;
      case Routes.home:
        return (
          <HomeScreen
            distinctId={session.distinctId ?? ''}
            tenantId={session.tenantId}
          />
        );
      case Routes.preferences:
        return <PreferencesScreen />;
      case Routes.profile:
        return (
          <ProfileScreen
            distinctId={session.distinctId ?? ''}
            tenantId={session.tenantId}
            onChangeTenant={(tenantId) => auth.changeTenant(tenantId)}
            onLogout={() => auth.logout()}
          />
        );
    }
  };

  return (
    <View style={styles.screen}>
      <RouterView router={router} renderScreen={renderScreen} />
    </View>
  );
}

// Shown until .env has a public key.
function MissingPublicKey() {
  return (
    <View style={[styles.screen, styles.center]}>
      <Text style={styles.title}>Add your public key</Text>
      <Text style={styles.message}>
        Copy example/.env.example to example/.env, set SUPRSEND_PUBLIC_KEY to
        your workspace public key, then restart Metro with{'\n'}
        yarn example start --reset-cache
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    marginBottom: 8,
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  message: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
  },
});
