import { ImageResponse } from "next/og";
import { BRAND, PulseMark } from "@/components/brand/PulseMark";

export const alt = "WebPulse: check your website's pulse in seconds";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 96px",
          background: `radial-gradient(circle at 80% 0%, ${BRAND.accent}, ${BRAND.background} 60%)`,
          color: BRAND.foreground,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <PulseMark size={72} radius={18} />
          <span style={{ fontSize: 44, letterSpacing: -1 }}>WebPulse</span>
        </div>
        <div style={{ marginTop: 48, display: "flex", flexDirection: "column", fontSize: 80, letterSpacing: -3, lineHeight: 1.05 }}>
          <span>Check your website&apos;s</span>
          <div style={{ display: "flex", gap: 22 }}>
            <span style={{ color: BRAND.primary }}>pulse</span>
            <span>in seconds</span>
          </div>
        </div>
        <div style={{ marginTop: 36, fontSize: 32, color: BRAND.muted }}>
          Performance, accessibility, SEO and best practices, with fixes you can act on.
        </div>
      </div>
    ),
    size,
  );
}
