import { Channel, HYPERLIQUID_WS_URL, WS_MAX_RECONNECT_DELAY } from '@/app/constants';

export type WsBookSubscription = {
  type: Channel.L2Book;
  coin: string;
  nSigFigs: number;
  mantissa?: number;
};

export type WsTradesSubscription = {
  type: Channel.Trades;
  coin: string;
};

export type WsSubscription = WsBookSubscription | WsTradesSubscription;

type MessageHandler = (data: unknown) => void;

type SubscriptionEntry = {
  sub: WsSubscription;
  handlers: Set<MessageHandler>;
};

// builds unique key per subscription
// multiple subscribes with the same key share a single WS subscription
function buildSubKey(sub: WsSubscription): string {
  if (sub.type === Channel.L2Book) {
    const base = `${sub.type}:${sub.coin}:${sub.nSigFigs}`;
    return sub.mantissa != null ? `${base}:${sub.mantissa}` : base;
  }
  return `${sub.type}:${sub.coin}`;
}

function buildSubMsg(sub: WsSubscription): Record<string, unknown> {
  if (sub.type === Channel.L2Book) {
    const msg: Record<string, unknown> = { type: Channel.L2Book, coin: sub.coin, nSigFigs: sub.nSigFigs };
    if (sub.mantissa != null) {
      msg.mantissa = sub.mantissa;
    }
    return msg;
  }
  return { type: Channel.Trades, coin: sub.coin };
}

/**
 * Shared WebSocket connection to Hyperliquid. A single socket is multiplexed
 * across all subscriptions (orderbook, trades, etc.) and automatically
 * reconnects with exponential backoff. The connection opens lazily on the
 * first `subscribe()` call and closes when the last subscriber unsubscribes.
 */
export class WsConnection {
  private static instance: WsConnection | null = null;
  private ws: WebSocket | null = null;
  private reconnectDelay = 1000;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionallyClosed = false;
  private subscriptions = new Map<string, SubscriptionEntry>();

  private constructor() {}

  static getInstance(): WsConnection {
    WsConnection.instance ??= new WsConnection();
    return WsConnection.instance;
  }

  /**
   * Subscribe to a channel. If this is the first subscriber for the given
   * params, a WS subscribe message is sent. Returns an unsubscribe function
   * that, when called, removes the handler and (if it was the last handler
   * for that key) sends a WS unsubscribe. The underlying socket closes
   * automatically when all subscriptions are removed.
   */
  subscribe(sub: WsSubscription, handler: MessageHandler): () => void {
    const key = buildSubKey(sub);
    let entry = this.subscriptions.get(key);

    if (entry) {
      entry.handlers.add(handler);
    } else {
      entry = { sub, handlers: new Set([handler]) };
      this.subscriptions.set(key, entry);
      this.sendWsSubscribe(sub);
    }

    this.ensureConnected();

    return () => {
      entry.handlers.delete(handler);
      if (entry.handlers.size === 0) {
        this.subscriptions.delete(key);
        this.sendWsUnsubscribe(sub);
        if (this.subscriptions.size === 0) {
          this.close();
        }
      }
    };
  }

  private ensureConnected(): void {
    if (this.ws?.readyState === WebSocket.OPEN || this.ws?.readyState === WebSocket.CONNECTING) {
      return;
    }
    this.connect();
  }

  private connect(): void {
    this.intentionallyClosed = false;
    this.ws = new WebSocket(HYPERLIQUID_WS_URL);

    this.ws.onopen = () => {
      this.reconnectDelay = 1000;
      for (const entry of this.subscriptions.values()) {
        this.sendWsSubscribe(entry.sub);
      }
    };

    this.ws.onmessage = (event: MessageEvent) => {
      try {
        this.routeMessage(JSON.parse(event.data as string));
      } catch {
        // ignore parse errors
      }
    };

    this.ws.onclose = () => {
      if (!this.intentionallyClosed) {
        this.scheduleReconnect();
      }
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  private close(): void {
    this.intentionallyClosed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }

  // determines which handlers to route the message to (since data is different based on type)
  // L2Book data is an object with a `coin` field
  // Trades data is an array
  private routeMessage(msg: unknown): void {
    const typed = msg as { channel?: string; data?: unknown };
    if (!typed.channel || !typed.data) {
      return;
    }

    // extract coin so we only dispatch to matching subscribers
    // L2Book data is an object with a `coin` field
    // Trades data is an array where each element has `coin`.
    const coin = !Array.isArray(typed.data)
      ? (typed.data as { coin?: string }).coin
      : (typed.data[0] as { coin?: string } | undefined)?.coin;

    for (const entry of this.subscriptions.values()) {
      if (entry.sub.type !== typed.channel) {
        continue;
      }
      if (coin != null && entry.sub.coin !== coin) {
        continue;
      }
      for (const handler of entry.handlers) {
        handler(msg);
      }
    }
  }

  // exponential reconnect backoff (e.g. 1s → 2s → 4s → … → 30s max)
  private scheduleReconnect(): void {
    if (this.reconnectTimer || this.intentionallyClosed) {
      return;
    }
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectDelay = Math.min(this.reconnectDelay * 2, WS_MAX_RECONNECT_DELAY);
      this.connect();
    }, this.reconnectDelay);
  }

  private sendWsSubscribe(sub: WsSubscription): void {
    this.sendMsg({ method: 'subscribe', subscription: buildSubMsg(sub) });
  }

  private sendWsUnsubscribe(sub: WsSubscription): void {
    this.sendMsg({ method: 'unsubscribe', subscription: buildSubMsg(sub) });
  }

  private sendMsg(msg: Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }
}
