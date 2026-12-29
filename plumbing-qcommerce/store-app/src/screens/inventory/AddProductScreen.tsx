import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NavigationProp, useNavigation } from '@react-navigation/native';

import { StoreIcon } from '../../components/common/StoreIcon';
import { inventoryService } from '../../services/inventory/inventoryService';
import { borderRadius, colors, spacing, typography } from '../../theme';
import { Product } from '../../types';
import { AppStackParamList } from '../../types/navigation';

export function AddProductScreen() {
  const navigation = useNavigation<NavigationProp<AppStackParamList>>();
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [stockQty, setStockQty] = useState('');
  const [reorderLevel, setReorderLevel] = useState('5');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError('');
    try {
      const items = await inventoryService.getCatalogProducts();
      setCatalog(items);
    } catch (err: any) {
      setCatalog([]);
      setCatalogError(err?.message || 'Failed to load catalog products.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const selectedProduct = catalog.find((p) => p.id === selectedProductId) ?? null;

  const goBackToInventory = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Main', { screen: 'InventoryTab' });
  };

  const handleSave = async () => {
    if (isSubmitting) return;
    setFormError('');

    if (!selectedProduct) {
      setFormError('Please select a catalog product first.');
      return;
    }

    const trimmedQty = stockQty.trim();
    const parsedQty = Number(trimmedQty);
    if (!trimmedQty || !Number.isInteger(parsedQty) || parsedQty < 0) {
      setFormError('Please enter a valid initial stock quantity (0 or greater).');
      return;
    }

    const trimmedThreshold = reorderLevel.trim();
    const parsedThreshold = trimmedThreshold ? Number(trimmedThreshold) : 5;
    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 0) {
      setFormError('Reorder alert level must be a whole number (0 or greater).');
      return;
    }

    setIsSubmitting(true);
    try {
      await inventoryService.addCatalogProductToInventory({
        productId: selectedProduct.id,
        initialQuantity: parsedQty,
        lowStockThreshold: parsedThreshold,
      });
      goBackToInventory();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to add product to store inventory.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={goBackToInventory}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.headerButton}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <StoreIcon name="arrow-left" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Add Product</Text>
          <View style={styles.headerButton} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>Select Catalog Product</Text>
            <Text style={styles.sectionSubtitle}>
              Choose a product from the FixKart catalog to stock in your store.
            </Text>

            {loadingCatalog ? (
              <View style={styles.stateBox}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.stateText}>Loading catalog products...</Text>
              </View>
            ) : catalogError ? (
              <View style={styles.stateBox}>
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {catalogError}
                </Text>
                <TouchableOpacity
                  style={styles.retryButton}
                  onPress={() => void loadCatalog()}
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading catalog"
                >
                  <Text style={styles.retryButtonText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : catalog.length === 0 ? (
              <View style={styles.stateBox}>
                <Text style={styles.stateText}>No catalog products available yet.</Text>
              </View>
            ) : (
              <View style={styles.catalogList}>
                {catalog.map((product) => {
                  const active = product.id === selectedProductId;
                  return (
                    <TouchableOpacity
                      key={product.id}
                      style={[styles.catalogRow, active && styles.catalogRowActive]}
                      onPress={() => {
                        setSelectedProductId(product.id);
                        setFormError('');
                      }}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${product.name}`}
                    >
                      <View style={styles.catalogInfo}>
                        <Text style={[styles.catalogName, active && styles.catalogNameActive]} numberOfLines={2}>
                          {product.name}
                        </Text>
                        <Text style={styles.catalogMeta}>
                          {product.categoryName || 'General'}
                        </Text>
                      </View>
                      <Text style={styles.catalogPrice}>₹{Number(product.price).toFixed(2)}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <View style={styles.rowTwo}>
              <View style={styles.halfField}>
                <Text style={styles.fieldLabel}>
                  Stock Quantity <Text style={styles.asterisk}>*</Text>
                </Text>
                <TextInput
                  style={styles.input}
                  value={stockQty}
                  onChangeText={setStockQty}
                  keyboardType="number-pad"
                  placeholder="e.g. 20"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={styles.halfField}>
                <Text style={styles.fieldLabel}>Reorder Alert Level</Text>
                <TextInput
                  style={styles.input}
                  value={reorderLevel}
                  onChangeText={setReorderLevel}
                  keyboardType="number-pad"
                  placeholder="5"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            </View>

            {selectedProduct ? (
              <View style={styles.priceHint}>
                <Text style={styles.priceHintLabel}>Catalog Price</Text>
                <Text style={styles.priceHintValue}>₹{Number(selectedProduct.price).toFixed(2)}</Text>
              </View>
            ) : null}

            {formError ? (
              <Text accessibilityRole="alert" style={styles.formErrorText}>
                {formError}
              </Text>
            ) : null}
          </View>
        </ScrollView>

        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={[styles.saveButton, isSubmitting && styles.saveButtonDisabled]}
            onPress={() => void handleSave()}
            disabled={isSubmitting}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={isSubmitting ? 'Saving...' : 'Save Product to Inventory'}
          >
            <StoreIcon name="save" size={18} color={colors.surface} />
            <Text style={styles.saveButtonText}>
              {isSubmitting ? 'Saving...' : 'Save Product to Inventory'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: 24,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: spacing.md,
  },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  stateText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  errorText: {
    fontSize: 13,
    color: colors.error,
    textAlign: 'center',
    fontWeight: '600',
  },
  retryButton: {
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '700',
  },
  catalogList: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  catalogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    gap: spacing.sm,
  },
  catalogRowActive: {
    borderColor: colors.primary,
    backgroundColor: '#EFF6FF',
  },
  catalogInfo: {
    flex: 1,
  },
  catalogName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  catalogNameActive: {
    color: colors.primary,
  },
  catalogMeta: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  catalogPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  asterisk: {
    color: colors.error,
  },
  input: {
    height: 44,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    fontSize: 13,
    color: colors.textPrimary,
    backgroundColor: colors.background,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: spacing.md,
  },
  halfField: {
    flex: 1,
  },
  priceHint: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  priceHintLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  priceHintValue: {
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  formErrorText: {
    fontSize: 12,
    color: colors.error,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  bottomBar: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  saveButton: {
    height: 48,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: typography.fontWeight.bold,
    color: colors.surface,
  },
});

export default AddProductScreen;
