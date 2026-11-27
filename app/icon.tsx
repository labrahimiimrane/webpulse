import { ImageResponse } from "next/og";
import { PulseMark } from "@/components/brand/PulseMark";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<PulseMark size={32} radius={8} />, size);
}
