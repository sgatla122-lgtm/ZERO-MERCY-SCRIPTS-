import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AnnouncementEntry,
  ExecutorEntry,
  RobloxGameEntry,
  ScriptCategory,
  ScriptEntry,
  ScriptPowers,
  SiteSettings,
  SyncLogEntry,
  UserProfile,
} from '../src/types';
import { resolveRobloxPlaceId } from './robloxThumbs';
import {
  SEED_ANNOUNCEMENTS,
  SEED_EXECUTORS,
  SEED_GAMES,
  SEED_SCRIPTS,
  SEED_SETTINGS,
} from './seedData';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface SyncCursorState {
  scriptBloxPage: number;
  rscriptsPage: number;
  scriptBloxTotalPages: number;
  rscriptsTotalPages: number;
  scriptBloxBucketIdx?: number;
  scriptBloxBucketPage?: number;
  rscriptsOrderIdx?: number;
}

export interface StoreSchema {
  scripts: ScriptEntry[];
  executors: ExecutorEntry[];
  games: RobloxGameEntry[];
  users: StoredUser[];
  announcements: AnnouncementEntry[];
  syncLogs: SyncLogEntry[];
  settings: SiteSettings;
  adminPasscodeHash: string | null;
  ownerPasscodeHash?: string | null;
  syncCursor?: SyncCursorState;
}

export const TARGET_LIBRARY_SCRIPTS = 120000;

const DEFAULT_SYNC_CURSOR: SyncCursorState = {
  scriptBloxPage: 1,
  rscriptsPage: 1,
  scriptBloxTotalPages: 3861,
  rscriptsTotalPages: 2810,
  scriptBloxBucketIdx: 0,
  scriptBloxBucketPage: 1,
  rscriptsOrderIdx: 0,
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'zm-store.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export function safeUrl(raw: string | undefined | null, fallback = ''): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function signSessionToken(payload: {
  uid: string;
  role: 'member' | 'admin';
  exp: number;
}): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(
  token: string
): { uid: string; role: 'member' | 'admin'; exp: number } | null {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as {
      uid: string;
      role: 'member' | 'admin';
      exp: number;
    };
    if (!parsed.uid || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function publicUser(user: StoredUser): UserProfile {
  const { passwordHash: _ignored, ...safe } = user;
  return safe;
}

function createInitialStore(): StoreSchema {
  return {
    scripts: SEED_SCRIPTS,
    executors: SEED_EXECUTORS,
    games: SEED_GAMES,
    users: [],
    announcements: SEED_ANNOUNCEMENTS,
    syncLogs: [
      {
        id: 'sync-init',
        platform: 'ZERO MERCY Vault',
        importedCount: SEED_SCRIPTS.length,
        duplicatesSkipped: 0,
        status: 'success',
        message: 'Initial curated ZERO MERCY index loaded and deduplicated.',
        timestamp: new Date().toISOString(),
      },
    ],
    settings: SEED_SETTINGS,
    adminPasscodeHash: null,
    syncCursor: { ...DEFAULT_SYNC_CURSOR },
  };
}

let cachedStore: StoreSchema | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function isOriginalScriptThumb(thumb: string | undefined | null): boolean {
  if (!thumb || typeof thumb !== 'string') return false;
  if (thumb.startsWith('/api/roblox-thumb/')) return false;
  let decoded = thumb;
  try {
    decoded = decodeURIComponent(thumb);
  } catch {
    decoded = thumb;
  }
  const lower = decoded.toLowerCase();
  if (lower.includes('rbxcdn.com')) return false;
  if (lower.includes('rscripts.net/assets/games/')) return false;
  if (lower.includes('scriptblox.com/images/sb/rbx-')) return false;
  if (lower.includes('rscripts.net/assets/scripts/')) return true;
  if (lower.includes('scriptblox.com/images/sb/')) return true;
  return false;
}

function toProxyOrFallbackThumb(
  primaryUrl: string | undefined | null,
  _secondaryUrl: string | undefined | null,
  originBase: string,
  _placeId: string | number | undefined,
  _gameName: string
): string {
  if (!primaryUrl || typeof primaryUrl !== 'string') return '';
  const trimmed = primaryUrl.trim();
  if (!trimmed) return '';
  const full = trimmed.startsWith('http')
    ? trimmed
    : `${originBase}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
  try {
    const parsed = new URL(full);
    const host = parsed.hostname.toLowerCase();
    const pathLower = parsed.pathname.toLowerCase();
    if (
      parsed.protocol === 'https:' &&
      !pathLower.startsWith('/assets/games/') &&
      !pathLower.includes('/rbx-') &&
      !host.endsWith('.rbxcdn.com') &&
      (host === 'scriptblox.com' ||
        host === 'www.scriptblox.com' ||
        host === 'rscripts.net' ||
        host === 'www.rscripts.net')
    ) {
      return `/api/ext-thumb?url=${encodeURIComponent(parsed.toString())}`;
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizeBrandText(text: string | undefined): string {
  if (!text) return '';
  return text
    .replace(/scriptblox\.com/gi, 'zeromercy.vault')
    .replace(/rscripts\.net/gi, 'zeromercy.index')
    .replace(/script\s*blox/gi, 'ZERO MERCY Vault')
    .replace(/rs\s*scripts|rscripts/gi, 'ZERO MERCY Index')
    .replace(/98,899\+|98899\+|98,997\+|98997\+/g, '1,000,000+');
}

function sanitizeCreatorName(raw: string | undefined | null): string {
  const name = (raw || '').trim();
  if (!name) return 'ZERO MERCY Contributor';
  if (/script\s*blox|rs\s*scripts|rscripts/i.test(name)) {
    return 'ZERO MERCY Contributor';
  }
  return name;
}

function reconcileStoreThumbnails(store: StoreSchema): boolean {
  let changed = false;

  if (!store.syncCursor) {
    store.syncCursor = { ...DEFAULT_SYNC_CURSOR };
    changed = true;
  } else {
    if (typeof store.syncCursor.scriptBloxBucketIdx !== 'number') {
      store.syncCursor.scriptBloxBucketIdx = 0;
      changed = true;
    }
    if (typeof store.syncCursor.scriptBloxBucketPage !== 'number' || store.syncCursor.scriptBloxBucketPage < 1) {
      store.syncCursor.scriptBloxBucketPage = store.syncCursor.scriptBloxPage || 1;
      changed = true;
    }
    if (typeof store.syncCursor.rscriptsOrderIdx !== 'number') {
      store.syncCursor.rscriptsOrderIdx = 0;
      changed = true;
    }
    if (!store.syncCursor.scriptBloxTotalPages || store.syncCursor.scriptBloxTotalPages < 500) {
      store.syncCursor.scriptBloxTotalPages = 3861;
      changed = true;
    }
    if (!store.syncCursor.rscriptsTotalPages || store.syncCursor.rscriptsTotalPages < 500) {
      store.syncCursor.rscriptsTotalPages = 2810;
      changed = true;
    }
  }

  if (store.settings.libraryTargetCount < 99000) {
    store.settings.libraryTargetCount = 1000000;
    changed = true;
  }

  // Deduplicate any duplicate script IDs in the persisted vault
  const seenScriptIds = new Set<string>();
  const uniqueScripts: ScriptEntry[] = [];
  for (const s of store.scripts) {
    if (!s || !s.id || seenScriptIds.has(s.id)) {
      changed = true;
      continue;
    }
    seenScriptIds.add(s.id);
    uniqueScripts.push(s);
  }
  if (uniqueScripts.length !== store.scripts.length) {
    store.scripts = uniqueScripts;
    changed = true;
  }

  const seedGameMap = new Map(SEED_GAMES.map((g) => [g.id, g]));
  for (const game of store.games) {
    const seed = seedGameMap.get(game.id);
    if (seed) {
      if (game.thumbnail !== seed.thumbnail) {
        game.thumbnail = seed.thumbnail;
        changed = true;
      }
      if (!game.placeId) {
        game.placeId = seed.placeId;
        changed = true;
      }
    } else if (!game.thumbnail?.startsWith('/api/roblox-thumb/') && !game.thumbnail?.includes('rbxcdn.com')) {
      game.thumbnail = `/api/roblox-thumb/${game.placeId || resolveRobloxPlaceId(game.name)}?kind=thumb`;
      changed = true;
    }
  }

  const seedExecMap = new Map(SEED_EXECUTORS.map((e) => [e.id, e]));
  for (const exec of store.executors) {
    const seed = seedExecMap.get(exec.id);
    if (seed) {
      if (exec.thumbnail !== seed.thumbnail) {
        exec.thumbnail = seed.thumbnail;
        changed = true;
      }
      if (exec.description !== seed.description) {
        exec.description = seed.description;
        changed = true;
      }
      if (exec.officialWebsite !== seed.officialWebsite) {
        exec.officialWebsite = seed.officialWebsite;
        changed = true;
      }
      if (exec.officialDownloadUrl !== seed.officialDownloadUrl) {
        exec.officialDownloadUrl = seed.officialDownloadUrl;
        changed = true;
      }
      if (exec.originalDownloadUrl !== seed.originalDownloadUrl) {
        exec.originalDownloadUrl = seed.originalDownloadUrl;
        changed = true;
      }
      if (exec.releaseDate !== seed.releaseDate) {
        exec.releaseDate = seed.releaseDate;
        changed = true;
      }
      if (exec.safetyNote !== seed.safetyNote) {
        exec.safetyNote = seed.safetyNote;
        changed = true;
      }
    } else if (exec.thumbnail?.startsWith('/api/roblox-thumb/')) {
      exec.thumbnail = '';
      changed = true;
    }
  }

  const seedScriptMap = new Map(SEED_SCRIPTS.map((s) => [s.id, s]));
  for (const script of store.scripts) {
    const rawPlatform = script.sourcePlatform as string;
    const isSecondaryOrigin =
      rawPlatform === 'RS Scripts' || rawPlatform === 'ZERO MERCY Index';

    if (rawPlatform === 'ScriptBlox') {
      script.sourcePlatform = 'ZERO MERCY Vault';
      changed = true;
    } else if (rawPlatform === 'RS Scripts') {
      script.sourcePlatform = 'ZERO MERCY Index';
      changed = true;
    }

    const cleanedCreator = sanitizeCreatorName(script.creator);
    if (cleanedCreator !== script.creator) {
      script.creator = cleanedCreator;
      changed = true;
    }

    if (
      script.sourceUrl &&
      /scriptblox\.com|rscripts\.net/i.test(script.sourceUrl)
    ) {
      script.sourceUrl = '';
      changed = true;
    }

    const cleanedDesc = sanitizeBrandText(script.description);
    if (cleanedDesc !== script.description) {
      script.description = cleanedDesc;
      changed = true;
    }

    const seed = seedScriptMap.get(script.id);
    if (seed) {
      if (script.thumbnail !== seed.thumbnail) {
        script.thumbnail = seed.thumbnail;
        changed = true;
      }
    } else if (
      script.thumbnail &&
      (script.thumbnail.startsWith('/api/roblox-thumb/') ||
        script.thumbnail.startsWith('/src/assets/images/') ||
        script.thumbnail.includes('?kind=icon'))
    ) {
      script.thumbnail = '';
      changed = true;
    } else if (script.thumbnail && script.thumbnail.startsWith('https://')) {
      script.thumbnail = toProxyOrFallbackThumb(
        script.thumbnail,
        null,
        isSecondaryOrigin ? 'https://rscripts.net' : 'https://scriptblox.com',
        undefined,
        script.gameName
      );
      changed = true;
    } else if (script.thumbnail && !isOriginalScriptThumb(script.thumbnail)) {
      script.thumbnail = '';
      changed = true;
    }
  }

  for (const log of store.syncLogs) {
    const rawPlat = log.platform as string;
    if (rawPlat === 'ScriptBlox') {
      log.platform = 'ZERO MERCY Vault';
      changed = true;
    } else if (rawPlat === 'RS Scripts') {
      log.platform = 'ZERO MERCY Index';
      changed = true;
    }
    const cleanedMsg = sanitizeBrandText(log.message);
    if (cleanedMsg !== log.message) {
      log.message = cleanedMsg;
      changed = true;
    }
  }

  for (const ann of store.announcements) {
    const cleanedAnn = sanitizeBrandText(ann.message);
    if (cleanedAnn !== ann.message) {
      ann.message = cleanedAnn;
      changed = true;
    }
  }

  return changed;
}

export function getStore(): StoreSchema {
  if (cachedStore) return cachedStore;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as StoreSchema;
      if (parsed && Array.isArray(parsed.scripts)) {
        cachedStore = parsed;
        if (reconcileStoreThumbnails(cachedStore)) {
          saveStore(true);
        }
        return cachedStore;
      }
    }
  } catch {
    // Recreate store if unreadable
  }
  cachedStore = createInitialStore();
  saveStore(true);
  return cachedStore;
}

let saveInFlight = false;

export function saveStore(immediate = true): void {
  if (!cachedStore) return;
  const tmpPath = `${STORE_PATH}.tmp`;
  if (immediate) {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(tmpPath, JSON.stringify(cachedStore), 'utf8');
      fs.renameSync(tmpPath, STORE_PATH);
    } catch {
      // Non-fatal in read-only edge runtimes
    }
    return;
  }

  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (!cachedStore || saveInFlight) return;
    saveInFlight = true;
    fs.promises
      .mkdir(DATA_DIR, { recursive: true })
      .then(() => fs.promises.writeFile(tmpPath, JSON.stringify(cachedStore), 'utf8'))
      .then(() => fs.promises.rename(tmpPath, STORE_PATH))
      .catch(() => {})
      .finally(() => {
        saveInFlight = false;
      });
  }, 15_000);
}

function inferCategory(title: string, gameName: string, isKeyless: boolean): ScriptCategory {
  const combined = `${title} ${gameName}`.toLowerCase();
  if (combined.includes('blox fruit')) return 'Blox Fruits';
  if (combined.includes('brookhaven')) return 'Brookhaven';
  if (combined.includes('pet simulator')) return 'Pet Simulator';
  if (combined.includes('adopt me')) return 'Adopt Me';
  if (combined.includes('blade ball')) return 'Blade Ball';
  if (combined.includes('murder mystery') || combined.includes('mm2')) return 'Murder Mystery 2';
  if (combined.includes('rivals')) return 'Rivals';
  if (combined.includes('da hood')) return 'Da Hood';
  if (combined.includes('anime')) return 'Anime Games';
  if (combined.includes('simulator')) return 'Simulator Scripts';
  if (combined.includes('admin') || combined.includes('yield')) return 'Admin Scripts';
  if (combined.includes('farm') || combined.includes('auto')) return 'Farming Scripts';
  if (combined.includes('aim') || combined.includes('combat') || combined.includes('pvp')) return 'Combat Scripts';
  if (combined.includes('gui') || combined.includes('hub')) return 'GUI Scripts';
  if (combined.includes('mobile')) return 'Mobile Scripts';
  if (isKeyless && combined.includes('universal')) return 'Universal Scripts';
  if (isKeyless) return 'Keyless Scripts';
  return 'Utility Scripts';
}

function extractPowersFromText(title: string, desc: string): ScriptPowers {
  const text = `${title} ${desc}`.toLowerCase();
  const powers: ScriptPowers = {
    movement: ['noclip', 'fly', 'walkspeed', 'infjump'],
    combat: [],
    farming: [],
    visuals: [],
    teleportation: [],
    playerUtilities: ['fling', 'walkfling', 'antifling'],
    guiFeatures: [],
    otherPowers: [],
  };

  if (/speed|fly|noclip|jump|walkspeed/.test(text)) {
    powers.movement.push('fly speed boost', 'jump power control');
  }
  if (/aim|kill|parry|combat|silent|hitbox|trigger/.test(text)) {
    powers.combat.push('combat / aim assist', 'hitbox expander');
  }
  if (/farm|quest|raid|auto|fish|collect/.test(text)) {
    powers.farming.push('automated farming loop', 'auto collect / quest');
  }
  if (/esp|chams|highlight|tracer|radar|visual/.test(text)) {
    powers.visuals.push('esp', 'chams / player highlights');
  }
  if (/teleport|tp|server hop|waypoint/.test(text)) {
    powers.teleportation.push('goto player', 'waypoint teleport', 'server hop');
  }
  if (/afk|anti|rejoin|utility|dex|spy|admin|yield/.test(text)) {
    powers.playerUtilities.push('anti-afk', 'rejoin server', 'infinite yield bar');
  }
  if (/hub|gui|ui|menu/.test(text)) {
    powers.guiFeatures.push('draggable hub interface', 'command bar toggle');
  }

  return powers;
}

async function fetchWithTimeout(url: string, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ZeroMercyPlatform/1.0',
        Accept: 'application/json',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

interface ScriptBloxRawItem {
  _id?: string;
  slug?: string;
  title?: string;
  image?: string;
  game?: { name?: string; imageUrl?: string; gameId?: number | string };
  views?: number;
  likeCount?: number;
  script?: string;
  verified?: boolean;
  key?: boolean;
  isUniversal?: boolean;
  updatedAt?: string;
  createdAt?: string;
  owner?: { username?: string };
  credits?: string[];
}

interface RScriptsRawItem {
  _id?: string;
  title?: string;
  description?: string;
  image?: string;
  game?: { title?: string; imgurl?: string; gameLogo?: string; placeId?: string | number };
  user?: { username?: string };
  views?: number;
  likes?: number;
  rawScript?: string;
  script?: string;
  keySystem?: boolean;
  mobileReady?: boolean;
  verified?: boolean;
  lastUpdated?: string;
}

interface ScriptBloxBucket {
  kind: 'fetch' | 'search';
  params: string;
}

const SCRIPTBLOX_FETCH_VARIANTS: ScriptBloxBucket[] = [
  { kind: 'fetch', params: 'sortBy=updatedAt&order=desc' },
  { kind: 'fetch', params: 'sortBy=views&order=desc' },
  { kind: 'fetch', params: 'sortBy=likeCount&order=desc' },
  { kind: 'fetch', params: 'mode=free&sortBy=updatedAt&order=desc' },
  { kind: 'fetch', params: 'mode=free&sortBy=views&order=desc' },
  { kind: 'fetch', params: 'mode=paid&sortBy=updatedAt&order=desc' },
  { kind: 'fetch', params: 'sortBy=createdAt&order=desc' },
  { kind: 'fetch', params: 'sortBy=createdAt&order=asc' },
  { kind: 'fetch', params: 'sortBy=views&order=asc' },
  { kind: 'fetch', params: 'mode=free&sortBy=likeCount&order=desc' },
];

const SCRIPTBLOX_KEYWORDS = [
  'blox fruits', 'brookhaven', 'adopt me', 'pet simulator', 'blade ball',
  'murder mystery', 'mm2', 'da hood', 'rivals', 'bedwars', 'arsenal',
  'jailbreak', 'doors', 'evade', 'tower defense', 'anime defenders',
  'anime vanguards', 'anime champions', 'anime fighting', 'anime adventures',
  'king legacy', 'shindo life', 'yba', 'grand piece', 'all star',
  'fisch', 'sols rng', 'dress to impress', 'strongest battlegrounds',
  'jujutsu shenanigans', 'fruits battlegrounds', 'build a boat', 'slap battles',
  'bee swarm', 'combat warriors', 'phantom forces', 'counter blox',
  'bloxburg', 'livetopia', 'berry avenue', 'natural disaster', 'piggy',
  'rainbow friends', 'murderers vs sheriffs', 'kat', 'flee the facility',
  'forsaken', 'dead rails', 'grow a garden', 'steal a brainrot', 'blue lock',
  'haikyuu', 'fisch', 'pressure', 'regretevator', 'dandy', 'block tales',
  'deepwoken', 'type soul', 'peroxide', 'ro-ghoul', 'project slayers',
  'demonfall', 'aut', 'sakura stand', 'gpo', 'haze piece', 'meme sea',
  'pixel blade', 'volley', 'basketball', 'football', 'soccer', 'racing',
  'driving empire', 'car dealership', 'greenville', 'southwest florida',
  'emergency response', 'prison life', 'mad city', 'work at a pizza place',
  'royale high', 'speed run', 'obby', 'tower of hell', 'tycoon', 'simulator',
  'auto farm', 'autofarm', 'esp', 'aimbot', 'silent aim', 'fly', 'noclip',
  'speed', 'jump', 'teleport', 'hitbox', 'kill aura', 'auto parry',
  'auto collect', 'auto quest', 'auto raid', 'auto fish', 'auto hatch',
  'dupe', 'keyless', 'universal', 'admin', 'infinite yield', 'hub', 'gui',
  'mobile', 'op', 'script', 'v2', 'v3', 'update', 'new', 'free', 'best',
  'anti afk', 'server hop', 'walkspeed', 'fling', 'troll', 'fe', 'reanim',
  'animation', 'emote', 'shader', 'fps boost', 'lag', 'farm', 'quest',
  'raid', 'boss', 'chest', 'fruit', 'trade', 'egg', 'pet', 'coin', 'gem',
  'money', 'cash', 'xp', 'level', 'stats', 'skill', 'combo', 'parry',
  'block', 'dash', 'dodge', 'heal', 'god mode', 'invisible', 'chat',
  'sound', 'music', 'boombox', 'weapon', 'gun', 'sword', 'knife', 'bow',
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
  'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
];

const SCRIPTBLOX_BUCKETS: ScriptBloxBucket[] = [
  ...SCRIPTBLOX_FETCH_VARIANTS,
  ...Array.from(new Set(SCRIPTBLOX_KEYWORDS)).map((q) => ({
    kind: 'search' as const,
    params: `q=${encodeURIComponent(q)}`,
  })),
];

const RSCRIPTS_ORDER_SWEEPS: Array<{ orderBy: string; sort: string }> = [
  { orderBy: 'date', sort: 'desc' },
  { orderBy: 'views', sort: 'desc' },
  { orderBy: 'likes', sort: 'desc' },
  { orderBy: 'date', sort: 'asc' },
  { orderBy: 'views', sort: 'asc' },
  { orderBy: 'likes', sort: 'asc' },
];

const SB_MAX_BUCKET_PAGE = 480;

let activeSyncCount = 0;
let sbRateLimitUntil = 0;
let rsRateLimitUntil = 0;

export async function syncExternalPlatforms(
  query = '',
  pagesPerFeed = 6
): Promise<{
  importedCount: number;
  duplicatesSkipped: number;
  logs: SyncLogEntry[];
}> {
  const store = getStore();
  if (!store.syncCursor) {
    store.syncCursor = { ...DEFAULT_SYNC_CURSOR };
  }
  const cursor = store.syncCursor;
  if (typeof cursor.scriptBloxBucketIdx !== 'number') {
    cursor.scriptBloxBucketIdx = 0;
  }
  if (typeof cursor.scriptBloxBucketPage !== 'number' || cursor.scriptBloxBucketPage < 1) {
    cursor.scriptBloxBucketPage = cursor.scriptBloxPage || 1;
  }
  if (typeof cursor.rscriptsOrderIdx !== 'number') {
    cursor.rscriptsOrderIdx = 0;
  }

  const trimmedQuery = query.trim();
  const isSearch = trimmedQuery.length > 0;
  const batchPages = isSearch ? Math.min(2, pagesPerFeed) : Math.min(10, Math.max(1, pagesPerFeed));

  if (!isSearch && activeSyncCount > 0) {
    return { importedCount: 0, duplicatesSkipped: 0, logs: [] };
  }

  activeSyncCount++;
  const logs: SyncLogEntry[] = [];
  let totalImported = 0;
  let totalDupes = 0;
  const now = Date.now();

  try {
    const existingIds = new Set(store.scripts.map((s) => s.id));
    const existingSignatures = new Set(
      store.scripts.map((s) =>
        `${s.sourcePlatform}:${s.externalId || `${s.title.toLowerCase()}::${s.gameName.toLowerCase()}`}`
      )
    );
    const existingTitleGame = new Set(
      store.scripts.map((s) => `${s.title.trim().toLowerCase()}::${s.gameName.trim().toLowerCase()}`)
    );

    const newEntries: ScriptEntry[] = [];

    // 1. Primary vault multi-bucket feed (bypasses upstream page-500 ceiling cleanly)
    if (isSearch || now >= sbRateLimitUntil) {
      try {
        const encoded = encodeURIComponent(trimmedQuery);
        const bucketIdx = Math.abs(cursor.scriptBloxBucketIdx) % SCRIPTBLOX_BUCKETS.length;
        const activeBucket = SCRIPTBLOX_BUCKETS[bucketIdx];
        const startPage = isSearch ? 1 : Math.min(SB_MAX_BUCKET_PAGE, Math.max(1, cursor.scriptBloxBucketPage));
        const sbPages = Array.from({ length: batchPages }, (_, idx) => startPage + idx).filter(
          (p) => p <= SB_MAX_BUCKET_PAGE
        );

        const sbResponses = await Promise.all(
          sbPages.map(async (p) => {
            const url = encoded
              ? `https://scriptblox.com/api/script/search?q=${encoded}&page=${p}&max=20`
              : activeBucket.kind === 'search'
              ? `https://scriptblox.com/api/script/search?${activeBucket.params}&page=${p}&max=20`
              : `https://scriptblox.com/api/script/fetch?${activeBucket.params}&page=${p}&max=20`;
            try {
              const res = await fetchWithTimeout(url, 6500);
              if (!res.ok) return { ok: false as const, status: res.status, page: p };
              const json = (await res.json()) as {
                result?: { totalPages?: number; scripts?: ScriptBloxRawItem[] };
              };
              return {
                ok: true as const,
                page: p,
                totalPages: json?.result?.totalPages,
                scripts: json?.result?.scripts ?? [],
              };
            } catch {
              return { ok: false as const, status: 0, page: p };
            }
          })
        );

        let sbImported = 0;
        let sbSkipped = 0;
        let sbRateLimited = false;
        let sbHitEnd = false;
        let sbReturnedAny = false;
        let sbMaxReportedPages = 0;

        for (const pageResult of sbResponses) {
          if (!pageResult.ok) {
            if (pageResult.status === 429) {
              sbRateLimited = true;
            } else if (pageResult.status === 400) {
              sbHitEnd = true;
            }
            continue;
          }
          if (pageResult.totalPages && pageResult.totalPages > sbMaxReportedPages) {
            sbMaxReportedPages = pageResult.totalPages;
          }
          if (pageResult.scripts.length === 0) {
            sbHitEnd = true;
            continue;
          }
          sbReturnedAny = true;

          for (const item of pageResult.scripts) {
            const title = (item.title || '').trim();
            if (!title) continue;
            const gameName = item.isUniversal
              ? 'Universal'
              : item.game?.name?.trim() || 'Roblox Experience';
            const entryId = `sb-${item._id || crypto.randomUUID().slice(0, 8)}`;
            const extSig = `ZERO MERCY Vault:${item._id || title.toLowerCase()}`;
            const titleSig = `${title.toLowerCase()}::${gameName.toLowerCase()}`;

            if (existingIds.has(entryId) || existingSignatures.has(extSig) || existingTitleGame.has(titleSig)) {
              sbSkipped++;
              continue;
            }

            const thumbUrl = toProxyOrFallbackThumb(
              item.image,
              null,
              'https://scriptblox.com',
              undefined,
              gameName
            );
            const keyless = item.key === false;
            const originalCode =
              typeof item.script === 'string' && item.script.trim()
                ? item.script.trim()
                : item.slug
                ? `loadstring(game:HttpGet("https://scriptblox.com/raw/${item.slug}"))()`
                : '';

            const entry: ScriptEntry = {
              id: entryId,
              externalId: item._id,
              title,
              gameName,
              creator: sanitizeCreatorName(item.owner?.username || item.credits?.[0]),
              sourcePlatform: 'ZERO MERCY Vault',
              sourceUrl: '',
              thumbnail: thumbUrl,
              description: `Indexed in ZERO MERCY Vault for ${gameName}. Original thumbnail, loadstring, and creator attribution preserved.`,
              category: inferCategory(title, gameName, keyless),
              tags: [keyless ? 'Keyless' : 'Key System', item.verified ? 'Verified' : 'Synced'],
              loadstring: originalCode,
              fullSource: originalCode.length > 400 ? originalCode : '',
              views: Number(item.views || 0),
              likes: Number(item.likeCount || 0),
              keyless,
              mobileCompatible: true,
              verified: Boolean(item.verified),
              status: 'approved',
              updatedAt: (item.updatedAt || item.createdAt || new Date().toISOString()).slice(0, 10),
              powers: extractPowersFromText(title, gameName),
            };

            newEntries.push(entry);
            existingIds.add(entryId);
            existingSignatures.add(extSig);
            existingTitleGame.add(titleSig);
            sbImported++;
          }
        }

        if (!isSearch && activeBucket.kind === 'fetch' && sbMaxReportedPages > (cursor.scriptBloxTotalPages || 0)) {
          cursor.scriptBloxTotalPages = sbMaxReportedPages;
        }

        if (!isSearch) {
          if (sbRateLimited) {
            sbRateLimitUntil = Date.now() + 25_000;
          } else {
            const nextPage = startPage + batchPages;
            const bucketExhausted =
              sbHitEnd ||
              !sbReturnedAny ||
              nextPage > SB_MAX_BUCKET_PAGE ||
              (sbMaxReportedPages > 0 && nextPage > sbMaxReportedPages) ||
              (sbImported === 0 && sbSkipped >= 40);

            if (bucketExhausted) {
              cursor.scriptBloxBucketIdx = (bucketIdx + 1) % SCRIPTBLOX_BUCKETS.length;
              cursor.scriptBloxBucketPage = 1;
              cursor.scriptBloxPage = 1;
            } else {
              cursor.scriptBloxBucketPage = nextPage;
              cursor.scriptBloxPage = nextPage;
            }
          }
        }

        totalImported += sbImported;
        totalDupes += sbSkipped;
        logs.push({
          id: `sync-sb-${Date.now()}`,
          platform: 'ZERO MERCY Vault',
          importedCount: sbImported,
          duplicatesSkipped: sbSkipped,
          status: sbRateLimited ? 'partial' : 'success',
          message: sbRateLimited
            ? `ZERO MERCY Vault paused briefly after importing ${sbImported} scripts.`
            : `Synchronized ${sbImported} ZERO MERCY Vault scripts across ${sbPages.length} pages (${sbSkipped} duplicates skipped).`,
          timestamp: new Date().toISOString(),
        });
      } catch {
        logs.push({
          id: `sync-sb-${Date.now()}`,
          platform: 'ZERO MERCY Vault',
          importedCount: 0,
          duplicatesSkipped: 0,
          status: 'error',
          message: 'ZERO MERCY Vault feed temporarily unreachable from this host.',
          timestamp: new Date().toISOString(),
        });
      }
    }

    // 2. Secondary index multi-order v2 feed
    if (isSearch || now >= rsRateLimitUntil) {
      try {
        const encoded = encodeURIComponent(trimmedQuery);
        const orderIdx = Math.abs(cursor.rscriptsOrderIdx) % RSCRIPTS_ORDER_SWEEPS.length;
        const activeOrder = RSCRIPTS_ORDER_SWEEPS[orderIdx];
        const startPage = isSearch ? 1 : Math.max(1, cursor.rscriptsPage);
        const rsPages = Array.from({ length: batchPages }, (_, idx) => startPage + idx);

        const rsResponses = await Promise.all(
          rsPages.map(async (p) => {
            const url = `https://rscripts.net/api/v2/scripts?page=${p}&orderBy=${activeOrder.orderBy}&sort=${activeOrder.sort}${
              encoded ? `&q=${encoded}` : ''
            }`;
            try {
              const res = await fetchWithTimeout(url, 6500);
              if (!res.ok) return { ok: false as const, status: res.status };
              const json = (await res.json()) as {
                info?: { maxPages?: number };
                scripts?: RScriptsRawItem[];
              };
              return {
                ok: true as const,
                maxPages: json?.info?.maxPages,
                scripts: json?.scripts ?? [],
              };
            } catch {
              return { ok: false as const, status: 0 };
            }
          })
        );

        let rsImported = 0;
        let rsSkipped = 0;
        let rsRateLimited = false;
        let rsHitEnd = false;
        let rsReturnedAny = false;
        let rsMaxPages = 0;

        for (const pageResult of rsResponses) {
          if (!pageResult.ok) {
            if (pageResult.status === 429) {
              rsRateLimited = true;
            } else if (pageResult.status === 400 || pageResult.status === 404) {
              rsHitEnd = true;
            }
            continue;
          }
          if (pageResult.maxPages && pageResult.maxPages > rsMaxPages) {
            rsMaxPages = pageResult.maxPages;
          }
          if (pageResult.scripts.length === 0) {
            rsHitEnd = true;
            continue;
          }
          rsReturnedAny = true;

          for (const item of pageResult.scripts) {
            const title = (item.title || '').trim();
            if (!title) continue;
            const gameName = item.game?.title?.trim() || 'Universal';
            const rsEntryId = `rs-${item._id || crypto.randomUUID().slice(0, 8)}`;
            const extSig = `ZERO MERCY Index:${item._id || title.toLowerCase()}`;
            const titleSig = `${title.toLowerCase()}::${gameName.toLowerCase()}`;

            if (existingIds.has(rsEntryId) || existingSignatures.has(extSig) || existingTitleGame.has(titleSig)) {
              rsSkipped++;
              continue;
            }

            const rawCode = item.rawScript
              ? `loadstring(game:HttpGet("${item.rawScript}"))()`
              : (item.script || '').trim();
            const keyless = !item.keySystem;
            const thumbUrl = toProxyOrFallbackThumb(
              item.image,
              null,
              'https://rscripts.net',
              undefined,
              gameName
            );

            const entry: ScriptEntry = {
              id: rsEntryId,
              externalId: item._id,
              title,
              gameName,
              creator: sanitizeCreatorName(item.user?.username),
              sourcePlatform: 'ZERO MERCY Index',
              sourceUrl: '',
              thumbnail: thumbUrl,
              description:
                sanitizeBrandText(item.description?.trim().slice(0, 420)) ||
                `Indexed in ZERO MERCY Index for ${gameName}. Original thumbnail, loadstring, and creator attribution preserved.`,
              category: inferCategory(title, gameName, keyless),
              tags: [keyless ? 'Keyless' : 'Key System', item.mobileReady ? 'Mobile' : 'Desktop'],
              loadstring: rawCode,
              fullSource: rawCode.length > 400 ? rawCode : '',
              views: Number(item.views || 0),
              likes: Number(item.likes || 0),
              keyless,
              mobileCompatible: Boolean(item.mobileReady ?? true),
              verified: Boolean(item.verified),
              status: 'approved',
              updatedAt: item.lastUpdated ? item.lastUpdated.slice(0, 10) : new Date().toISOString().slice(0, 10),
              powers: extractPowersFromText(title, item.description || gameName),
            };

            newEntries.push(entry);
            existingIds.add(rsEntryId);
            existingSignatures.add(extSig);
            existingTitleGame.add(titleSig);
            rsImported++;
          }
        }

        if (!isSearch && rsMaxPages > (cursor.rscriptsTotalPages || 0)) {
          cursor.rscriptsTotalPages = rsMaxPages;
        }

        if (!isSearch) {
          if (rsRateLimited) {
            rsRateLimitUntil = Date.now() + 25_000;
          } else {
            const nextPage = startPage + batchPages;
            const maxLimit = rsMaxPages > 0 ? rsMaxPages : cursor.rscriptsTotalPages || 2810;
            if (rsHitEnd || !rsReturnedAny || nextPage > maxLimit) {
              cursor.rscriptsOrderIdx = (orderIdx + 1) % RSCRIPTS_ORDER_SWEEPS.length;
              cursor.rscriptsPage = 1;
            } else {
              cursor.rscriptsPage = nextPage;
            }
          }
        }

        totalImported += rsImported;
        totalDupes += rsSkipped;
        logs.push({
          id: `sync-rs-${Date.now()}`,
          platform: 'ZERO MERCY Index',
          importedCount: rsImported,
          duplicatesSkipped: rsSkipped,
          status: rsRateLimited ? 'partial' : 'success',
          message: rsRateLimited
            ? `ZERO MERCY Index paused briefly after importing ${rsImported} scripts.`
            : `Synchronized ${rsImported} ZERO MERCY Index scripts across ${rsPages.length} pages (${rsSkipped} duplicates skipped).`,
          timestamp: new Date().toISOString(),
        });
      } catch {
        logs.push({
          id: `sync-rs-${Date.now()}`,
          platform: 'ZERO MERCY Index',
          importedCount: 0,
          duplicatesSkipped: 0,
          status: 'error',
          message: 'ZERO MERCY Index feed temporarily unreachable from this host.',
          timestamp: new Date().toISOString(),
        });
      }
    }

    if (newEntries.length > 0) {
      store.scripts = [...newEntries, ...store.scripts];
    }

    store.syncLogs = [...logs, ...store.syncLogs].slice(0, 30);
    saveStore(false);

    return {
      importedCount: totalImported,
      duplicatesSkipped: totalDupes,
      logs,
    };
  } finally {
    activeSyncCount--;
  }
}

