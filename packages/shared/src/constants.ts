import { PostType } from './enums';

export const PLATFORM_DISCLAIMER =
  'Final eligibility, application guidelines, prizes, and participation terms are determined solely by the official organizer/source. NxtOpp campus ambassadors curate and verify information in good faith from primary sources.';

export const POST_TYPE_LABELS: Record<PostType, string> = {
  [PostType.INTERNSHIP]: 'Internship',
  [PostType.HACKATHON]: 'Hackathon',
  [PostType.SCHOLARSHIP]: 'Scholarship',
  [PostType.RESEARCH_GRANT]: 'Research Grant',
  [PostType.COMPETITION]: 'Competition',
  [PostType.FELLOWSHIP]: 'Fellowship',
  [PostType.WORKSHOP]: 'Workshop',
  [PostType.CONFERENCE]: 'Conference',
  [PostType.HIRING_CHALLENGE]: 'Hiring Challenge'
};

export const DUPLICATE_DETECTION_CONFIG = {
  URL_WEIGHT: 0.5,
  TITLE_WEIGHT: 0.3,
  ORGANIZER_WEIGHT: 0.2,
  THRESHOLD_WARNING: 0.65,
  THRESHOLD_HIGH_MATCH: 0.85
};

