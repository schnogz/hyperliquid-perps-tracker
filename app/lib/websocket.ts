import { Channel } from '@/app/lib/constants';

const WS_URL = 'wss://api.hyperliquid.xyz/ws';
const MAX_RECONNECT_DELAY = 30_000;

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

type WsAnySubscription = WsBookSubscription | WsTradesSubscription;

export type WsManagerOptions = {
  onMessage: (data: unknown) => void;
  onStatusChange?: (connected: boolean) => void;
};

function buildSubMsg(sub: WsAnySubscription): Record<string, unknown> {
  if (sub.type === Channel.L2Book) {
    const msg: Record<string, unknown> = { type: Channel.L2Book, coin: sub.coin, nSigFigs: sub.nSigFigs };
    if (sub.mantissa != null) {
      msg.mantissa = sub.mantissa;
    }
    return msg;
  }
  return { type: Channel.Trades, coin: sub.coin };
}

export function createWsManager(options: WsManagerOptions) {
  let ws: WebSocket | null = null;
  let reconnectDelay = 1000;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let currentSub: WsAnySubscription | null = null;
  let intentionallyClosed = false;

  function send(msg: Record<string, unknown>) {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  function sendSubscribe(sub: WsAnySubscription) {
    send({ method: 'subscribe', subscription: buildSubMsg(sub) });
  }

  function sendUnsubscribe(sub: WsAnySubscription) {
    send({ method: 'unsubscribe', subscription: buildSubMsg(sub) });
  }

  function scheduleReconnect() {
    if (reconnectTimer || intentionallyClosed) {
      return;
    }
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY);
      connect();
    }, reconnectDelay);
  }

  function connect() {
    if (ws?.readyState === WebSocket.OPEN || ws?.readyState === WebSocket.CONNECTING) {
      return;
    }

    intentionallyClosed = false;
    ws = new WebSocket(WS_URL);

    ws.onopen = () => {
      reconnectDelay = 1000;
      options.onStatusChange?.(true);
      if (currentSub) {
        sendSubscribe(currentSub);
      }
    };

    ws.onmessage = (event: MessageEvent) => {
      try {
        options.onMessage(JSON.parse(event.data as string));
      } catch {
        // ignore parse errors
      }
    };

    ws.onclose = () => {
      options.onStatusChange?.(false);
      if (!intentionallyClosed) {
        scheduleReconnect();
      }
    };

    ws.onerror = () => {
      ws?.close();
    };
  }

  function subscribe(sub: WsAnySubscription) {
    if (currentSub) {
      sendUnsubscribe(currentSub);
    }
    currentSub = sub;
    if (ws?.readyState === WebSocket.OPEN) {
      sendSubscribe(sub);
    } else {
      connect();
    }
  }

  function close() {
    intentionallyClosed = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    currentSub = null;
    ws?.close();
    ws = null;
  }

  return { connect, subscribe, close };
}
