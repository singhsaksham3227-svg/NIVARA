// =============================================================================
// RocketRide & AI Service Registry
// Supports Mock, Real Groq AI, and Live RocketRide Providers
// =============================================================================

import { IRocketRideProvider } from './types';
import { MockRocketRideProvider } from './mockProvider';
import { RocketRidePipelineClient } from './client';
import { GroqAIProvider } from './groqProvider';

export * from './types';
export { MockRocketRideProvider } from './mockProvider';
export { RocketRidePipelineClient } from './client';
export { GroqAIProvider } from './groqProvider';

export type ProviderType = 'mock' | 'real' | 'live';

let currentProvider: IRocketRideProvider = new MockRocketRideProvider();
let providerType: ProviderType = 'mock';
const providerListeners: (() => void)[] = [];

export function getRocketRideProvider(): IRocketRideProvider {
  return currentProvider;
}

export function setRocketRideProviderType(type: ProviderType): IRocketRideProvider {
  providerType = type;
  if (type === 'real') {
    currentProvider = new GroqAIProvider();
  } else if (type === 'live') {
    currentProvider = new RocketRidePipelineClient();
  } else {
    currentProvider = new MockRocketRideProvider();
  }
  providerListeners.forEach((fn) => fn());
  return currentProvider;
}

export function getRocketRideProviderType(): ProviderType {
  return providerType;
}

export function subscribeProviderChange(listener: () => void): () => void {
  providerListeners.push(listener);
  return () => {
    const idx = providerListeners.indexOf(listener);
    if (idx !== -1) providerListeners.splice(idx, 1);
  };
}
