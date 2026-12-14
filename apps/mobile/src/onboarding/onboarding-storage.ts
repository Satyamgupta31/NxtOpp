import { OnboardingDraft } from './onboarding-state';

const SERVICE_PREFIX = 'org.nxtopp.student.onboarding-draft';

// Dynamic safe load of Keychain for React Native runtime with fallback for Jest/Node
let Keychain: any = null;
try {
  Keychain = require('react-native-keychain');
} catch {
  Keychain = null;
}

// In-memory fallback for environments where Keychain is mocked or unavailable (e.g. Jest / Node)
const inMemoryDrafts: Record<string, string> = {};

function getServiceName(userId: string): string {
  return `${SERVICE_PREFIX}.${userId}`;
}

export async function saveOnboardingDraft(userId: string, draft: OnboardingDraft): Promise<void> {
  const serialized = JSON.stringify(draft);
  const service = getServiceName(userId);

  try {
    if (Keychain && typeof Keychain.setGenericPassword === 'function') {
      await Keychain.setGenericPassword('draft', serialized, {
        service,
        accessible: Keychain.ACCESSIBLE ? Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY : undefined
      });
    } else {
      inMemoryDrafts[userId] = serialized;
    }
  } catch {
    inMemoryDrafts[userId] = serialized;
  }
}

export async function getOnboardingDraft(userId: string): Promise<OnboardingDraft | null> {
  const service = getServiceName(userId);

  try {
    if (Keychain && typeof Keychain.getGenericPassword === 'function') {
      const credentials = await Keychain.getGenericPassword({ service });
      if (credentials && credentials.password) {
        return JSON.parse(credentials.password) as OnboardingDraft;
      }
    }

    if (inMemoryDrafts[userId]) {
      return JSON.parse(inMemoryDrafts[userId]) as OnboardingDraft;
    }

    return null;
  } catch {
    if (inMemoryDrafts[userId]) {
      try {
        return JSON.parse(inMemoryDrafts[userId]) as OnboardingDraft;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function clearOnboardingDraft(userId: string): Promise<void> {
  const service = getServiceName(userId);
  delete inMemoryDrafts[userId];

  try {
    if (Keychain && typeof Keychain.resetGenericPassword === 'function') {
      await Keychain.resetGenericPassword({ service });
    }
  } catch {
    // Ignore keychain cleanup errors
  }
}

