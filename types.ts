
export interface Card {
  id: string;
  front: string;
  back: string;
  createdAt: number;
  
  // Leitner Data
  currentLevel: number; // 1 to 8
  nextReviewDate: number; // Timestamp
  isRetired: boolean; // Level 8 Success -> Heaven
  
  // Stats
  timesForgotten: number;
  timesRemembered: number;
}

export interface Deck {
  id: string;
  title: string;
  description?: string;
  cards: Card[];
  color: string; // TailWind class for accent
}

export enum Tab {
  HOME = 'home',
  ADD = 'add',
  STATS = 'stats',
}

export interface UserProfile {
  // Basic Info
  name: string;
  dob: string; // ISO YYYY-MM-DD
  joinedAt: number;
  
  // Onboarding Status
  onboardingCompleted: boolean;

  // Gamification
  streak: number;
  lastStudyDate: string; // ISO YYYY-MM-DD
  history: string[]; // Array of YYYY-MM-DD dates studied

  // Preferences
  reminderTime?: string; // HH:mm format (24h)
  notificationsEnabled: boolean;
}
