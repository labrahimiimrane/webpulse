import { Monitor, Smartphone } from "lucide-react";
import type { Strategy } from "@/lib/website-url";

const DEVICE_LABEL: Record<Strategy, string> = { mobile: "Mobile", desktop: "Desktop" };

export function DeviceLabel({ strategy }: { strategy: Strategy }) {
  const Icon = strategy === "desktop" ? Monitor : Smartphone;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="size-3.5" aria-hidden="true" />
      {DEVICE_LABEL[strategy]}
    </span>
  );
}
