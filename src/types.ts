export const SCRIPT_CATEGORIES = [
  'Universal Scripts',
  'Brookhaven',
  'Blox Fruits',
  'Pet Simulator',
  'Adopt Me',
  'Blade Ball',
  'Murder Mystery 2',
  'Rivals',
  'Da Hood',
  'Anime Games',
  'Simulator Scripts',
  'Admin Scripts',
  'GUI Scripts',
  'Farming Scripts',
  'Combat Scripts',
  'Utility Scripts',
  'Mobile Scripts',
  'Keyless Scripts',
] as const;

export type ScriptCategory = (typeof SCRIPT_CATEGORIES)[number];

export type SourcePlatform = 'ZERO MERCY Vault' | 'ZERO MERCY Index' | 'Community';

export interface ScriptPowers {
  movement: string[];
  combat: string[];
  farming: string[];
  visuals: string[];
  teleportation: string[];
  playerUtilities: string[];
  guiFeatures: string[];
  otherPowers: string[];
}

export interface ScriptEntry {
  id: string;
  externalId?: string;
  title: string;
  gameName: string;
  creator: string;
  sourcePlatform: SourcePlatform;
  sourceUrl: string;
  thumbnail: string;
  description: string;
  category: ScriptCategory;
  tags: string[];
  loadstring: string;
  fullSource: string;
  views: number;
  likes: number;
  keyless: boolean;
  mobileCompatible: boolean;
  verified: boolean;
  status: 'approved' | 'pending';
  updatedAt: string;
  powers: ScriptPowers;
}

export type ExecutorPlatform = 'Windows' | 'Android' | 'iOS' | 'macOS';

export interface ExecutorVersionLog {
  version: string;
  date: string;
  notes: string;
}

export interface ExecutorEntry {
  id: string;
  name: string;
  developer: string;
  latestVersion: string;
  platforms: ExecutorPlatform[];
  robloxCompatibility: string;
  executionLevel: string;
  uncRating: string;
  suncRating: string;
  pricing: 'Free' | 'Paid';
  keySystem: 'Keyless' | 'Key System';
  status: 'Active' | 'Updated' | 'Patched';
  thumbnail: string;
  officialWebsite: string;
  officialDownloadUrl: string;
  originalDownloadUrl?: string;
  releaseDate?: string;
  safetyNote?: string;
  description: string;
  installationSteps: string[];
  features: string[];
  versionHistory: ExecutorVersionLog[];
  popularityScore: number;
}

export interface RobloxGameEntry {
  id: string;
  placeId: string;
  name: string;
  genre: string;
  thumbnail: string;
  activePlayersLabel: string;
  robloxUrl: string;
  categoryFilter: string;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  authMethod: 'email' | 'username' | 'google';
  role: 'member' | 'admin';
  verified: boolean;
  createdAt: string;
  likedScriptIds: string[];
  bookmarkedScriptIds: string[];
  themePreference?: 'dark' | 'light';
}

export interface AnnouncementEntry {
  id: string;
  title: string;
  message: string;
  publishedAt: string;
  active: boolean;
}

export interface SyncLogEntry {
  id: string;
  platform: SourcePlatform;
  importedCount: number;
  duplicatesSkipped: number;
  status: 'success' | 'partial' | 'error';
  message: string;
  timestamp: string;
}

export interface SiteSettings {
  libraryTargetCount: number;
  autoSyncEnabled: boolean;
  maintenanceBanner: string;
  allowCommunityUploads: boolean;
  websiteStopped?: boolean;
  websitePrivate?: boolean;
  privateAccessMessage?: string;
  aiDisabled?: boolean;
  aiDisabledMessage?: string;
  readOnlyMode?: boolean;
  registrationsDisabled?: boolean;
  globalBroadcast?: string;
  globalBroadcastColor?: 'purple' | 'gold' | 'crimson' | 'emerald';
  siteTagline?: string;
}
