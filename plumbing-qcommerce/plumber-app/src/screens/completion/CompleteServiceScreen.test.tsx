import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getJob: vi.fn(),
  getCurrentQuote: vi.fn(),
  completeService: vi.fn(),
  markCodCollected: vi.fn(),
  alert: vi.fn(),
}));

vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator',
  Alert: { alert: mocks.alert },
  Platform: { OS: 'ios', select: (obj: any) => obj.ios ?? obj.default },
  SafeAreaView: 'SafeAreaView',
  ScrollView: 'ScrollView',
  StyleSheet: { create: (v: unknown) => v },
  Text: 'Text',
  TouchableOpacity: 'TouchableOpacity',
  View: 'View',
}));
vi.mock('react-native-svg', () => ({
  default: 'Svg',
  Circle: 'Circle',
  Rect: 'Rect',
  Path: 'Path',
}));
vi.mock('../../components/common/AppHeader', () => ({ AppHeader: () => null }));
vi.mock('../../components/common/PrimaryButton', () => ({
  PrimaryButton: ({ title, onPress, disabled, testID, loading }: any) =>
    React.createElement('PrimaryButton', { title, onPress, disabled, testID, loading }),
}));
vi.mock('../../assets/svg', () => ({
  SvgActionCheck: () => null,
  SvgStatusAlert: () => null,
}));
vi.mock('../../services/jobs/phase2JobRepository', () => ({
  Phase2JobRepository: {
    getJob: mocks.getJob,
    getCurrentQuote: mocks.getCurrentQuote,
    completeService: mocks.completeService,
    uploadCompletionPhoto: vi.fn(),
  },
}));
vi.mock('../../services/jobs/jobService', () => ({
  jobService: {
    fetchActiveJob: vi.fn(),
    markCodCollected: mocks.markCodCollected,
  },
}));
vi.mock('../../services/api/axiosClient', () => ({
  apiClient: { post: vi.fn() },
}));

import { CompleteServiceScreen } from './CompleteServiceScreen';

const nav = { navigate: vi.fn(), goBack: vi.fn() };
const collectText = (node: any): string => {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  return collectText(node.children);
};

describe('CompleteServiceScreen COD cash collection', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mocks.getCurrentQuote.mockRejectedValue(new Error('no quote'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not render Confirm Cash Collected when status is COMPLETED', async () => {
    mocks.getJob.mockResolvedValue({ status: 'COMPLETED', totalAmount: 650 });
    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(
        <CompleteServiceScreen route={{ params: { jobId: '101' } }} navigation={nav} />
      );
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(renderer.root.findAllByProps({ testID: 'plumber-confirm-cod-btn' })).toHaveLength(0);
    renderer.unmount();
  });

  it('renders Confirm Cash Collected only for COD_PENDING and handles failure without faking PAID', async () => {
    mocks.getJob.mockResolvedValue({ status: 'COD_PENDING', totalAmount: 750 });
    mocks.markCodCollected.mockRejectedValue(
      new Error('COD cash collection was already confirmed for this order.')
    );
    mocks.alert.mockImplementation((_title: string, _msg: string, buttons: any[]) => {
      const confirm = buttons?.find((b) => b.text === 'Confirm Collected');
      confirm?.onPress?.();
    });

    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(
        <CompleteServiceScreen route={{ params: { jobId: '102' } }} navigation={nav} />
      );
    });
    await act(async () => {
      await Promise.resolve();
    });

    const codBtn = renderer.root.findByProps({ testID: 'plumber-confirm-cod-btn' });
    expect(codBtn.props.title).toBe('Confirm Cash Collected');

    await act(async () => {
      codBtn.props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    const text = collectText(renderer.toJSON()).replace(/\s+/g, ' ');
    expect(mocks.markCodCollected).toHaveBeenCalledWith(102);
    expect(text).toContain('COD cash collection was already confirmed for this order.');
    expect(text).not.toContain('Order marked PAID');
    expect(text).toContain('Server status: COD_PENDING');
    renderer.unmount();
  });

  it('disables Confirm Cash Collected while in-flight', async () => {
    mocks.getJob.mockResolvedValue({ status: 'COD_PENDING', totalAmount: 500 });
    let resolveCod!: (v: unknown) => void;
    mocks.markCodCollected.mockReturnValue(new Promise((res) => { resolveCod = res; }));
    mocks.alert.mockImplementation((_title: string, _msg: string, buttons: any[]) => {
      const confirm = buttons?.find((b) => b.text === 'Confirm Collected');
      confirm?.onPress?.();
    });

    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(
        <CompleteServiceScreen route={{ params: { jobId: '103' } }} navigation={nav} />
      );
    });
    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      renderer.root.findByProps({ testID: 'plumber-confirm-cod-btn' }).props.onPress();
    });

    expect(renderer.root.findByProps({ testID: 'plumber-confirm-cod-btn' }).props.disabled).toBe(true);

    await act(async () => {
      resolveCod({ status: 'COLLECTED_BY_PARTNER' });
      await Promise.resolve();
      await Promise.resolve();
    });
    renderer.unmount();
  });
});
