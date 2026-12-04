import type { WsServerEvent } from '@glaze/shared';
import type { GlazeStore } from '../db/index.js';

export interface WsSocket {
  readonly OPEN: number;
  readonly readyState: number;
  readonly bufferedAmount?: number;
  send(data: string): void;
  close(): void;
  on(event: string, listener: (...args: unknown[]) => void): void;
}

const MAX_WS_CLIENTS = 32;
const MAX_BUFFERED_BYTES = 4 * 1024 * 1024;

export class WsHub {
  private readonly clients = new Set<WsSocket>();
  private readonly heartbeatTimer: NodeJS.Timeout;

  constructor(private readonly store: GlazeStore) {
    this.heartbeatTimer = setInterval(() => {
      this.broadcast({ type: 'server:pong', ts: Date.now() });
    }, 30_000);
    this.heartbeatTimer.unref();
  }

  public addClient(socket: WsSocket): void {
    if (this.clients.size >= MAX_WS_CLIENTS) {
      socket.close();
      return;
    }
    this.clients.add(socket);

    socket.on('close', () => {
      this.clients.delete(socket);
    });
    socket.on('error', () => {
      this.clients.delete(socket);
    });

    const queued = this.store.jobs.listQueuedWatch();
    for (const job of queued) {
      const assetRow = this.store.assets.getRow(job.assetId);
      if (!assetRow) continue;
      this.send(socket, {
        type: 'watch:new_asset',
        asset: {
          id: assetRow.id,
          originalName: assetRow.originalName,
          format: assetRow.format,
          sizeBytes: assetRow.sizeBytes,
          slots: assetRow.slots,
          source: assetRow.source,
          fileUrl: assetRow.format === 'starter' ? null : `/api/assets/${assetRow.id}/file`,
          sha256: assetRow.sha256,
          createdAt: assetRow.createdAt,
        },
        job,
      });
    }
  }

  public connectionCount(): number {
    return this.clients.size;
  }

  public broadcast(event: WsServerEvent): void {
    const serialized = JSON.stringify(event);
    for (const client of this.clients) {
      if (client.readyState === client.OPEN) {
        if ((client.bufferedAmount ?? 0) > MAX_BUFFERED_BYTES) continue;
        client.send(serialized);
      }
    }
  }

  private send(socket: WsSocket, event: WsServerEvent): void {
    if (socket.readyState === socket.OPEN && (socket.bufferedAmount ?? 0) <= MAX_BUFFERED_BYTES) {
      socket.send(JSON.stringify(event));
    }
  }

  public close(): void {
    clearInterval(this.heartbeatTimer);
    for (const client of this.clients) {
      try {
        client.close();
      } catch {
        // ignore close errors
      }
    }
    this.clients.clear();
  }
}
