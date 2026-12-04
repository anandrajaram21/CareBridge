// Types and labels shared by the app and the API routes. No server or native imports here.

/** The kinds of help CareBridge sorts requests into (the original CareBridgeML labels). */
export const HELP_CATEGORIES = ['food', 'medicine', 'transportation', 'household', 'hygiene'] as const;
export type HelpCategory = (typeof HELP_CATEGORIES)[number];

/** `other`: none of the kinds above fits. `unclassified`: automatic sorting was off or failed. */
export const CATEGORIES = [...HELP_CATEGORIES, 'other', 'unclassified'] as const;
export type Category = (typeof CATEGORIES)[number];

export const URGENCIES = ['later', 'today', 'now'] as const;
export type Urgency = (typeof URGENCIES)[number];

export const REQUEST_STATUSES = ['open', 'fulfilled', 'cancelled'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REQUEST_SOURCES = ['voice', 'text'] as const;
export type RequestSource = (typeof REQUEST_SOURCES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  food: 'Food and groceries',
  medicine: 'Medicine',
  transportation: 'Transport',
  household: 'Household help',
  hygiene: 'Personal care',
  other: 'Other help',
  unclassified: 'Not sorted yet',
};

export const URGENCY_LABELS: Record<Urgency, string> = {
  later: 'In the next few days',
  today: 'Today',
  now: 'Right away',
};

export const STATUS_LABELS: Record<RequestStatus, string> = {
  open: 'Waiting for help',
  fulfilled: 'Done',
  cancelled: 'Cancelled',
};

/** Requests at or above this emergency probability show the "call emergency services" banner. */
export const EMERGENCY_THRESHOLD = 0.7;
export const EMERGENCY_NUMBER = '112';

export const MAX_RECORDING_SECONDS = 30;

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
};

export type HelpRequest = {
  id: string;
  text: string;
  transcript: string | null;
  language: string | null;
  languageName: string | null;
  source: RequestSource;
  category: Category;
  urgency: Urgency | null;
  emergency: boolean;
  classificationNote: string | null;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
};

export type AuthResponse = { token: string; user: User };
export type ApiError = { error: { code: string; message: string } };
