import { StackScreenProps } from '@react-navigation/stack';
import React from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  SvgNavigationArrowLeft,
  SvgStatusCheckCircle,
  SvgPlumbingPipeLeak,
  SvgPlumbingTapRepair,
  SvgPlumbingToilet,
  SvgCategoriesWaterTanks,
  SvgPlumbingWaterPump,
  SvgPlumbingDrainage,
} from '../assets/svg';
import { PrimaryButton } from '../components/common/PrimaryButton';
import { WebContainer } from '../components/common/WebContainer';
import { borderRadius, colors, spacing, typography } from '../theme';
import { AppStackParamList } from '../types/navigation';

type Props = StackScreenProps<AppStackParamList, 'ServiceDetail'>;

interface ServiceMeta {
  description: string;
  included: string[];
}

const SERVICE_CONTENT: Record<string, ServiceMeta> = {
  pipe: {
    description: 'Fast leak detection and durable repair for concealed or exposed CPVC, UPVC, and GI water lines.',
    included: [
      'Pressure check and pinpoint leak inspection',
      'Joint tightening, clamp repair, or pipe section replacement',
      'Post-repair water flow and seepage test',
      'Cleanup of the immediate work area',
    ],
  },
  tap: {
    description: 'Repair or replacement of leaking, dripping, jammed, or loose taps, bibcocks, and mixers.',
    included: [
      'Cartridge, washer, and spindle inspection',
      'Tap repair or new faucet installation',
      'Thread sealing with PTFE tape for drip-free fit',
      'Leak verification under normal water pressure',
    ],
  },
  toilet: {
    description: 'Complete western and Indian toilet repairs including flush tanks, cisterns, jet sprays, and leaks.',
    included: [
      'Flush mechanism and inlet valve diagnosis',
      'Cistern repair, seat cover fitment, or blockage clearing',
      'Base seal and connector hose leak check',
      'Full flush and refill cycle test',
    ],
  },
  tank: {
    description: 'Overhead and sump tank inspection, inlet/float valve fixes, and overflow pipe repairs.',
    included: [
      'Float valve and inlet/outlet connection check',
      'Minor valve or connector replacement guidance',
      'Overflow and seepage inspection around tank lines',
      'Water level shut-off test',
    ],
  },
  motor: {
    description: 'Troubleshooting and repair support for domestic water booster pumps, motors, and priming issues.',
    included: [
      'Motor startup, pressure, and priming diagnosis',
      'Suction line and non-return valve inspection',
      'Electrical connection and float switch check',
      'Dry-run and water delivery verification',
    ],
  },
  drain: {
    description: 'Effective clearing for slow or blocked kitchen sinks, bathroom floor traps, and wash basin drains.',
    included: [
      'Drain trap and pipe blockage assessment',
      'Manual or tool-assisted clearing of clogs',
      'Odor-trap and drain cover re-seating',
      'Flow-rate test after clearing',
    ],
  },
};

function renderServiceIcon(category: string) {
  switch (category) {
    case 'pipe':
      return <SvgPlumbingPipeLeak width={32} height={32} stroke={colors.primary} />;
    case 'tap':
      return <SvgPlumbingTapRepair width={32} height={32} stroke={colors.primary} />;
    case 'toilet':
      return <SvgPlumbingToilet width={32} height={32} stroke={colors.primary} />;
    case 'tank':
      return <SvgCategoriesWaterTanks width={32} height={32} stroke={colors.primary} />;
    case 'motor':
      return <SvgPlumbingWaterPump width={32} height={32} stroke={colors.primary} />;
    case 'drain':
      return <SvgPlumbingDrainage width={32} height={32} stroke={colors.primary} />;
    default:
      return <SvgPlumbingPipeLeak width={32} height={32} stroke={colors.primary} />;
  }
}

export function ServiceDetailScreen({ route, navigation }: Props) {
  const { title, categoryValue } = route.params;
  const content = SERVICE_CONTENT[categoryValue] ?? SERVICE_CONTENT.pipe;

  const handleBookService = () => {
    navigation.navigate('PlumberConfirmation', {
      issueType: title,
      issueCategory: categoryValue,
      description: title,
      urgency: 'NORMAL',
      scheduledFor: null,
    });
  };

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
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.heroCard}>
            <View style={styles.iconCircle}>{renderServiceIcon(categoryValue)}</View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.description}>{content.description}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>What&apos;s Included</Text>
            {content.included.map((item, idx) => (
              <View key={idx} style={styles.bulletRow}>
                <SvgStatusCheckCircle width={18} height={18} stroke={colors.success} />
                <Text style={styles.bulletText}>{item}</Text>
              </View>
            ))}
          </View>

          <View style={styles.pricingCard}>
            <Text style={styles.pricingTitle}>Transparent Pricing</Text>
            <Text style={styles.pricingNote}>
              Quote confirmed before work begins • Pay via Cash on Delivery
            </Text>
            <Text style={styles.pricingSub}>
              Any replacement parts needed during repair are itemized and approved by you before installation.
            </Text>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <PrimaryButton
            title="Book Service"
            onPress={handleBookService}
            style={styles.ctaButton}
          />
        </View>
      </WebContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  headerTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    flex: 1,
  },
  scrollContent: {
    padding: spacing.layout,
    paddingBottom: spacing.huge,
    gap: spacing.md,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    alignItems: 'flex-start',
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: typography.fontSize.xl,
    fontWeight: typography.fontWeight.black,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  description: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    lineHeight: 21,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  bulletText: {
    flex: 1,
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  pricingCard: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
  },
  pricingTitle: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.bold,
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  pricingNote: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  pricingSub: {
    fontSize: typography.fontSize.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  footer: {
    padding: spacing.layout,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  ctaButton: {
    width: '100%',
    minHeight: 52,
  },
});
