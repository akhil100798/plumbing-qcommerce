import { StackScreenProps } from '@react-navigation/stack';
import React, { useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import MapView, { Marker, Polyline } from 'react-native-maps';

import { SecondaryButton } from '../components/common/SecondaryButton';
import { PrimaryButton } from '../components/common/PrimaryButton';
import { canUseDevMockFallbacks } from '../services/mockPolicy';
import { borderRadius, colors, spacing, typography } from '../theme';
import { AppStackParamList } from '../types/navigation';
import { AppIcon } from '../components/common/AppIcon';
import { LiveTrackingCard } from '../components/tracking/LiveTrackingCard';
import { TrackingStatusStepper } from '../components/tracking/TrackingStatusStepper';
import { PulsingLocationMarker } from '../components/tracking/PulsingLocationMarker';
import ArrowLeftIcon from '../assets/icons/arrow-left.svg';
import { OrderRepository } from '../services/orders/orderRepository';
import { CartRepository } from '../services/cart/cartRepository';

type Props = StackScreenProps<AppStackParamList, 'PlumberTracking'>;

const ACTIVE_ASSIGNED_STATUSES = new Set([
  'ACCEPTED',
  'IN_PROGRESS',
  'COMBINED_ORDER',
  'MATERIALS_REQUIRED',
  'WAITING_FOR_STORE',
  'READY_FOR_PRODUCT_PICKUP',
  'PLUMBER_COLLECTING_PRODUCTS',
  'PRODUCTS_COLLECTED',
  'RETURNING_TO_CUSTOMER',
  'WORK_RESUMED',
]);

interface MaterialPaymentRequest {
  productOrderId: number;
  serviceOrderId: number;
  plumberName: string;
  totalAmount: number;
}

export function PlumberTrackingScreen({ route, navigation }: Props) {
  const {
    orderId, plumberName, plumberPhone, estimatedArrivalAt, status,
    customerLatitude, customerLongitude, plumberLatitude, plumberLongitude,
    createdAt, assignedAt,
  } = route.params;
  const devMode = canUseDevMockFallbacks();
  const [currentOrderStatus, setCurrentOrderStatus] = useState(status);
  const isAssigned = Boolean(plumberName) && currentOrderStatus != null && ACTIVE_ASSIGNED_STATUSES.has(currentOrderStatus);
  const displayPlumberName = plumberName ?? 'Plumber unavailable';
  const trackingStatusText = isAssigned
    ? 'On the way to your location'
    : currentOrderStatus === 'CANCELLED'
      ? 'Booking cancelled'
      : currentOrderStatus === 'CUSTOMER_CONFIRMED' || currentOrderStatus === 'COMPLETED' || currentOrderStatus === 'PAID'
        ? 'Service completed'
        : 'Waiting for a plumber';

  const [materialRequest, setMaterialRequest] = useState<MaterialPaymentRequest | null>(null);
  const [isApproving, setIsApproving] = useState(false);

  // Poll for pending material requests every 10 seconds
  useEffect(() => {
    if (devMode) return; // skip in mock mode

    let cancelled = false;

    const poll = async () => {
      try {
        const requests = await OrderRepository.getCustomerMaterialRequests();
        if (cancelled) return;
        // Find a PENDING request for this service order
        const pending = (requests || []).find(
          (r: any) =>
            r.status === 'PENDING' &&
            (orderId == null || r.serviceOrderId === orderId)
        );
        if (pending) {
          setMaterialRequest({
            productOrderId: pending.id,
            serviceOrderId: pending.serviceOrderId,
            plumberName: pending.assignedPlumberName || plumberName || 'Your plumber',
            totalAmount: Number(pending.totalAmount || 0),
          });
        } else {
          setMaterialRequest(null);
        }
      } catch (err) {
        // Silently retain prior state during transient polling failure.
      }
    };

    poll();
    const interval = setInterval(poll, 10000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [orderId, plumberName, devMode]);

  useEffect(() => {
    if (!Number.isSafeInteger(orderId) || orderId <= 0) return;
    let cancelled = false;
    const refreshOrder = async () => {
      try {
        const order = await OrderRepository.getServiceOrderById(orderId);
        if (!cancelled) setCurrentOrderStatus(order.status);
      } catch {
        // Retain the last confirmed server state during a transient failure.
      }
    };
    void refreshOrder();
    const interval = setInterval(refreshOrder, 10000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [orderId]);

  const handleApproveMaterial = async () => {
    if (!materialRequest) return;
    setIsApproving(true);
    try {
      await CartRepository.confirmPayment(materialRequest.productOrderId);
      setMaterialRequest(null);
      Alert.alert(
        'Approved!',
        'Payment confirmed. Materials will be dispatched to your site shortly.'
      );
    } catch (err: any) {
      Alert.alert('Payment Failed', err?.message || 'Could not confirm payment. Please try again.');
    } finally {
      setIsApproving(false);
    }
  };

  const handleDeclineMaterial = async () => {
    if (!materialRequest) return;
    try {
      await CartRepository.releaseReservation(materialRequest.productOrderId);
      setMaterialRequest(null);
      Alert.alert('Declined', 'Material request declined.');
    } catch (err: any) {
      Alert.alert('Decline failed', err?.message || 'Could not decline material request on backend.');
    }
  };

  const handleCancelOrder = async () => {
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      navigation.navigate('Main');
      return;
    }
    try {
      await OrderRepository.cancelServiceOrder(orderId);
      setCurrentOrderStatus('CANCELLED');
      Alert.alert('Booking Cancelled', 'Your service booking has been cancelled.');
      navigation.navigate('Main');
    } catch (err: any) {
      Alert.alert('Cancel failed', err?.message || 'Could not cancel this booking on backend.');
    }
  };

  const steps = [
    'Booking Confirmed',
    'Plumber on the Way (Live assignment)',
    'Arrived & Work in Progress',
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <AppIcon icon={ArrowLeftIcon} size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Track Plumber</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.mapPanel}>
          {customerLatitude != null && customerLongitude != null && plumberLatitude != null && plumberLongitude != null ? (
            <MapView
              style={styles.map}
              initialRegion={{ latitude: customerLatitude, longitude: customerLongitude, latitudeDelta: 0.015, longitudeDelta: 0.015 }}
              scrollEnabled={false}
              zoomEnabled={false}
            >
              <Marker coordinate={{ latitude: customerLatitude, longitude: customerLongitude }} title="Your Location" />
              <Marker coordinate={{ latitude: plumberLatitude, longitude: plumberLongitude }} title={displayPlumberName}>
                <PulsingLocationMarker color={colors.warning} size={14} />
              </Marker>
              <Polyline coordinates={[{ latitude: customerLatitude, longitude: customerLongitude }, { latitude: plumberLatitude, longitude: plumberLongitude }]} strokeColor={colors.primary} strokeWidth={4} />
            </MapView>
          ) : <Text style={styles.mapUnavailable}>Map coordinates unavailable</Text>}
        </View>

        {/* Material Approval Card â€” shown when plumber requests parts */}
        {materialRequest && (
          <View style={styles.approvalCard}>
            <Text style={styles.approvalEyebrow}>âš ï¸ Parts Needed by Your Plumber</Text>
            <Text style={styles.approvalTitle}>{materialRequest.plumberName} needs supplies</Text>
            <Text style={styles.approvalMsg}>
              Your plumber has inspected the issue and requested additional materials to complete the job.
            </Text>
            <View style={styles.approvalAmountRow}>
              <Text style={styles.approvalLabel}>Total to Approve</Text>
              <Text style={styles.approvalAmount}>â‚¹{materialRequest.totalAmount}</Text>
            </View>
            <View style={styles.approvalActions}>
              <TouchableOpacity
                style={styles.declineBtn}
                onPress={handleDeclineMaterial}
              >
                <Text style={styles.declineBtnText}>Decline</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.approveBtn, isApproving && { opacity: 0.6 }]}
                onPress={handleApproveMaterial}
                disabled={isApproving}
              >
                {isApproving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.approveBtnText}>Approve Material Request</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={styles.cardContainer}>
           <LiveTrackingCard
             eta={estimatedArrivalAt || 'ETA unavailable'}
             statusText={trackingStatusText}
           name={displayPlumberName}
          role={isAssigned ? 'Assigned Plumber' : 'Awaiting assignment'}
          callDisabled={!plumberPhone}
          onCallPress={() => {
            if (!plumberPhone) return;
            Linking.openURL(`tel:${plumberPhone}`).catch(() => Alert.alert('Call failed'));
          }}
           onChatPress={() => navigation.navigate('Chat', { name: displayPlumberName, role: 'Plumber' })}
          />
        </View>

        <View style={styles.statusSection}>
          <Text style={styles.sectionTitle}>Service Progress</Text>
           <TrackingStatusStepper steps={steps} currentStep={isAssigned ? 1 : 0} />
           {currentOrderStatus === 'IN_PROGRESS' || currentOrderStatus === 'COMBINED_ORDER' ? (
             <PrimaryButton title="View diagnosis & labor quote" onPress={() => navigation.navigate('ServiceDiagnosis', { orderId, plumberName })} />
           ) : null}
           {currentOrderStatus === 'COMPLETED' ? (
             <View style={styles.completedBanner}>
               <Text style={styles.completedBannerTitle}>Repair Complete!</Text>
               <Text style={styles.completedBannerSub}>
                 Your plumber marked the repair complete. Please confirm the service and rate your plumber.
               </Text>
               <PrimaryButton
                 title="Confirm & Rate Service"
                 onPress={() =>
                   navigation.navigate('ServiceCompletion', {
                     orderId,
                     plumberName: displayPlumberName,
                   })
                 }
                 style={styles.reviewBtn}
               />
             </View>
           ) : null}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {currentOrderStatus === 'COMPLETED' ? (
          <PrimaryButton
            title="Review & Complete Service"
            onPress={() =>
              navigation.navigate('ServiceCompletion', {
                orderId,
                plumberName: displayPlumberName,
              })
            }
            style={styles.simulateBtn}
          />
        ) : null}
        {devMode && (
          <SecondaryButton
            title="Simulate Material Request (Dev Only)"
            onPress={() => navigation.navigate('MaterialApproval', { serviceOrderId: orderId, plumberName: displayPlumberName })}
            style={styles.simulateBtn}
          />
        )}
        {currentOrderStatus !== 'COMPLETED' && currentOrderStatus !== 'PAID' && currentOrderStatus !== 'CANCELLED' ? (
          <SecondaryButton title="Cancel Booking" onPress={handleCancelOrder} textColor={colors.error} outlineColor={colors.error} style={styles.cancelBtn} />
        ) : null}
        <SecondaryButton title="Return to Home" onPress={() => navigation.navigate('Main')} textColor={colors.textSecondary} outlineColor={colors.border} style={styles.cancelBtn} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.layout, paddingVertical: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.md },
  backButton: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  title: { fontSize: typography.fontSize.lg, fontWeight: typography.fontWeight.bold, color: colors.textPrimary },
  scrollContent: { padding: spacing.layout, paddingBottom: spacing.huge },
  map: { ...StyleSheet.absoluteFillObject },
  mapPanel: { height: 250, borderRadius: borderRadius.md, backgroundColor: '#DBEAFE', marginBottom: spacing.lg, justifyContent: 'center', overflow: 'hidden' },
  mapUnavailable: { textAlign: 'center', color: colors.textSecondary, fontSize: typography.fontSize.sm },
  cardContainer: { marginBottom: spacing.lg },
  statusSection: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: borderRadius.md, padding: spacing.md },
  sectionTitle: { fontSize: typography.fontSize.md, fontWeight: typography.fontWeight.bold, color: colors.textPrimary, marginBottom: spacing.md },
  footer: { padding: spacing.layout, borderTopWidth: 1.5, borderTopColor: colors.border, backgroundColor: colors.surface, gap: spacing.sm },
  simulateBtn: { width: '100%' },
  cancelBtn: { width: '100%' },
  // Material Approval Card
  approvalCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  approvalEyebrow: { fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.bold, color: '#92400E', marginBottom: spacing.xs },
  approvalTitle: { fontSize: typography.fontSize.md, fontWeight: typography.fontWeight.bold, color: colors.textPrimary, marginBottom: spacing.xs },
  approvalMsg: { fontSize: typography.fontSize.xs, color: colors.textSecondary, lineHeight: 18, marginBottom: spacing.md },
  approvalAmountRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  approvalLabel: { fontSize: typography.fontSize.sm, color: colors.textSecondary, fontWeight: typography.fontWeight.medium },
  approvalAmount: { fontSize: typography.fontSize.lg, fontWeight: typography.fontWeight.black, color: colors.primary },
  approvalActions: { flexDirection: 'row', gap: spacing.sm },
  declineBtn: { flex: 1, borderWidth: 1.5, borderColor: colors.border, borderRadius: borderRadius.sm, paddingVertical: spacing.sm, alignItems: 'center' },
  declineBtnText: { fontSize: typography.fontSize.sm, color: colors.textSecondary, fontWeight: typography.fontWeight.medium },
  approveBtn: { flex: 2, backgroundColor: colors.primary, borderRadius: borderRadius.sm, paddingVertical: spacing.sm, alignItems: 'center' },
  approveBtnText: { fontSize: typography.fontSize.sm, color: '#FFFFFF', fontWeight: typography.fontWeight.bold },
  completedBanner: {
    backgroundColor: colors.successLight,
    borderWidth: 1.5,
    borderColor: colors.success,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginTop: spacing.md,
    alignItems: 'center',
  },
  completedBannerTitle: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.success,
    marginBottom: spacing.xs,
  },
  completedBannerSub: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  reviewBtn: {
    width: '100%',
  },
});
