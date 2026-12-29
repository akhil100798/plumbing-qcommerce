import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => {
  const React = require('react');
  const make = (name: string) => (props: any) => React.createElement(name, props, props.children);
  return {
    Image: make('Image'),
    Platform: { OS: 'web' },
    StyleSheet: { create: (styles: any) => styles },
    Text: make('Text'),
    TouchableOpacity: make('TouchableOpacity'),
    View: make('View'),
  };
});

vi.mock('../../assets/svg', () => ({
  SvgEcommercePackage: (props: any) => {
    const React = require('react');
    return React.createElement('SvgEcommercePackage', props);
  },
}));

import { FeaturedProductCard } from './FeaturedProductCard';

function getTexts(renderer: TestRenderer.ReactTestRenderer): string[] {
  return renderer.root
    .findAllByType('Text' as any)
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === 'string');
}

describe('FeaturedProductCard', () => {
  it('renders real API product name, category, price, and fallback package icon when imageUrl is empty', async () => {
    const onAdd = vi.fn();
    const onPress = vi.fn();
    let renderer!: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <FeaturedProductCard
          id={1}
          name="Ashirvad CPVC Pipe 1 Inch (3m)"
          price={385}
          categoryName="Pipes"
          imageUrl={null}
          quantityInCart={0}
          onAdd={onAdd}
          onPress={onPress}
        />
      );
    });

    const texts = getTexts(renderer);
    expect(texts).toContain('Ashirvad CPVC Pipe 1 Inch (3m)');
    expect(texts).toContain('Pipes');
    expect(texts).toContain('₹385');
    expect(texts).toContain('+ Add');
    expect(renderer.root.findAllByType('SvgEcommercePackage' as any)).toHaveLength(1);
    expect(renderer.root.findAllByType('Image' as any)).toHaveLength(0);

    const buttons = renderer.root.findAllByType('TouchableOpacity' as any);
    await act(async () => {
      buttons[1].props.onPress();
    });
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('renders real Image when imageUrl is provided and displays cart quantity', async () => {
    let renderer!: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <FeaturedProductCard
          id={2}
          name="Brass Ball Valve 3/4 Inch"
          price={295}
          categoryName="Valves"
          imageUrl="https://cdn.example.com/ball-valve.jpg"
          quantityInCart={2}
          onAdd={vi.fn()}
          onPress={vi.fn()}
        />
      );
    });

    const texts = getTexts(renderer);
    expect(texts).toContain('+ Add (2)');
    expect(renderer.root.findAllByType('Image' as any)).toHaveLength(1);
    expect(renderer.root.findAllByType('SvgEcommercePackage' as any)).toHaveLength(0);
  });
});
