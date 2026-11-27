import { config } from '../config.js';
import { geminiAdapter } from './gemini.js';

const PROVIDERS = {
  gemini: geminiAdapter,
};

export function getAIProvider() {
  return PROVIDERS[config.aiProvider] || geminiAdapter;
}

export function getAIMode() {
  const provider = getAIProvider();
  return provider.isAvailable() ? 'gemini_live' : 'local_fallback';
}

export function getAIUsageMetrics() {
  const provider = getAIProvider();
  if (typeof provider.getUsageMetrics === 'function') {
    return provider.getUsageMetrics();
  }
  return {
    totalCalls: 0,
    liveSuccesses: 0,
    failovers: 0,
    failures: 0,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    lastModelUsed: null,
  };
}
