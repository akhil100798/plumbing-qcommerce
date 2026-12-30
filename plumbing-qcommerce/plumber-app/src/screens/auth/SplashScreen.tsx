import React, { useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  Animated,
  Easing,
  Image,
} from 'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import { useDispatch } from 'react-redux';

import { colors, spacing, typography } from '../../theme';
import { AuthStackParamList } from '../../types/navigation';
import { authSuccess, logout } from '../../redux/slices/authSlice';
import { profileService } from '../../services/profile/profileService';
import { tokenStorage } from '../../services/api/tokenStorage';
import { MASCOT_ASSETS } from '../../assets/images/mascot';
import { useNativeDriver } from '../../theme/animation';

const partnerBrandLogo = MASCOT_ASSETS.partnerBrand;

type Props = StackScreenProps<AuthStackParamList, 'Splash'>;

export function SplashScreen({ navigation }: Props) {
  const dispatch = useDispatch();

  // Animation values (start readable at opacity 1 so Splash is never invisible on reload)
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const slideAnim = useRef(new Animated.Value(16)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const textFade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 450,
        useNativeDriver,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 45,
        useNativeDriver,
      }),
      Animated.timing(textFade, {
        toValue: 1,
        duration: 650,
        delay: 120,
        useNativeDriver,
      }),
    ]).start();

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -4,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver,
        }),
      ])
    );
    floatLoop.start();

    const checkAuth = async () => {
      try {
        const token = await tokenStorage.getItem('authToken');
        const refreshToken = await tokenStorage.getItem('refreshToken');

        if (token && refreshToken) {
          const profile = await profileService.fetchProfile();
          dispatch(
            authSuccess({
              plumber: profile,
              token,
              refreshToken,
            })
          );
          navigation.replace('Main' as any);
        } else {
          dispatch(logout());
          navigation.replace('Login');
        }
      } catch (error) {
        console.error('Error during splash auth check:', error);
        navigation.replace('Login');
      }
    };

    const timer = setTimeout(checkAuth, 2500);
    return () => {
      floatLoop.stop();
      clearTimeout(timer);
    };
  }, [navigation, dispatch, fadeAnim, scaleAnim, slideAnim, floatAnim, textFade]);

  return (
    <View style={styles.container}>
      {/* Hero Brand Section */}
      <View style={styles.heroCenter}>
        <Animated.View
          style={[
            styles.mascotBadge,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }, { translateY: floatAnim }, { scale: scaleAnim }],
            },
          ]}
        >
          <Image
            source={partnerBrandLogo}
            style={styles.mascotImage}
            resizeMode="contain"
            accessibilityRole="image"
            accessibilityLabel="FixKart Service Partner mascot logo"
          />
        </Animated.View>

        <Animated.View style={[styles.brandSection, { opacity: textFade }]}>
          <Text style={styles.wordmark}>
            Fix<Text style={styles.wordmarkHighlight}>Kart</Text>
          </Text>
          <View style={styles.pillBadge}>
            <Text style={styles.pillBadgeText}>Service Partner</Text>
          </View>
          <Text style={styles.tagline}>Accept • Service • Earn</Text>
        </Animated.View>
      </View>

      {/* Footer Version Info */}
      <View style={styles.footer}>
        <ActivityIndicator color="#00A6D6" size="small" style={{ marginBottom: 6 }} />
        <Text style={styles.statusText}>Loading partner workspace...</Text>
        <Text style={styles.versionText}>Ver. 1.0.1</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 48,
    paddingBottom: 28,
  },
  heroCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  mascotBadge: {
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  mascotImage: {
    width: 230,
    height: 230,
  },
  brandSection: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  wordmark: {
    fontSize: 36,
    fontWeight: '800',
    color: '#002E63',
    letterSpacing: -0.5,
  },
  wordmarkHighlight: {
    color: '#00A6D6',
  },
  pillBadge: {
    marginTop: 6,
    backgroundColor: '#E0F7FC',
    borderWidth: 1,
    borderColor: '#00A6D6',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  pillBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#002E63',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  tagline: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginTop: 8,
  },
  footer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
  },
  versionText: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
});
