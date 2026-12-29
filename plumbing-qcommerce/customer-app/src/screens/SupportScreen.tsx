import { StackScreenProps } from '@react-navigation/stack';
import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { SupportOptionCard } from '../components/cards/SupportOptionCard';
import { borderRadius, colors, spacing, typography } from '../theme';
import { AppStackParamList } from '../types/navigation';
import {
  SvgNavigationArrowLeft,
  SvgNavigationChevronUp,
  SvgNavigationChevronDown,
  SvgActionsChat,
  SvgProfileEmail,
  SvgProfileDocumentLegal,
} from '../assets/svg';
import { WebContainer } from '../components/common/WebContainer';

type Props = StackScreenProps<AppStackParamList, 'Support'>;

interface FaqItem {
  id: string;
  q: string;
  a: string;
}

export function SupportScreen({ navigation }: Props) {
  const [faqs, setFaqs] = useState<FaqItem[]>([
    {
      id: 'f1',
      q: 'How fast will the plumber arrive?',
      a: 'Our quick plumber service matches you with the closest verified local expert. Average arrival time is between 10 to 15 minutes.',
    },
    {
      id: 'f2',
      q: 'What if the plumber requires extra materials?',
      a: 'If a repair requires parts (e.g. CPVC pipes, elbow joints, valves), the plumber will request them directly on their app. This appears as a "Material Approval" card in your app. Once paid, the supplies are delivered to your door in 15 minutes via our delivery network.',
    },
    {
      id: 'f3',
      q: 'How do returns and refunds work?',
      a: 'Any unused materials or cancelled bookings will be refunded back into your FixKart Wallet.',
    },
    {
      id: 'f4',
      q: 'Are plumber inspection fees fixed?',
      a: 'Yes, the base inspection and diagnosis fee is fixed at ₹199. Any extra labor or material pricing is fully itemized and approved by you in the app before work begins.',
    },
  ]);

  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);

  const toggleFaq = (id: string) => {
    setExpandedFaqId(expandedFaqId === id ? null : id);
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
        <Text style={styles.title}>Help & Support</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.sectionTitle}>Contact Channels</Text>
        <SupportOptionCard
          icon={<SvgActionsChat width={22} height={22} stroke={colors.primary} />}
          title="Chat with Us"
          description="Initiate an emergency live chat session with support agents"
          onPress={() => alert('Launching customer live support chat...')}
        />
        <SupportOptionCard
          icon={<SvgProfileEmail width={22} height={22} stroke={colors.primary} />}
          title="Email Support"
          description="Reach our support team at support@fixkart.in"
          onPress={() => alert('Support email: support@fixkart.in')}
        />
        <SupportOptionCard
          icon={<SvgProfileDocumentLegal width={22} height={22} stroke={colors.primary} />}
          title="Raise a Ticket"
          description="Report issues regarding order delivery shortages or service delays"
          onPress={() => alert('Opening ticket registration forms...')}
        />

        <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Frequently Asked Questions</Text>
        {faqs.map((faq) => {
          const expanded = expandedFaqId === faq.id;
          return (
            <View key={faq.id} style={styles.faqCard}>
              <TouchableOpacity
                style={styles.faqHeader}
                onPress={() => toggleFaq(faq.id)}
                activeOpacity={0.8}
              >
                <Text style={styles.faqQuestion}>{faq.q}</Text>
                {expanded ? (
                  <SvgNavigationChevronUp width={16} height={16} stroke={colors.textSecondary} />
                ) : (
                  <SvgNavigationChevronDown width={16} height={16} stroke={colors.textSecondary} />
                )}
              </TouchableOpacity>
              {expanded && (
                <View style={styles.faqAnswerContainer}>
                  <Text style={styles.faqAnswer}>{faq.a}</Text>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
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
    width: 44, height: 44, borderRadius: 22,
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
  sectionTitle: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.bold,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  faqCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
  },
  faqQuestion: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    flex: 1,
    marginRight: spacing.md,
  },
  faqArrow: {
    fontSize: 12,
    color: colors.textMuted,
  },
  faqAnswerContainer: {
    padding: spacing.md,
    paddingTop: 0,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  faqAnswer: {
    fontSize: typography.fontSize.xs,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.medium,
    lineHeight: 18,
    marginTop: spacing.sm,
  },
});
