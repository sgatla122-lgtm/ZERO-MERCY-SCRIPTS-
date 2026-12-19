import fs from 'node:fs';
import path from 'node:path';

const universeCache = new Map<string, string>();
const imageUrlCache = new Map<string, string>();
const imageBufferCache = new Map<string, { buf: Buffer; contentType: string }>();

const PLACE_MAP: Array<{ match: RegExp; placeId: string }> = [
  { match: /blox\s*fruit/i, placeId: '2753915549' },
  { match: /brookhaven/i, placeId: '4924922222' },
  { match: /rivals/i, placeId: '17625359962' },
  { match: /blade\s*ball/i, placeId: '13772394625' },
  { match: /murder\s*mystery|mm2/i, placeId: '142823291' },
  { match: /adopt\s*me/i, placeId: '920587237' },
  { match: /pet\s*sim/i, placeId: '8737899170' },
  { match: /da\s*hood/i, placeId: '2788229376' },
  { match: /fisch/i, placeId: '16732694052' },
  { match: /anime\s*defend/i, placeId: '17017769292' },
  { match: /doors/i, placeId: '6516141723' },
  { match: /bedwars/i, placeId: '6872265039' },
  { match: /arsenal/i, placeId: '286090429' },
  { match: /jailbreak/i, placeId: '606849621' },
  { match: /tower\s*of\s*hell/i, placeId: '1962086868' },
  { match: /build\s*a\s*boat/i, placeId: '537413528' },
  { match: /prison\s*life/i, placeId: '155615604' },
  { match: /baseplate|dex|developer/i, placeId: '4483381587' },
];

export function resolveRobloxPlaceId(gameName: string): string {
  for (const entry of PLACE_MAP) {
    if (entry.match.test(gameName)) return entry.placeId;
  }
  return '1818'; // Classic Roblox Crossroads
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4500): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ZeroMercyHub/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function getRobloxThumbnailBuffer(
  placeId: string,
  kind: 'icon' | 'thumb' = 'icon'
): Promise<{ buf: Buffer; contentType: string } | null> {
  const sanitizedId = placeId.replace(/[^0-9]/g, '');
  if (!sanitizedId) return null;

  const cacheKey = `${sanitizedId}:${kind}`;
  const cachedBuf = imageBufferCache.get(cacheKey);
  if (cachedBuf) return cachedBuf;

  let universeId = universeCache.get(sanitizedId);
  if (!universeId) {
    const univJson = (await fetchJsonWithTimeout(
      `https://apis.roblox.com/universes/v1/places/${sanitizedId}/universe`
    )) as { universeId?: number } | null;
    if (univJson?.universeId) {
      universeId = String(univJson.universeId);
      universeCache.set(sanitizedId, universeId);
    }
  }

  if (universeId) {
    let imageUrl = imageUrlCache.get(cacheKey);
    if (!imageUrl) {
      if (kind === 'thumb') {
        const thumbJson = (await fetchJsonWithTimeout(
          `https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds=${universeId}&countPerUniverse=1&defaults=true&size=768x432&format=Png&isCircular=false`
        )) as { data?: Array<{ thumbnails?: Array<{ imageUrl?: string }> }> } | null;
        imageUrl = thumbJson?.data?.[0]?.thumbnails?.[0]?.imageUrl;
      }

      if (!imageUrl) {
        const iconJson = (await fetchJsonWithTimeout(
          `https://thumbnails.roblox.com/v1/games/icons?universeIds=${universeId}&returnPolicy=PlaceHolder&size=512x512&format=Png&isCircular=false`
        )) as { data?: Array<{ imageUrl?: string }> } | null;
        imageUrl = iconJson?.data?.[0]?.imageUrl;
      }

      if (imageUrl) {
        imageUrlCache.set(cacheKey, imageUrl);
      }
    }

    if (imageUrl) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const imgRes = await fetch(imageUrl, { signal: controller.signal });
          if (imgRes.ok) {
            const arrayBuf = await imgRes.arrayBuffer();
            const result = {
              buf: Buffer.from(arrayBuf),
              contentType: imgRes.headers.get('content-type') || 'image/png',
            };
            if (imageBufferCache.size > 120) {
              const firstKey = imageBufferCache.keys().next().value;
              if (firstKey) imageBufferCache.delete(firstKey);
            }
            imageBufferCache.set(cacheKey, result);
            return result;
          }
        } finally {
          clearTimeout(timer);
        }
      } catch {
        // Fallback below
      }
    }
  }

  // Fallback to local asset if Roblox CDN is unreachable
  const fallbackPath = path.resolve(
    process.cwd(),
    'src/assets/images/hero_zero_mercy_1797526167904.jpg'
  );
  if (fs.existsSync(fallbackPath)) {
    return {
      buf: fs.readFileSync(fallbackPath),
      contentType: 'image/jpeg',
    };
  }
  return null;
}

const ALLOWED_THUMB_HOSTS = new Set([
  'scriptblox.com',
  'www.scriptblox.com',
  'rscripts.net',
  'www.rscripts.net',
  'tr.rbxcdn.com',
]);

function isAllowedThumbHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return ALLOWED_THUMB_HOSTS.has(lower) || lower.endsWith('.rbxcdn.com');
}

const extThumbCache = new Map<string, { buf: Buffer; contentType: string }>();

export async function getExternalThumbBuffer(
  rawUrl: string
): Promise<{ buf: Buffer; contentType: string } | null> {
  if (!rawUrl || typeof rawUrl !== 'string') return null;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) {
    return null;
  }
  if (!isAllowedThumbHost(parsed.hostname)) {
    return null;
  }

  const normalizedUrl = parsed.toString();
  const cached = extThumbCache.get(normalizedUrl);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(normalizedUrl, {
        signal: controller.signal,
        redirect: 'manual',
        headers: {
          'User-Agent': 'ZeroMercyHub/1.0',
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8',
        },
      });

      if (res.ok) {
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.startsWith('image/')) {
          const arrayBuf = await res.arrayBuffer();
          const result = {
            buf: Buffer.from(arrayBuf),
            contentType: ct,
          };
          if (extThumbCache.size >= 400) {
            const firstKey = extThumbCache.keys().next().value;
            if (firstKey) extThumbCache.delete(firstKey);
          }
          extThumbCache.set(normalizedUrl, result);
          return result;
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Do not fall back to a Roblox game thumbnail for scripts
  }

  return null;
}

const EXECUTOR_OFFICIAL_THUMB_URLS: Record<string, string> = {
  'exec-wave': 'https://getwave.gg/og.png',
  'exec-synapse-z': 'https://z.synapse.do/background.webp',
  'exec-solara': 'https://getsolara.dev/assets/img/og.png',
  'exec-delta': 'https://deltaexploits.gg/assets/windows.webp',
  'exec-codex': 'https://www.codex.lol/og/home.jpg',
  'exec-macsploit': 'https://www.abyssdigital.xyz/Images/AbyssWebsiteTest4.png',
  'exec-fluxus': 'https://fluxus.team/wp-content/uploads/2025/07/Fluxus-Executor-App-Screenshot-1.webp',
};

const execThumbCache = new Map<string, { buf: Buffer; contentType: string }>();

export async function getExecutorThumbnailBuffer(
  execId: string
): Promise<{ buf: Buffer; contentType: string } | null> {
  const cleanId = execId.trim().toLowerCase();
  const targetUrl = EXECUTOR_OFFICIAL_THUMB_URLS[cleanId];
  if (!targetUrl) return null;

  const cached = execThumbCache.get(cleanId);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(targetUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'ZeroMercyHub/1.0',
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8',
        },
      });
      if (res.ok) {
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.startsWith('image/')) {
          const arrayBuf = await res.arrayBuffer();
          const result = {
            buf: Buffer.from(arrayBuf),
            contentType: ct,
          };
          execThumbCache.set(cleanId, result);
          return result;
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // fallback handled below
  }

  return null;
}

