import { NextResponse } from "next/server";

// The interactive docs page was removed; keep the old URL working by pointing
// integrations at the machine-readable spec.
export const GET = (request: Request): NextResponse =>
  NextResponse.redirect(new URL("/api/openapi.json", request.url), 308);
