import { redisHealth } from "@/lib/redis";

export const dynamic = "force-dynamic";

const LABEL_WIDTH = 92;
const MESSAGE_WIDTH = 96;

const renderBadge = (message: string, color: string): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${
  LABEL_WIDTH + MESSAGE_WIDTH
}" height="28" role="img" aria-label="kokunime: ${message}">
  <rect width="${LABEL_WIDTH}" height="28" fill="#333"/>
  <rect x="${LABEL_WIDTH}" width="${MESSAGE_WIDTH}" height="28" fill="${color}"/>
  <g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle">
    <text x="${LABEL_WIDTH / 2}" y="18">kokunime</text>
    <text x="${LABEL_WIDTH + MESSAGE_WIDTH / 2}" y="18">${message}</text>
  </g>
</svg>`;

// Self-hosted health badge (README embed): green "operational", red "degraded".
// Cached 60s at the edge.
export async function GET(): Promise<Response> {
  const health = await redisHealth().catch(() => "error" as const);
  const degraded = health === "error";

  return new Response(renderBadge(degraded ? "degraded" : "operational", degraded ? "#d9480f" : "#2f9e44"), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=600",
    },
  });
}
