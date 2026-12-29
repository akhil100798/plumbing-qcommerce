import { StackScreenProps } from '@react-navigation/stack';
import React, { useEffect } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useIsFocused } from '@react-navigation/native';

import { NotificationCard } from '../components/cards/NotificationCard';
import { colors, spacing, typography } from '../theme';
import { AppStackParamList } from '../types/navigation';
import { RootState } from '../redux/store';
import { markAsRead, markAllRead, setNotifications } from '../redux/slices/notificationsSlice';
import { NotificationRepository } from '../services/notifications/notificationRepository';
import { SvgNavigationArrowLeft, SvgIllustrationsEmptyNotifications } from '../assets/svg';
import { WebContainer } from '../components/common/WebContainer';

type Props = StackScreenProps<AppStackParamList, 'Notifications'>;

export function NotificationsScreen({ navigation }: Props) {
  const dispatch = useDispatch();
  const isFocused = useIsFocused();
  const notifications = useSelector((state: RootState) => state.notifications.notifications);

  useEffect(() => {
    if (!isFocused) return;
    const fetchNotifications = async () => {
      try {
        const list = await NotificationRepository.getNotifications();
        dispatch(setNotifications(list));
      } catch (err) {
        console.error('Failed to load notifications', err);
      }
    };
    fetchNotifications();
  }, [isFocused, dispatch]);

  const handleMarkAllRead = async () => {
    try {
      await NotificationRepository.markAllAsRead();
      dispatch(markAllRead());
    } catch (err) {
      console.error('Failed to mark all read', err);
    }
  };

  const handleCardPress = async (id: string) => {
    try {
      await NotificationRepository.markAsRead(Number(id));
      dispatch(markAsRead(id));
    } catch (err) {
      console.error('Failed to mark notification read', err);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <WebContainer>
      <View style={styles.header}>
        <View style={styles.left}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <SvgNavigationArrowLeft width={20} height={20} stroke={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Notifications</Text>
        </View>
        {notifications.some((n) => !n.read) && (
          <TouchableOpacity onPress={handleMarkAllRead}>
            <Text style={styles.markReadText}>Mark all read</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {notifications.length === 0 ? (
          <View style={styles.emptyContainer}>
            <SvgIllustrationsEmptyNotifications width={110} height={90} />
            <Text style={styles.emptyTitle}>All caught up</Text>
            <Text style={styles.emptyText}>Updates about your bookings and orders will appear here.</Text>
          </View>
        ) : (
          notifications.map((item) => (
            <NotificationCard
              key={item.id}
              id={item.id}
              title={item.title}
              body={item.body}
              time={item.time}
              unread={!item.read}
              onPress={() => handleCardPress(item.id)}
            />
          ))
        )}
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
    justifyContent: 'space-between',
    paddingHorizontal: spacing.layout,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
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
  markReadText: {
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.bold,
    color: colors.primary,
  },
  scrollContent: {
    padding: spacing.layout,
    paddingBottom: spacing.huge,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.huge,
    paddingHorizontal: spacing.lg,
  },
  emptyTitle: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  emptyText: {
    fontSize: typography.fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
