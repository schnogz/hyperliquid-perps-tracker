// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Channel } from '../../constants';
import { WsConnection } from './index';

// minimal WebSocket mock
class MockWebSocket {
  static OPEN = 1;
  static CONNECTING = 0;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  sent: string[] = [];

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.();
  }

  // test helpers
  simulateOpen() {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.();
  }

  simulateMessage(data: unknown) {
    this.onmessage?.({ data: JSON.stringify(data) });
  }
}

// tracks the most recently created MockWebSocket instance
const instances: MockWebSocket[] = [];
function latestWs(): MockWebSocket {
  return instances[instances.length - 1]!;
}

beforeEach(() => {
  instances.length = 0;
  vi.stubGlobal('WebSocket', class extends MockWebSocket {
    constructor() {
      super();
      instances.push(this);
    }
  });
  // reset the singleton between tests
  // @ts-expect-error accessing private static for test reset
  WsConnection.instance = null;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('wsConnection', () => {
  it('returns the same singleton instance', () => {
    expect(WsConnection.getInstance()).toBe(WsConnection.getInstance());
  });

  it('opens a connection on first subscribe', () => {
    const handler = vi.fn();
    WsConnection.getInstance().subscribe({ type: Channel.Trades, coin: 'BTC' }, handler);
    expect(latestWs()).toBeDefined();
  });

  it('sends subscribe message on open', () => {
    const handler = vi.fn();
    WsConnection.getInstance().subscribe({ type: Channel.Trades, coin: 'BTC' }, handler);
    latestWs().simulateOpen();

    const messages = latestWs().sent.map(s => JSON.parse(s));
    expect(messages).toContainEqual({
      method: 'subscribe',
      subscription: { type: 'trades', coin: 'BTC' },
    });
  });

  it('sends unsubscribe message when last handler removed', () => {
    const handler = vi.fn();
    const unsub = WsConnection.getInstance().subscribe({ type: Channel.Trades, coin: 'BTC' }, handler);
    latestWs().simulateOpen();
    latestWs().sent = []; // clear subscribe messages

    unsub();

    const messages = latestWs().sent.map(s => JSON.parse(s));
    expect(messages).toContainEqual({
      method: 'unsubscribe',
      subscription: { type: 'trades', coin: 'BTC' },
    });
  });

  it('does not send unsubscribe when other handlers remain', () => {
    const ws = WsConnection.getInstance();
    const sub = { type: Channel.Trades, coin: 'BTC' } as const;
    const unsub1 = ws.subscribe(sub, vi.fn());
    ws.subscribe(sub, vi.fn());
    latestWs().simulateOpen();
    latestWs().sent = [];

    unsub1();

    expect(latestWs().sent).toHaveLength(0);
  });

  it('routes messages to matching handlers only', () => {
    const ws = WsConnection.getInstance();
    const btcHandler = vi.fn();
    const ethHandler = vi.fn();

    ws.subscribe({ type: Channel.Trades, coin: 'BTC' }, btcHandler);
    ws.subscribe({ type: Channel.Trades, coin: 'ETH' }, ethHandler);
    latestWs().simulateOpen();

    // trades messages are arrays — coin is not in the data, so both fire
    // but l2Book messages have a coin field — only matching handler fires
    const bookMsg = { channel: Channel.L2Book, data: { coin: 'BTC', levels: [[], []], time: 0 } };
    latestWs().simulateMessage(bookMsg);

    // neither should fire for l2Book since they subscribed to trades
    expect(btcHandler).not.toHaveBeenCalled();
    expect(ethHandler).not.toHaveBeenCalled();
  });

  it('routes l2Book messages to the correct coin handler', () => {
    const ws = WsConnection.getInstance();
    const btcHandler = vi.fn();
    const ethHandler = vi.fn();

    ws.subscribe({ type: Channel.L2Book, coin: 'BTC', nSigFigs: 5 }, btcHandler);
    ws.subscribe({ type: Channel.L2Book, coin: 'ETH', nSigFigs: 4 }, ethHandler);
    latestWs().simulateOpen();

    latestWs().simulateMessage({ channel: Channel.L2Book, data: { coin: 'BTC', levels: [[], []], time: 0 } });

    expect(btcHandler).toHaveBeenCalledOnce();
    expect(ethHandler).not.toHaveBeenCalled();
  });

  it('resubscribes all channels on reconnect', () => {
    vi.useFakeTimers();
    const ws = WsConnection.getInstance();
    ws.subscribe({ type: Channel.Trades, coin: 'BTC' }, vi.fn());
    ws.subscribe({ type: Channel.L2Book, coin: 'ETH', nSigFigs: 4 }, vi.fn());
    latestWs().simulateOpen();

    // simulate disconnect
    latestWs().sent = [];
    latestWs().readyState = MockWebSocket.CLOSED;
    latestWs().onclose?.();

    // advance past reconnect delay
    vi.advanceTimersByTime(1000);

    // a new WebSocket is created; simulate open
    latestWs().simulateOpen();

    const messages = latestWs().sent.map(s => JSON.parse(s));
    expect(messages).toHaveLength(2);
    expect(messages).toContainEqual({
      method: 'subscribe',
      subscription: { type: 'trades', coin: 'BTC' },
    });
    expect(messages).toContainEqual({
      method: 'subscribe',
      subscription: { type: 'l2Book', coin: 'ETH', nSigFigs: 4 },
    });

    vi.useRealTimers();
  });

  it('closes the socket when all subscriptions removed', () => {
    const ws = WsConnection.getInstance();
    const unsub1 = ws.subscribe({ type: Channel.Trades, coin: 'BTC' }, vi.fn());
    const unsub2 = ws.subscribe({ type: Channel.L2Book, coin: 'BTC', nSigFigs: 5 }, vi.fn());
    latestWs().simulateOpen();

    unsub1();
    expect(latestWs().readyState).toBe(MockWebSocket.OPEN);

    unsub2();
    expect(latestWs().readyState).toBe(MockWebSocket.CLOSED);
  });
});
