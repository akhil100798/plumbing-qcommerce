import React from 'react';
import {
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { SvgEcommercePackage } from '../../assets/svg';
import { borderRadius, colors, spacing, typography } from '../../theme';

export interface FeaturedProductCardProps {
  id: number;
  name: string;
  price: number;
  categoryName?: string;
  imageUrl?: string | null;
  quantityInCart?: number;
  onAdd: () => void;
  onPress: () => void;
}

export function FeaturedProductCard({
  name,
  price,
  categoryName,
  imageUrl,
  quantityInCart = 0,
  onAdd,
  onPress,
}: FeaturedProductCardProps) {
  const hasImage = Boolean(imageUrl && imageUrl.trim().length > 0);
  const formattedPrice = Number.isFinite(Number(price)) ? `₹${Number(price).toFixed(0)}` : '₹0';

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.88}
      accessibilityRole="button"
      accessibilityLabel={`View ${name}`}
    >
      <View style={styles.imageFrame}>
        {hasImage ? (
          <Image source={{ uri: imageUrl! }} style={styles.image} resizeMode="cover" />
        ) : (
          <SvgEcommercePackage width={36} height={36} stroke="#64748B" />
        )}
      </View>

      {categoryName ? (
        <Text style={styles.meta} numberOfLines={1}>
          {categoryName}
        </Text>
      ) : null}

      <Text style={styles.name} numberOfLines={2}>
        {name}
      </Text>

      <Text style={styles.price}>{formattedPrice}</Text>

      <TouchableOpacity
        style={[styles.addBtn, quantityInCart > 0 && styles.addBtnActive]}
        onPress={onAdd}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={quantityInCart > 0 ? `Add more ${name}` : `Add ${name}`}
      >
        <Text style={[styles.addBtnText, quantityInCart > 0 && styles.addBtnTextActive]}>
          {quantityInCart > 0 ? `+ Add (${quantityInCart})` : '+ Add'}
        </Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: Platform.OS === 'web' ? 184 : 160,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    justifyContent: 'space-between',
  },
  imageFrame: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: spacing.xs,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  meta: {
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  name: {
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    lineHeight: 16,
    minHeight: 32,
  },
  price: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.black,
    color: colors.primary,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  addBtn: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnActive: {
    backgroundColor: colors.primary,
  },
  addBtnText: {
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.bold,
    color: colors.primary,
  },
  addBtnTextActive: {
    color: colors.surface,
  },
});
