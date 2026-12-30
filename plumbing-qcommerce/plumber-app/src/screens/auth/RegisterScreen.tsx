import { StackScreenProps } from '@react-navigation/stack';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDispatch } from 'react-redux';

import {
  SvgActionCall,
  SvgActionEye,
  SvgActionEyeOff,
  SvgActionLock,
  SvgActionMail,
  SvgNavArrowLeft,
  SvgProfileUser,
} from '../../assets/svg';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { ScreenWrapper } from '../../components/common/ScreenWrapper';
import { authFailure, authStart, authSuccess } from '../../redux/slices/authSlice';
import { authService } from '../../services/auth/authService';
import { colors, spacing } from '../../theme';
import { AuthStackParamList } from '../../types/navigation';

type Props = StackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const dispatch = useDispatch();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const goBackToLogin = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Login');
    }
  };

  const register = async () => {
    setErrorMessage('');
    if (!fullName.trim() || !email.trim() || !phone.trim() || !password || !confirmPassword) {
      setErrorMessage('Complete every field.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage('Enter a valid email address.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setErrorMessage('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (password.length < 8 || password !== confirmPassword) {
      setErrorMessage(
        password.length < 8 ? 'Password must be at least 8 characters.' : 'Passwords do not match.'
      );
      return;
    }

    setLoading(true);
    dispatch(authStart());
    try {
      const result = await authService.register({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone,
        password,
        confirmPassword,
      });
      dispatch(authSuccess(result));
      navigation.replace('Main' as any);
    } catch (error: any) {
      dispatch(authFailure(error.message || 'Registration failed'));
      setErrorMessage(error.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper safeAreaStyle={{ backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <View style={styles.topHeader}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={styles.backBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={goBackToLogin}
          >
            <SvgNavArrowLeft width={20} height={20} stroke={colors.textPrimary} fill="none" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Partner Sign Up</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Become a FixKart Plumber</Text>
          <Text style={styles.subtitle}>
            Create your account. KYC can be completed after registration.
          </Text>
          <View style={styles.card}>
            <Field
              label="Full name"
              placeholder="Enter your full name"
              value={fullName}
              onChangeText={setFullName}
              leftIcon={<SvgProfileUser width={18} height={18} stroke="#64748B" fill="none" />}
            />
            <Field
              label="Email"
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              leftIcon={<SvgActionMail width={18} height={18} stroke="#64748B" fill="none" />}
            />
            <Field
              label="Mobile number"
              placeholder="10-digit mobile number"
              value={phone}
              onChangeText={(v: string) => setPhone(v.replace(/\D/g, '').slice(0, 10))}
              keyboardType="phone-pad"
              leftIcon={<SvgActionCall width={18} height={18} stroke="#64748B" fill="none" />}
            />
            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              leftIcon={<SvgActionLock width={18} height={18} stroke="#64748B" fill="none" />}
              rightToggle={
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
              }
            />
            <Field
              label="Confirm password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showConfirmPassword}
              leftIcon={<SvgActionLock width={18} height={18} stroke="#64748B" fill="none" />}
              rightToggle={
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={
                    showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                  }
                  style={styles.eyeButton}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() => setShowConfirmPassword((prev) => !prev)}
                >
                  {showConfirmPassword ? (
                    <SvgActionEyeOff width={18} height={18} stroke="#0755E9" fill="none" />
                  ) : (
                    <SvgActionEye width={18} height={18} stroke="#64748B" fill="none" />
                  )}
                </TouchableOpacity>
              }
            />
            {errorMessage ? (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {errorMessage}
              </Text>
            ) : null}
            <PrimaryButton
              title="Create Plumber Account"
              onPress={register}
              loading={loading}
              style={styles.button}
            />
            <TouchableOpacity
              accessibilityRole="link"
              accessibilityLabel="Already registered? Log in"
              style={styles.linkBtn}
              onPress={goBackToLogin}
            >
              <Text style={styles.link}>Already registered? Log in</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenWrapper>
  );
}

function Field({ label, leftIcon, rightToggle, ...props }: any) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        {leftIcon}
        <TextInput
          {...props}
          style={styles.input}
          autoCapitalize="none"
          placeholderTextColor={colors.textMuted}
        />
        {rightToggle}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topHeader: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  headerSpacer: {
    width: 44,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    padding: spacing.lg,
    paddingTop: spacing.xs,
    justifyContent: 'center',
  },
  title: { fontSize: 26, fontWeight: '800', color: colors.textPrimary },
  subtitle: { marginTop: 6, marginBottom: 18, color: colors.textSecondary, fontSize: 13 },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: spacing.lg },
  field: { marginBottom: 14 },
  label: { color: colors.textPrimary, fontWeight: '600', marginBottom: 6, fontSize: 13 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 48,
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  input: {
    flex: 1,
    height: '100%',
    color: colors.textPrimary,
    fontSize: 14,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  eyeButton: {
    width: 44,
    height: 44,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: { color: '#B91C1C', fontSize: 13, fontWeight: '600', marginBottom: 8 },
  button: { marginTop: 8 },
  linkBtn: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  link: { color: colors.primary, textAlign: 'center', fontWeight: '600' },
});
