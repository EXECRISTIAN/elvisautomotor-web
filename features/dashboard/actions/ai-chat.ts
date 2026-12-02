'use server';

import { resolveSharedAiProvider } from '@/features/ai/resolveProvider';
import { keystoneContext } from '@/features/keystone/context';

// Configuration metadata only. Shared credentials are resolved inside /api/completion
// (Panel → Integraciones first, then the OPENROUTER_* environment variables).
export async function checkSharedKeysAvailable() {
  const resolved = await resolveSharedAiProvider(keystoneContext).catch(() => null);
  return {
    available: !!resolved,
    missing: {
      apiKey: !resolved,
      model: !resolved?.model,
      maxTokens: !resolved?.maxTokens,
    }
  };
}

export async function getSharedKeys() {
  const resolved = await resolveSharedAiProvider(keystoneContext).catch(() => null);
  return {
    available: !!resolved,
    model: resolved ? resolved.model : undefined,
  };
}
