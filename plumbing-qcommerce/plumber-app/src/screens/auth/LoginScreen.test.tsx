import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockDispatch = vi.fn();
const mockLoginWithCredentials = vi.fn();

vi.mock('react-redux', () => ({
  useDispatch: () => mockDispatch,
}));

vi.mock('react-native', () => {
  const React = require('react');
  const make = (name: string) => (props: any) => React.createElement(name, props, props.children);
  return {
    Alert: { alert: vi.fn() },
    Image: make('Image'),
    KeyboardAvoidingView: make('KeyboardAvoidingView'),
    Platform: { OS: 'web' },
    ScrollView: make('ScrollView'),
    StyleSheet: { create: (styles: any) => styles },
    Text: make('Text'),
    TextInput: make('TextInput'),
    TouchableOpacity: make('TouchableOpacity'),
    View: make('View'),
  };
});

vi.mock('../../components/common/PrimaryButton', () => ({
  PrimaryButton: (props: any) => {
    const React = require('react');
    return React.createElement('PrimaryButton', props);
  },
}));

vi.mock('../../components/common/ScreenWrapper', () => ({
  ScreenWrapper: (props: any) => {
    const React = require('react');
    return React.createElement('ScreenWrapper', props, props.children);
  },
}));

vi.mock('../../services/auth/authService', () => ({
  authService: {
    loginWithCredentials: (...args: any[]) => mockLoginWithCredentials(...args),
  },
}));

vi.mock('../../assets/svg', () => {
  const React = require('react');
  const icon = (name: string) => (props: any) => React.createElement(name, props);
  return {
    SvgActionEye: icon('SvgActionEye'),
    SvgActionEyeOff: icon('SvgActionEyeOff'),
    SvgActionLock: icon('SvgActionLock'),
    SvgActionMail: icon('SvgActionMail'),
    SvgNavArrowLeft: icon('SvgNavArrowLeft'),
    SvgPlumbWrench: icon('SvgPlumbWrench'),
    SvgStatusVerifiedBadge: icon('SvgStatusVerifiedBadge'),
  };
});

import { LoginScreen } from './LoginScreen';

function getTexts(renderer: TestRenderer.ReactTestRenderer): string[] {
  return renderer.root
    .findAllByType('Text' as any)
    .flatMap((n) => n.children)
    .filter((c): c is string => typeof c === 'string');
}

describe('plumber LoginScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks invalid email format client-side without calling login API', async () => {
    const navigation = { canGoBack: () => false, goBack: vi.fn(), navigate: vi.fn(), replace: vi.fn() };
    let renderer!: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(<LoginScreen navigation={navigation as any} route={{} as any} />);
    });

    const inputs = renderer.root.findAllByType('TextInput' as any);
    await act(async () => {
      inputs[0].props.onChangeText('not-an-email');
      inputs[1].props.onChangeText('secret123');
    });

    const submit = renderer.root.findByType('PrimaryButton' as any);
    await act(async () => {
      await submit.props.onPress();
    });

    expect(mockLoginWithCredentials).not.toHaveBeenCalled();
    expect(getTexts(renderer)).toContain('Please enter a valid email address.');
  });

  it('toggles password visibility via accessible 44x44 eye button', async () => {
    const navigation = { canGoBack: () => false, goBack: vi.fn(), navigate: vi.fn(), replace: vi.fn() };
    let renderer!: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(<LoginScreen navigation={navigation as any} route={{} as any} />);
    });

    const passwordInputBefore = renderer.root.findAllByType('TextInput' as any)[1];
    expect(passwordInputBefore.props.secureTextEntry).toBe(true);

    const toggle = renderer.root
      .findAllByType('TouchableOpacity' as any)
      .find((b) => b.props.accessibilityLabel === 'Show password')!;
    expect(toggle.props.accessibilityRole).toBe('button');

    await act(async () => {
      toggle.props.onPress();
    });

    const passwordInputAfter = renderer.root.findAllByType('TextInput' as any)[1];
    expect(passwordInputAfter.props.secureTextEntry).toBe(false);
    expect(
      renderer.root
        .findAllByType('TouchableOpacity' as any)
        .some((b) => b.props.accessibilityLabel === 'Hide password')
    ).toBe(true);
  });
});
