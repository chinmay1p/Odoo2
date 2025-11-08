import { useEffect, useRef } from 'react';

export function useWebsocket(subscriptions, onMessage) {
  const wsRef = useRef(null);

  useEffect(() => {
    let active = true;
    function connect() {
      const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
      wsRef.current = ws;
      ws.onopen = () => {
        subscriptions.forEach((s) => ws.send(JSON.stringify({ type: 'subscribe', ...s })));
      };
      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          onMessage && onMessage(data);
        } catch {}
      };
      ws.onclose = () => {
        if (!active) return;
        setTimeout(connect, 2000);
      };
    }
    connect();
    return () => {
      active = false;
      wsRef.current && wsRef.current.close();
    };
  }, [JSON.stringify(subscriptions)]);
}
