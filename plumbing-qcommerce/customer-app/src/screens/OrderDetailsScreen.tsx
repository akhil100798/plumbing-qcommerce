import { StackScreenProps } from '@react-navigation/stack';
import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
  Alert,
} from 'react-native';

import { PrimaryButton } from '../components/common/PrimaryButton';
import { colors, spacing, typography } from '../theme';
import { AppStackParamList } from '../types/navigation';
import { OrderRepository } from '../services/orders/orderRepository';
import { apiClient } from '../services/apiClient';
import { SvgNavigationArrowLeft } from '../assets/svg';
import { WebContainer } from '../components/common/WebContainer';

type Props = StackScreenProps<AppStackParamList, 'OrderDetails'>;

export function OrderDetailsScreen({ route, navigation }: Props) {
  const { orderId, type } = route.params as { orderId: number; type: 'product' | 'service' };
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<any>(null);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [initiatingCod, setInitiatingCod] = useState(false);

  const handlePayCod = async () => {
    if (!order?.id || initiatingCod) return;
    setInitiatingCod(true);
    setFeedbackMessage('');
    try {
      await apiClient.post('/payments/initiate', { orderId: order.id, method: 'COD' });
      const refreshed = await OrderRepository.getServiceOrderById(order.id);
      setOrder(refreshed);
      setFeedbackMessage('Cash on Delivery selected. Pay your partner upon completion.');
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Unable to select Cash on Delivery.';
      setFeedbackMessage(msg);
    } finally {
      setInitiatingCod(false);
    }
  };

  useEffect(() => {
    const fetchOrderDetails = async () => {
      try {
        setLoading(true);
        if (type === 'product') {
          const details = await OrderRepository.getProductOrderDetails(orderId);
          setOrder(details);
        } else {
          const details = await OrderRepository.getServiceOrderById(orderId);
          setOrder(details);
        }
      } catch (err) {
        console.error('Failed to fetch order details', err);
        Alert.alert('Error', 'Failed to load order details.');
      } finally {
        setLoading(false);
      }
    };
    fetchOrderDetails();
  }, [orderId, type]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.container}>
        <WebContainer>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <SvgNavigationArrowLeft width={20} height={20} stroke={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Order Details</Text>
        </View>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Order not found.</Text>
        </View>
        </WebContainer>
      </SafeAreaView>
    );
  }

  const isProduct = type === 'product';
  const displayId = isProduct ? `PC-${order.id}` : `SO-${order.id}`;
  const status = order.status || 'PENDING';
  const dateStr = order.createdAt ? new Date(order.createdAt).toLocaleString() : 'Recent';

  // For products:
  const items = isProduct ? (order.items || []) : [];
  const itemTotal = isProduct 
    ? items.reduce((acc: number, curr: any) => acc + (curr.price * curr.quantity), 0)
    : 0;
  const deliveryFee = isProduct ? 25 : 0;
  const handlingFee = isProduct ? 10 : 0;
  const serviceTotalParts = [order.baseCharge, order.laborCharge, order.partsCharge, order.platformFee]
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > 0);
  const serviceTotal = Number(order.totalAmount) > 0
    ? Number(order.totalAmount)
    : serviceTotalParts.reduce((total: number, value: number) => total + value, 0);
  const grandTotal = isProduct
    ? Number(order.totalAmount) || (itemTotal + deliveryFee + handlingFee)
    : serviceTotal;
  const formattedTotal = grandTotal > 0 ? `₹${grandTotal}` : 'Quote pending';

  return (
    <SafeAreaView style={styles.container}>
      <WebContainer>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <SvgNavigationArrowLeft width={20} height={20} stroke={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Order Details</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.statusCard}>
          <Text style={styles.statusLabel}>Order Status</Text>
          <Text style={[styles.statusValue, status === 'CANCELLED' ? styles.statusCancelled : styles.statusDelivered]}>
            {status}
          </Text>
          <Text style={styles.orderMetaText}>Order ID: #{displayId}</Text>
          <Text style={styles.orderMetaText}>Placed on: {dateStr}</Text>
          {isProduct && order.storeName && (
            <Text style={styles.orderMetaText}>Store: {order.storeName}</Text>
          )}
        </View>

        {!isProduct && order.plumber && (
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>ASSIGNED PLUMBER</Text>
            <View style={styles.card}>
              <Text style={styles.addressName}>{order.plumber.fullName}</Text>
              <Text style={styles.addressLine}>Phone: {order.plumber.phone}</Text>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>DELIVERY / SERVICE DETAILS</Text>
          <View style={styles.card}>
            <Text style={styles.addressName}>{isProduct ? 'Delivery Address' : 'Service Address & Contact'}</Text>
            <Text style={styles.addressLine}>
              {isProduct
                ? order.addressLine1 || 'Standard Home Delivery'
                : [order.addressLine1, order.city, order.postalCode].filter(Boolean).join(', ') || 'Address shared on booking'}
            </Text>
            {!isProduct && order.contactPhone ? (
              <Text style={styles.addressLine}>Phone: {order.contactPhone}</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>{isProduct ? 'ITEMS ORDERED' : 'SERVICE DETAIL'}</Text>
          <View style={styles.card}>
            {isProduct ? (
              items.map((item: any, idx: number) => (
                <View key={idx} style={styles.itemRow}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName}>{item.productName}</Text>
                    <Text style={styles.itemQty}>Qty: {item.quantity}</Text>
                  </View>
                  <Text style={styles.itemPrice}>₹{item.price * item.quantity}</Text>
                </View>
              ))
            ) : (
              <View style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{order.description || 'Plumbing Service'}</Text>
                  <Text style={styles.itemQty}>Service Request</Text>
                </View>
                <Text style={styles.itemPrice}>{formattedTotal}</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>BILL DETAILS</Text>
          <View style={styles.card}>
            {isProduct ? (
              <>
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Item Total</Text>
                  <Text style={styles.billValue}>₹{itemTotal}</Text>
                </View>
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Delivery Fee</Text>
                  <Text style={styles.billValue}>₹{deliveryFee}</Text>
                </View>
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Handling Fee</Text>
                  <Text style={styles.billValue}>₹{handlingFee}</Text>
                </View>
              </>
            ) : (
              <>
                {(Number(order.baseCharge) > 0 || grandTotal === 0) && (
                  <View style={styles.billRow}>
                    <Text style={styles.billLabel}>Base Charge</Text>
                    <Text style={styles.billValue}>
                      {Number(order.baseCharge) > 0 ? `₹${order.baseCharge}` : 'Quote pending'}
                    </Text>
                  </View>
                )}
                {Number(order.laborCharge) > 0 && (
                  <View style={styles.billRow}>
                    <Text style={styles.billLabel}>Labor Charge</Text>
                    <Text style={styles.billValue}>₹{order.laborCharge}</Text>
                  </View>
                )}
                {Number(order.partsCharge) > 0 && (
                  <View style={styles.billRow}>
                    <Text style={styles.billLabel}>Parts Charge</Text>
                    <Text style={styles.billValue}>₹{order.partsCharge}</Text>
                  </View>
                )}
                {Number(order.platformFee) > 0 && (
                  <View style={styles.billRow}>
                    <Text style={styles.billLabel}>Platform Fee</Text>
                    <Text style={styles.billValue}>₹{order.platformFee}</Text>
                  </View>
                )}
              </>
            )}
            <View style={[styles.billRow, styles.billRowTotal]}>
              <Text style={styles.billTotalLabel}>Total Amount</Text>
              <Text style={styles.billTotalValue}>{formattedTotal}</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {!isProduct && status === 'COMPLETED' ? (
          <PrimaryButton
            title={initiatingCod ? 'Processing…' : 'Pay Cash on Delivery'}
            onPress={() => void handlePayCod()}
            loading={initiatingCod}
            disabled={initiatingCod}
            style={[styles.actionBtn, { marginBottom: spacing.sm }]}
          />
        ) : null}
        {status === 'CANCELLED' ? (
          <PrimaryButton
            title={isProduct ? 'Reorder Items' : 'Book Again'}
            onPress={() => {
              if (!isProduct) {
                navigation.navigate('BookPlumber');
              } else {
                setFeedbackMessage('Reorder is available from the catalog. Choose the items you need to continue.');
              }
            }}
            style={styles.actionBtn}
          />
        ) : (
          <TouchableOpacity
            style={styles.secondaryActionBtn}
            onPress={() => navigation.navigate('Support')}
            accessibilityRole="button"
            accessibilityLabel="Get Help / Support"
            activeOpacity={0.8}
          >
            <Text style={styles.secondaryActionBtnText}>Get Help / Support</Text>
          </TouchableOpacity>
        )}
        {feedbackMessage ? <Text accessibilityRole="alert" style={styles.feedbackMessage}>{feedbackMessage}</Text> : null}
      </View>
      </WebContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: typography.fontSize.md,
    color: colors.textMuted,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.layout,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  backButtonText: {
    fontSize: 22,
    color: colors.textPrimary,
    fontWeight: 'bold',
  },
  title: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  scrollContent: {
    padding: spacing.layout,
    paddingBottom: spacing.huge,
  },
  statusCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: spacing.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  statusLabel: {
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  statusValue: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.black,
    marginTop: 2,
    marginBottom: spacing.sm,
  },
  statusDelivered: {
    color: colors.success,
  },
  statusCancelled: {
    color: colors.error,
  },
  orderMetaText: {
    fontSize: typography.fontSize.xs,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.medium,
    marginTop: 2,
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.bold,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: spacing.md,
    padding: spacing.md,
  },
  addressName: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  addressLine: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.medium,
    lineHeight: 18,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  itemInfo: {
    flex: 1,
    marginRight: spacing.md,
  },
  itemName: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  itemQty: {
    fontSize: typography.fontSize.xs,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.medium,
    marginTop: 2,
  },
  itemPrice: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  billLabel: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.medium,
  },
  billValue: {
    fontSize: typography.fontSize.sm,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
  },
  billRowTotal: {
    borderTopWidth: 1.5,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    marginTop: spacing.xs,
  },
  billTotalLabel: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  billTotalValue: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.black,
    color: colors.primary,
  },
  footer: {
    padding: spacing.layout,
    borderTopWidth: 1.5,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  feedbackMessage: {
    marginTop: spacing.sm,
    color: colors.textSecondary,
    fontSize: typography.fontSize.xs,
    textAlign: 'center',
  },
  actionBtn: {
    width: '100%',
  },
  secondaryActionBtn: {
    width: '100%',
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionBtnText: {
    color: colors.primary,
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.bold,
  },
});
