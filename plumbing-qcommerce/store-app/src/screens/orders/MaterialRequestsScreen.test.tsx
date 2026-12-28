import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getMaterialRequests: vi.fn(),
  rejectOrder: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator',
  FlatList: ({ data, renderItem, ListEmptyComponent, ListFooterComponent }: any) =>
    React.createElement(
      'FlatList',
      null,
      data && data.length > 0
        ? data.map((item: any, idx: number) =>
            React.createElement(React.Fragment, { key: String(item.id ?? idx) }, renderItem({ item, index: idx }))
          )
        : ListEmptyComponent,
      ListFooterComponent
    ),
  Modal: ({ visible, children }: any) => (visible ? React.createElement('Modal', null, children) : null),
  SafeAreaView: 'SafeAreaView',
  StatusBar: 'StatusBar',
  StyleSheet: { create: (v: unknown) => v },
  Text: 'Text',
  TextInput: 'TextInput',
  TouchableOpacity: 'TouchableOpacity',
  View: 'View',
}));
vi.mock('../../components/common/StoreIcon', () => ({ StoreIcon: () => null }));
vi.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mocks.navigate,
    goBack: vi.fn(),
    canGoBack: () => false,
  }),
}));
vi.mock('../../services/orders/materialRequestService', () => ({
  materialRequestService: {
    getMaterialRequests: mocks.getMaterialRequests,
  },
}));
vi.mock('../../services/orders/ordersService', () => ({
  ordersService: {
    rejectOrder: mocks.rejectOrder,
  },
}));

import { MaterialRequestsScreen } from './MaterialRequestsScreen';

const findTouchableByText = (root: any, label: string) =>
  root.findAll((node: any) => typeof node.props?.onPress === 'function').find((node: any) => {
    const texts = node.findAll((n: any) => typeof n.props?.children === 'string');
    return texts.some((t: any) => t.props.children === label);
  });

describe('MaterialRequestsScreen reject modal flow', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens modal, keeps submit disabled for whitespace, populates chip, and refreshes on 200', async () => {
    mocks.getMaterialRequests.mockResolvedValue([
      {
        id: 88,
        serviceOrderId: 12,
        status: 'PENDING',
        totalAmount: 300,
        createdAt: new Date().toISOString(),
        plumberName: 'Partner A',
        items: [{ productId: 1, productName: 'PVC Pipe', quantity: 2, price: 150 }],
      },
    ]);
    mocks.rejectOrder.mockResolvedValue({ id: 88, status: 'CANCELLED' });

    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(<MaterialRequestsScreen />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    const rejectBtn = renderer.root.findByProps({ testID: 'store-reject-btn-88' });
    await act(async () => {
      rejectBtn.props.onPress();
    });

    expect(findTouchableByText(renderer.root, 'Confirm Reject').props.disabled).toBe(true);

    const input = renderer.root.findByProps({ placeholder: 'Custom rejection reason...' });
    await act(async () => {
      input.props.onChangeText('   ');
    });
    expect(findTouchableByText(renderer.root, 'Confirm Reject').props.disabled).toBe(true);

    const chipBtn = findTouchableByText(renderer.root, 'Out of stock');
    await act(async () => {
      chipBtn.props.onPress();
    });
    expect(renderer.root.findByProps({ placeholder: 'Custom rejection reason...' }).props.value).toBe('Out of stock');
    expect(findTouchableByText(renderer.root, 'Confirm Reject').props.disabled).toBe(false);

    await act(async () => {
      findTouchableByText(renderer.root, 'Confirm Reject').props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.rejectOrder).toHaveBeenCalledWith(88, 'Out of stock');
    expect(mocks.getMaterialRequests).toHaveBeenCalledTimes(2);
    renderer.unmount();
  });
});
