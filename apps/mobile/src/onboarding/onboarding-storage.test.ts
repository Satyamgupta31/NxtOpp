import {
  clearOnboardingDraft,
  getOnboardingDraft,
  saveOnboardingDraft
} from './onboarding-storage';
import { INITIAL_ONBOARDING_DRAFT, OnboardingDraft } from './onboarding-state';

describe('onboarding-storage', () => {
  const userId = 'test-user-uuid-1';
  const sampleDraft: OnboardingDraft = {
    ...INITIAL_ONBOARDING_DRAFT,
    step: 3,
    degree: 'B.Sc',
    department: 'Physics',
    skills: ['Python', 'Data Analysis']
  };

  beforeEach(async () => {
    await clearOnboardingDraft(userId);
  });

  it('returns null when no draft has been saved', async () => {
    const draft = await getOnboardingDraft(userId);
    expect(draft).toBeNull();
  });

  it('persists and retrieves onboarding draft by user ID', async () => {
    await saveOnboardingDraft(userId, sampleDraft);
    const retrieved = await getOnboardingDraft(userId);
    expect(retrieved).not.toBeNull();
    expect(retrieved?.step).toBe(3);
    expect(retrieved?.degree).toBe('B.Sc');
    expect(retrieved?.skills).toEqual(['Python', 'Data Analysis']);
  });

  it('keeps drafts isolated across different user IDs', async () => {
    const userA = 'user-a';
    const userB = 'user-b';
    await saveOnboardingDraft(userA, { ...sampleDraft, degree: 'B.Tech' });
    await saveOnboardingDraft(userB, { ...sampleDraft, degree: 'M.Tech' });

    const draftA = await getOnboardingDraft(userA);
    const draftB = await getOnboardingDraft(userB);

    expect(draftA?.degree).toBe('B.Tech');
    expect(draftB?.degree).toBe('M.Tech');
  });

  it('clears draft when setup is completed or reset', async () => {
    await saveOnboardingDraft(userId, sampleDraft);
    expect(await getOnboardingDraft(userId)).not.toBeNull();

    await clearOnboardingDraft(userId);
    expect(await getOnboardingDraft(userId)).toBeNull();
  });
});

