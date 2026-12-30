import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  Platform,
  StatusBar,
} from 'react-native';
import { NavigationProp, useNavigation } from '@react-navigation/native';
import { colors, spacing, typography } from '../../theme';
import { getAuthToken, setAuthToken, setRefreshToken, apiClient } from '../../services/api/axiosClient';
import { tokenStorage } from '../../services/api/tokenStorage';
import { useAppDispatch } from '../../redux/store';
import { authSuccess, logout } from '../../redux/slices/authSlice';
import { AppStackParamList } from '../../types/navigation';
import { User } from '../../types';
import FixKartStoreLogo from '../../../assets/brand/fixkart-store.svg';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export function SplashScreen() {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<NavigationProp<AppStackParamList>>();
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const slideAnim = useRef(new Animated.Value(16)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const textFade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 45,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 450,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(textFade, {
        toValue: 1,
        duration: 650,
        delay: 120,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -4,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    floatLoop.start();

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 900,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    pulseLoop.start();

    const checkAuth = async () => {
      // 1.5s splash display
      await new Promise((resolve) => setTimeout(resolve, 1500));

      try {
        const token = await getAuthToken();
        const refreshToken = await tokenStorage.getItem('storeRefreshToken');
        if (token && refreshToken) {
          const response = await apiClient.get<User>('/users/me');
          const user = response.data;
          dispatch(authSuccess({ user, token, refreshToken }));
          navigation.navigate('Main', { screen: 'HomeTab' });
        } else {
          dispatch(logout());
          navigation.navigate('Auth', { screen: 'Login' });
        }
      } catch {
        await setAuthToken(null);
        await setRefreshToken(null);
        dispatch(logout());
        navigation.navigate('Auth', { screen: 'Login' });
      }
    };

    checkAuth();
    return () => {
      floatLoop.stop();
      pulseLoop.stop();
    };
  }, [dispatch, navigation, pulseAnim, fadeAnim, scaleAnim, slideAnim, floatAnim, textFade]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#002E63" />

      <View style={styles.content}>
        {/* Animated Brand Emblem Card */}
        <Animated.View
          style={[
            styles.logoContainer,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }, { translateY: floatAnim }, { scale: scaleAnim }],
            },
          ]}
        >
          <View style={styles.logoCard}>
            <FixKartStoreLogo
              width={168}
              height={116}
              accessibilityRole="image"
              accessibilityLabel="FixKart Store logo"
            />
          </View>
        </Animated.View>

        <Animated.View style={[styles.textGroup, { opacity: textFade }]}>
          {/* Wordmark */}
          <View style={styles.brandRow}>
            <Text style={styles.brandFix}>Fix</Text>
            <Text style={styles.brandKart}>Kart</Text>
          </View>

          <View style={styles.pillBadge}>
            <Text style={styles.pillBadgeText}>Store</Text>
          </View>

          <Text style={styles.tagline}>Explore • Choose • Buy</Text>
        </Animated.View>
      </View>

      {/* Footer session check */}
      <View style={styles.footer}>
        <View style={styles.statusPill}>
          <Animated.View style={[styles.glowingDot, { transform: [{ scale: pulseAnim }] }]} />
          <Text style={styles.statusText}>Checking your partner session...</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#002E63',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.huge,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxl,
  },
  logoContainer: {
    marginBottom: spacing.lg,
  },
  logoCard: {
    width: 204,
    height: 146,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 6,
  },
  textGroup: {
    alignItems: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  brandFix: {
    fontSize: 38,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  brandKart: {
    fontSize: 38,
    fontWeight: '800',
    color: '#22D3EE',
    letterSpacing: -0.5,
  },
  pillBadge: {
    backgroundColor: 'rgba(0, 166, 214, 0.2)',
    borderWidth: 1,
    borderColor: '#22D3EE',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 5,
    marginBottom: spacing.sm,
  },
  pillBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  tagline: {
    fontSize: typography.fontSize.md,
    lineHeight: 22,
    fontWeight: typography.fontWeight.medium,
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 2,
  },
  footer: {
    width: '100%',
    alignItems: 'center',
    paddingBottom: spacing.lg,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  glowingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22C55E',
    marginRight: spacing.sm,
  },
  statusText: {
    fontSize: typography.fontSize.xs,
    color: '#FFFFFF',
    fontWeight: typography.fontWeight.medium,
    letterSpacing: 0.2,
  },
});

export default SplashScreen;
