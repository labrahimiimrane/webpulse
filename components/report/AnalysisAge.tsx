"use client";

import { useEffect, useState } from "react";
import { formatAnalysisAge } from "@/lib/report/format";

/**
 * "· Analyzed N minutes ago", computed once in the browser after mount. Rendering nothing
 * on the server keeps render pure and avoids a hydration mismatch. No ticking timer.
 */
export function AnalysisAge({ fetchTime }: { fetchTime: string }) {
  const [age, setAge] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the client clock after mount
    setAge(formatAnalysisAge(fetchTime, Date.now()));
  }, [fetchTime]);
  return age ? <span>· Analyzed {age}</span> : null;
}
