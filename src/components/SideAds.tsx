import { Capacitor } from "@capacitor/core";

type Cause = {
  name: string;
  href: string;
  image: string;
  side: "left" | "right";
};

const CAUSES: Cause[] = [
  { name: "LESCOTA", href: "https://lescota.com", image: "/ads/lescota.png", side: "left" },
  { name: "St. Jude Children's Research Hospital", href: "https://www.stjude.org", image: "/ads/stjude.png", side: "right" },
];

export function SideAds() {
  if (Capacitor.isNativePlatform()) return null;
  // Content column is max-w-2xl (672px), so each side space is calc(50% - 336px) wide.
  return (
    <div className="hidden xl:block pointer-events-none">
      {CAUSES.map((c) => (
        <div
          key={c.name}
          className="fixed top-0 bottom-0 flex items-center justify-center"
          style={{
            width: "calc(50% - 336px)", paddingTop: "10vh",
            ...(c.side === "left" ? { left: 0 } : { right: 0 }),
          }}
        >
          <a
            href={c.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={c.name}
            className="pointer-events-auto block"
            style={{ maxWidth: "calc((100% - 3rem) * 0.64)", maxHeight: "52vh" }}
          >
            <img
              src={c.image}
              alt={c.name}
              draggable={false}
              className="block w-auto h-auto max-w-full select-none"
              style={{ maxHeight: "52vh" }}
            />
          </a>
        </div>
      ))}
    </div>
  );
}