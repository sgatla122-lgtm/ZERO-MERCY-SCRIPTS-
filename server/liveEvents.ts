import type { Response } from 'express';

export type LiveEventType =
  | 'connected'
  | 'catalog_updated'
  | 'executor_updated'
  | 'announcement_published'
  | 'settings_updated';

interface LiveClient {
  id: string;
  res: Response;
}

const clients = new Map<string, LiveClient>();

export function registerLiveClient(id: string, res: Response): void {
  clients.set(id, { id, res });
}

export function unregisterLiveClient(id: string): void {
  clients.delete(id);
}

export function getLiveClientCount(): number {
  return clients.size;
}

export function broadcastLiveEvent(event: LiveEventType, payload: Record<string, unknown> = {}): void {
  const data = JSON.stringify({ ...payload, ts: Date.now() });
  const frame = `event: ${event}\ndata: ${data}\n\n`;
  for (const [id, client] of clients.entries()) {
    try {
      client.res.write(frame);
    } catch {
      clients.delete(id);
    }
  }
}
