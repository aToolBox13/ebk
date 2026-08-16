import { cn } from "@/lib/utils";
import logoUrl from "@/assets/ykb-logo.png";

/**
 * EBK wordmark — white "YK" with a gold Larry O'Brien trophy as the "B".
 * Source artwork uploaded by the user; rendered as a PNG so it's pixel-faithful.
 * Size with height utilities (h-8, h-10, h-14, etc.).
 */
export function YkbLogo({ className = "" }: { className?: string }) {
  return (
    <img
      src={logoUrl}
      alt="EBK"
      draggable={false}
      className={cn("h-10 w-auto select-none object-contain", className)}
    />
  );
}
