import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Page-width wrapper: centered, max 1120px, with responsive side gutters. */
export function Container({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-280 px-4 sm:px-6", className)} {...props} />;
}
