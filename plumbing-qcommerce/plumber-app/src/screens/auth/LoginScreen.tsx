import React, { useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import { useDispatch } from 'react-redux';

import { PrimaryButton } from '../../components/common/PrimaryButton';
import { ScreenWrapper } from '../../components/common/ScreenWrapper';
import { authService } from '../../services/auth/authService';
import { colors } from '../../theme';
import { AuthStackParamList } from '../../types/navigation';
import { MASCOT_ASSETS } from '../../assets/images/mascot';
import { authStart, authSuccess, authFailure } from '../../redux/slices/authSlice';
import {
  SvgActionEye,
  SvgActionEyeOff,
  SvgActionLock,
  SvgActionMail,
  SvgNavArrowLeft,
  SvgPlumbWrench,
  SvgStatusVerifiedBadge,
} from '../../assets/svg';

type Props = StackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const dispatch = useDispatch();
  const smsOtpEnabled = process.env.EXPO_PUBLIC_ENABLE_SMS_OTP === 'true';
  const [activeTab, setActiveTab] = useState<'mobile' | 'email'>('email');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [forgotVisible, setForgotVisible] = useState(false);

  const handleContinue = async () => {
    setErrorMessage('');
    if (activeTab === 'mobile') {
      if (phone.length !== 10) {
        setErrorMessage('Please enter a valid 10-digit mobile number.');
        return;
      }
      navigation.navigate('Otp', { phone: `+91 ${phone}` });
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password.trim()) {
      dispatch(authFailure('Please fill in all credentials fields'));
      setErrorMessage('Email and password are required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    dispatch(authStart());

    try {
      const data = await authService.loginWithCredentials(trimmedEmail, password);
      dispatch(authSuccess(data));
      navigation.replace('Main' as any);
    } catch (err: any) {
      dispatch(authFailure(err.message || 'Could not authenticate'));
      setErrorMessage(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper safeAreaStyle={{ backgroundColor: '#FFFFFF' }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {navigation.canGoBack() ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={styles.backBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => navigation.goBack()}
            >
              <SvgNavArrowLeft width={20} height={20} stroke="#1E293B" fill="none" />
            </TouchableOpacity>
          ) : null}

          <View style={styles.brandRow}>
            <Image
              source={MASCOT_ASSETS.partnerBrand}
              style={{ width: 52, height: 52 }}
              resizeMode="contain"
              accessibilityRole="image"
              accessibilityLabel="FixKart Service Partner mascot logo"
            />
            <View>
              <Text style={styles.brandTitle}>
                Fix<Text style={{ color: '#00A6D6' }}>Kart</Text>
              </Text>
              <Text style={styles.brandSub}>SERVICE PARTNER</Text>
            </View>
          </View>

          <View style={styles.header}>
            <Text style={styles.title}>Welcome Back!</Text>
            <Text style={styles.subtitle}>Login to continue</Text>
          </View>

          {smsOtpEnabled ? (
            <View style={styles.tabContainer}>
              <TouchableOpacity
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === 'mobile' }}
                style={[styles.tabButton, activeTab === 'mobile' && styles.tabButtonActive]}
                onPress={() => {
                  setErrorMessage('');
                  setActiveTab('mobile');
                }}
              >
                <Text style={[styles.tabText, activeTab === 'mobile' && styles.tabTextActive]}>
                  Mobile
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === 'email' }}
                style={[styles.tabButton, activeTab === 'email' && styles.tabButtonActive]}
                onPress={() => {
                  setErrorMessage('');
                  setActiveTab('email');
                }}
              >
                <Text style={[styles.tabText, activeTab === 'email' && styles.tabTextActive]}>
                  Email
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.otpGatedNote}>
              Sign in with Email &amp; Password · Mobile OTP Login Coming Soon
            </Text>
          )}

          <View style={styles.form}>
            {activeTab === 'mobile' ? (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Mobile Number</Text>
                <View style={styles.phoneInputContainer}>
                  <Text style={styles.countryCode}>+91</Text>
                  <View style={styles.inputDivider} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Enter mobile number"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    maxLength={10}
                    value={phone}
                    onChangeText={(val) => setPhone(val.replace(/\D/g, ''))}
                  />
                </View>
              </View>
            ) : (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Email Address</Text>
                  <View style={styles.inputContainer}>
                    <SvgActionMail width={18} height={18} stroke="#64748B" fill="none" />
                    <TextInput
                      style={styles.textInput}
                      placeholder="plumber@fixkart.com"
                      placeholderTextColor="#94A3B8"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={email}
                      onChangeText={setEmail}
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Password</Text>
                  <View style={styles.inputContainer}>
                    <SvgActionLock width={18} height={18} stroke="#64748B" fill="none" />
                    <TextInput
                      style={styles.textInput}
                      placeholder="••••••••"
                      placeholderTextColor="#94A3B8"
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={password}
                      onChangeText={setPassword}
                    />
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                      style={styles.eyeButton}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      onPress={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? (
                        <SvgActionEyeOff width={18} height={18} stroke="#0755E9" fill="none" />
                      ) : (
                        <SvgActionEye width={18} height={18} stroke="#64748B" fill="none" />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </>
            )}

            {errorMessage ? (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {errorMessage}
              </Text>
            ) : null}

            <View style={styles.rememberForgotRow}>
              <TouchableOpacity
                accessibilityRole="checkbox"
                accessibilityState={{ checked: rememberMe }}
                accessibilityLabel="Remember me"
                style={styles.rememberMe}
                onPress={() => setRememberMe(!rememberMe)}
              >
                <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                  {rememberMe && (
                    <SvgStatusVerifiedBadge width={12} height={12} stroke="#FFFFFF" fill="none" />
                  )}
                </View>
                <Text style={styles.rememberText}>Remember me</Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Forgot Password?"
                style={styles.forgotBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => {
                  setForgotVisible((prev) => !prev);
                  if (Platform.OS !== 'web') {
                    Alert.alert(
                      'Forgot Password',
                      'Please contact support@fixkart.in to reset your partner account password.'
                    );
                  }
                }}
              >
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </TouchableOpacity>
            </View>

            {forgotVisible ? (
              <Text style={styles.helperNote}>
                To reset your partner account password, email support@fixkart.in.
              </Text>
            ) : null}

            <PrimaryButton
              title="Continue"
              onPress={handleContinue}
              loading={loading}
              style={styles.continueButton}
            />
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>New here?</Text>
            <TouchableOpacity
              accessibilityRole="link"
              accessibilityLabel="Sign up"
              style={styles.signUpBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => navigation.navigate('Register')}
            >
              <Text style={styles.signUpLink}>Sign up</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 24,
    justifyContent: 'center',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    backgroundColor: '#F8FAFC',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
  },
  brandBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EEF4FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 24,
  },
  brandSub: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 1.2,
  },
  header: {
    marginBottom: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
  },
  otpGatedNote: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 18,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 18,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 11,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#0755E9',
    fontWeight: '600',
  },
  form: {
    gap: 14,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
  },
  phoneInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    backgroundColor: '#FFFFFF',
  },
  countryCode: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  inputDivider: {
    width: 1,
    height: 20,
    backgroundColor: '#CBD5E1',
    marginHorizontal: 10,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  textInput: {
    flex: 1,
    height: '100%',
    minHeight: 44,
    fontSize: 14,
    color: '#0F172A',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  eyeButton: {
    width: 44,
    height: 44,
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rememberForgotRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 2,
  },
  rememberMe: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 4,
    marginRight: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#0755E9',
    borderColor: '#0755E9',
  },
  rememberText: {
    fontSize: 12,
    color: '#475569',
  },
  forgotBtn: {
    minHeight: 44,
    justifyContent: 'center',
  },
  forgotText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0755E9',
  },
  helperNote: {
    fontSize: 12,
    color: '#475569',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  continueButton: {
    height: 50,
    borderRadius: 12,
    marginTop: 6,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 24,
  },
  footerText: {
    fontSize: 13,
    color: '#475569',
  },
  signUpBtn: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  signUpLink: {
    color: '#0755E9',
    fontWeight: '700',
  },
});
