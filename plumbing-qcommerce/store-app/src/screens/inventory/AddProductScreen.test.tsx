import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGoBack = vi.fn();
const mockNavigate = vi.fn();
const mockGetCatalogProducts = vi.fn();
const mockAddCatalogProductToInventory = vi.fn();

vi.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    canGoBack: () => true,
    goBack: mockGoBack,
    navigate: mockNavigate,
  }),
}));

vi.mock('react-native', () => {
  const React = require('react');
  const make = (name: string) => (props: any) => React.createElement(name, props, props.children);
  return {
    ActivityIndicator: make('ActivityIndicator'),
    KeyboardAvoidingView: make('KeyboardAvoidingView'),
    Platform: { OS: 'web' },
    SafeAreaView: make('SafeAreaView'),
    ScrollView: make('ScrollView'),
    StatusBar: make('StatusBar'),
    StyleSheet: { create: (styles: any) => styles },
    Text: make('Text'),
    TextInput: make('TextInput'),
    TouchableOpacity: make('TouchableOpacity'),
    View: make('View'),
  };
});

vi.mock('../../components/common/StoreIcon', () => ({
  StoreIcon: (props: any) => {
    const React = require('react');
    return React.createElement('StoreIcon', props);
  },
}));

vi.mock('../../services/inventory/inventoryService', () => ({
  inventoryService: {
    getCatalogProducts: (...args: any[]) => mockGetCatalogProducts(...args),
    addCatalogProductToInventory: (...args: any[]) => mockAddCatalogProductToInventory(...args),
  },
}));

import { AddProductScreen } from './AddProductScreen';

function getTexts(renderer: TestRenderer.ReactTestRenderer): string[] {
  return renderer.root
    .findAllByType('Text' as any)
    .flatMap((n) => n.children)
    .filter((c): c is string => typeof c === 'string');
}

const sampleCatalog = [
  {
    id: 2,
    sku: 'CPVC-ELB90-1IN',
    name: 'CPVC 90° Elbow 1 Inch',
    description: 'Elbow fitting',
    price: 42,
    mrp: 42,
    imageUrl: '',
    categoryId: 2,
    categoryName: 'Fittings',
    stock: 0,
  },
];

describe('AddProductScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCatalogProducts.mockResolvedValue(sampleCatalog);
  });

  it('loads real catalog products and contains no hardcoded PVC Elbow mock defaults', async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<AddProductScreen />);
    });

    const texts = getTexts(renderer);
    expect(mockGetCatalogProducts).toHaveBeenCalledTimes(1);
    expect(texts).toContain('CPVC 90° Elbow 1 Inch');
    expect(texts).toContain('Fittings');
    expect(texts.join(' ')).not.toContain('PVC Elbow 1/2 Inch');
    expect(texts.join(' ')).not.toContain('FixKart Pro');
  });

  it('validates product selection and non-negative integer stock quantity', async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<AddProductScreen />);
    });

    const saveBtn = renderer.root
      .findAllByType('TouchableOpacity' as any)
      .find((b) => b.props.accessibilityLabel === 'Save Product to Inventory')!;

    await act(async () => {
      await saveBtn.props.onPress();
    });
    expect(getTexts(renderer)).toContain('Please select a catalog product first.');

    const productBtn = renderer.root
      .findAllByType('TouchableOpacity' as any)
      .find((b) => b.props.accessibilityLabel === 'Select CPVC 90° Elbow 1 Inch')!;
    await act(async () => {
      productBtn.props.onPress();
    });

    const stockInput = renderer.root.findAllByType('TextInput' as any)[0];
    await act(async () => {
      stockInput.props.onChangeText('-5');
    });
    await act(async () => {
      await saveBtn.props.onPress();
    });
    expect(getTexts(renderer)).toContain('Please enter a valid initial stock quantity (0 or greater).');
    expect(mockAddCatalogProductToInventory).not.toHaveBeenCalled();
  });

  it('posts real payload on save 200 and navigates back', async () => {
    mockAddCatalogProductToInventory.mockResolvedValue({ ...sampleCatalog[0], stock: 20 });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<AddProductScreen />);
    });

    const productBtn = renderer.root
      .findAllByType('TouchableOpacity' as any)
      .find((b) => b.props.accessibilityLabel === 'Select CPVC 90° Elbow 1 Inch')!;
    await act(async () => {
      productBtn.props.onPress();
    });

    const stockInput = renderer.root.findAllByType('TextInput' as any)[0];
    await act(async () => {
      stockInput.props.onChangeText('20');
    });

    const saveBtn = renderer.root
      .findAllByType('TouchableOpacity' as any)
      .find((b) => b.props.accessibilityLabel === 'Save Product to Inventory')!;
    await act(async () => {
      await saveBtn.props.onPress();
    });

    expect(mockAddCatalogProductToInventory).toHaveBeenCalledWith({
      productId: 2,
      initialQuantity: 20,
      lowStockThreshold: 5,
    });
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it('surfaces inline error on 409 conflict without navigating back', async () => {
    mockAddCatalogProductToInventory.mockRejectedValue(
      new Error('This product is already in your store inventory.')
    );
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<AddProductScreen />);
    });

    const productBtn = renderer.root
      .findAllByType('TouchableOpacity' as any)
      .find((b) => b.props.accessibilityLabel === 'Select CPVC 90° Elbow 1 Inch')!;
    await act(async () => {
      productBtn.props.onPress();
    });
    const stockInput = renderer.root.findAllByType('TextInput' as any)[0];
    await act(async () => {
      stockInput.props.onChangeText('10');
    });
    const saveBtn = renderer.root
      .findAllByType('TouchableOpacity' as any)
      .find((b) => b.props.accessibilityLabel === 'Save Product to Inventory')!;
    await act(async () => {
      await saveBtn.props.onPress();
    });

    expect(getTexts(renderer)).toContain('This product is already in your store inventory.');
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it('disables button while saving and prevents duplicate submits', async () => {
    let resolveSave!: (v: any) => void;
    mockAddCatalogProductToInventory.mockReturnValue(
      new Promise((resolve) => {
        resolveSave = resolve;
      })
    );

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<AddProductScreen />);
    });

    const productBtn = renderer.root
      .findAllByType('TouchableOpacity' as any)
      .find((b) => b.props.accessibilityLabel === 'Select CPVC 90° Elbow 1 Inch')!;
    await act(async () => {
      productBtn.props.onPress();
    });
    const stockInput = renderer.root.findAllByType('TextInput' as any)[0];
    await act(async () => {
      stockInput.props.onChangeText('15');
    });
    const saveBtn = renderer.root
      .findAllByType('TouchableOpacity' as any)
      .find((b) => b.props.accessibilityLabel === 'Save Product to Inventory')!;

    await act(async () => {
      void saveBtn.props.onPress();
    });

    expect(getTexts(renderer)).toContain('Saving...');
    const savingBtn = renderer.root
      .findAllByType('TouchableOpacity' as any)
      .find((b) => b.props.accessibilityLabel === 'Saving...')!;
    expect(savingBtn.props.disabled).toBe(true);

    await act(async () => {
      void savingBtn.props.onPress();
    });
    expect(mockAddCatalogProductToInventory).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveSave({ ...sampleCatalog[0], stock: 15 });
    });
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});
