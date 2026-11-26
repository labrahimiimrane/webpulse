"use client";

import { useEffect, useState } from "react";

/** m:ss counter from mount. Hidden from screen readers so it isn't announced every second. */
export function ElapsedTime() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  const label = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <span aria-hidden="true" className="font-mono text-sm text-muted-foreground tabular-nums">
      {label}
    </span>
  );
}
