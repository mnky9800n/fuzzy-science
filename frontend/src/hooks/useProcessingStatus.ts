import { useState, useEffect, useRef } from "react";
import type { ProcessingEvent } from "../types";

export function useProcessingStatus() {
  const [events, setEvents] = useState<ProcessingEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/processing`);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data) as ProcessingEvent;
      if (data.type !== "pong") {
        setEvents((prev) => [...prev, data]);
      }
    };

    return () => ws.close();
  }, []);

  return { events, connected, clearEvents: () => setEvents([]) };
}
