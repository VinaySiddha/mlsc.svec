import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";
const TOPIC_REGEX = /^[a-zA-Z0-9\s+#.-]{1,80}$/;

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`quiz:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many quiz requests. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
      );
    }

    const { searchParams } = new URL(req.url);
    const topic = (searchParams.get("topic") || "javascript").trim();

    if (!TOPIC_REGEX.test(topic)) {
      return NextResponse.json(
        { error: "Invalid topic parameter." },
        { status: 400 }
      );
    }

    const response = await fetch(
      `${BACKEND_URL}/api/generate-quiz?topic=${encodeURIComponent(topic)}`,
      { signal: AbortSignal.timeout(15_000) }
    );

    if (!response.ok) {
      console.error("Quiz backend error status:", response.status);
      return NextResponse.json(
        { error: "Failed to generate quiz." },
        { status: response.status >= 400 && response.status < 500 ? response.status : 502 }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: any) {
    console.error("Error in Next.js quiz proxy (GET):", error?.message || error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
