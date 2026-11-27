import { ImageResponse } from "next/og";
import { PulseMark } from "@/components/brand/PulseMark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Full-bleed square: iOS applies its own rounded mask.
export default function AppleIcon() {
  return new ImageResponse(<PulseMark size={180} radius={0} />, size);
}
