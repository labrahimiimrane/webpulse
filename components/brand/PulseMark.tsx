// The WebPulse mark for next/og ImageResponse images: a white Lucide "Activity" pulse on
// the primary indigo rounded square. Inline styles only (ImageResponse supports no CSS
// variables or classes), so colours are copied from app/globals.css.
export const BRAND = {
  primary: "#5b5bf0",
  foreground: "#18181b",
  muted: "#52525b",
  background: "#fafafa",
  accent: "#eef0ff",
} as const;

const PULSE_PATH =
  "M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2";

export function PulseMark({ size, radius }: { size: number; radius: number }) {
  const icon = Math.round(size * 0.62);
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: BRAND.primary,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg width={icon} height={icon} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round">
        <path d={PULSE_PATH} />
      </svg>
    </div>
  );
}
