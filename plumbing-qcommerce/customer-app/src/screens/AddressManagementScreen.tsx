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

import { AddressCard } from '../components/cards/AddressCard';
import { AddressForm } from '../components/address/AddressForm';
import { PrimaryButton } from '../components/common/PrimaryButton';
import { addAddress, deleteAddress, setSelectedAddress, setAddresses } from '../redux/slices/addressSlice';
import { AddressRepository } from '../services/address/addressRepository';
import { getAuthToken } from '../services/apiClient';
import { RootState } from '../redux/store';
import { borderRadius, colors, spacing, typography } from '../theme';
import { AppStackParamList } from '../types/navigation';
import { SvgNavigationArrowLeft } from '../assets/svg';
import { WebContainer } from '../components/common/WebContainer';

type Props = StackScreenProps<AppStackParamList, 'AddressManagement'>;

export function AddressManagementScreen({ navigation, route }: Props) {
  const dispatch = useDispatch();
  const { addresses, selectedId } = useSelector((state: RootState) => state.address);
  const [accessMessage, setAccessMessage] = React.useState('');
  const [showForm, setShowForm] = React.useState(Boolean(route.params?.openAddForm));

  useEffect(() => {
    if (route.params?.openAddForm) {
      setShowForm(true);
    }
  }, [route.params?.openAddForm]);

  useEffect(() => {
    const fetchAddresses = async () => {
      const token = await getAuthToken();
      if (!token) {
        setAccessMessage('Sign in is required to manage saved addresses.');
        return;
      }
      try {
        const list = await AddressRepository.getAddresses();
        dispatch(setAddresses(list.map((addr) => ({
          id: addr.id,
          label: addr.label,
          name: addr.name,
          addressLine: addr.addressLine,
          phone: addr.phone,
        }))));
      } catch (err) {
        console.error('Failed to fetch addresses', err);
        setAccessMessage('Unable to load saved addresses. Please retry after signing in.');
      }
    };
    fetchAddresses();
  }, [dispatch]);

  const handleSaveAddress = async (address: Parameters<typeof AddressRepository.addAddress>[0]) => {
    const token = await getAuthToken();
    if (!token) {
      setAccessMessage('Sign in is required to manage saved addresses.');
      return;
    }
    const saved = await AddressRepository.addAddress(address);
    dispatch(addAddress({ id: saved.id, label: saved.label, name: saved.name, addressLine: saved.addressLine, phone: saved.phone }));
    setShowForm(false);
  };

  const handleDelete = async (id: number) => {
    try {
      await AddressRepository.deleteAddress(id);
      dispatch(deleteAddress(id));
    } catch (err) {
      console.error('Failed to delete address', err);
    }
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
        <Text style={styles.title}>Saved Addresses</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.sectionTitle}>Default Delivery Address</Text>
        {accessMessage ? <Text style={styles.accessMessage}>{accessMessage}</Text> : null}
        {showForm ? <AddressForm onSave={handleSaveAddress} onCancel={() => setShowForm(false)} /> : null}
        {addresses.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No saved addresses found.</Text>
          </View>
        ) : (
          addresses.map((item) => (
            <View key={item.id} style={styles.cardWrapper}>
              <AddressCard
                id={item.id}
                label={item.label}
                name={item.name}
                addressLine={item.addressLine}
                phone={item.phone}
                selected={selectedId === item.id}
                onSelect={() => dispatch(setSelectedAddress(item.id))}
              />
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => handleDelete(item.id)}
              >
                <Text style={styles.deleteText}>Delete</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton
          title="+ Add New Address"
          onPress={() => setShowForm(true)}
          disabled={showForm}
          style={styles.addBtn}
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
  cardWrapper: {
    position: 'relative',
    marginBottom: spacing.sm,
  },
  deleteBtn: {
    position: 'absolute',
    right: spacing.md,
    top: spacing.md,
    backgroundColor: colors.errorLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    minHeight: 44,
    minWidth: 60,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  deleteText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: colors.error,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.huge,
  },
  emptyText: {
    fontSize: typography.fontSize.sm,
    color: colors.textMuted,
  },
  accessMessage: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  footer: {
    padding: spacing.layout,
    borderTopWidth: 1.5,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  addBtn: {
    width: '100%',
  },
});
