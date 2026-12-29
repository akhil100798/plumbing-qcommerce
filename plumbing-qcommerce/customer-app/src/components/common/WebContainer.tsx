import React from 'react';
import { Platform, StyleSheet, View, ViewStyle } from 'react-native';

interface WebContainerProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

/**
 * Centers post-login content on desktop web (`maxWidth: 1080`) while remaining
 * full-bleed on mobile viewports (`390×844` and native iOS/Android).
 */
export function WebContainer({ children, style }: WebContainerProps) {
  return <View style={[styles.container, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 1080 : undefined,
    alignSelf: 'center',
    ...(Platform.OS === 'web' ? ({ marginHorizontal: 'auto' } as any) : null),
  },
});
