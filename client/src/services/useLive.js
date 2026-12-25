import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

// Opens one live connection while the screen is open.
// "handlers" looks like { "order:new": (data) => ... }.
// "onConnect" also runs after the internet comes back, to load anything missed.
export function useLive(handlers, onConnect) {
  const [online, setOnline] = useState(true);
  const latest = useRef();
  latest.current = { handlers, onConnect }; // always call the newest functions

  useEffect(() => {
    const socket = io();
    socket.on("connect", () => {
      setOnline(true);
      latest.current.onConnect();
    });
    socket.on("disconnect", () => setOnline(false));
    socket.onAny((event, data) => latest.current.handlers[event]?.(data));
    return () => socket.disconnect();
  }, []);

  return online;
}
