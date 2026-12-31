import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8001";
const TOPIC_REGEX = /^[a-zA-Z0-9\s+#.,:/()-]{1,120}$/;
const TIMEFRAME_REGEX = /^[a-zA-Z0-9\s-]{1,40}$/;
const JOB_ID_REGEX = /^[a-zA-Z0-9_-]{1,100}$/;

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`roadmap-post:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many roadmap requests. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
    const timeframe = typeof body?.timeframe === "string" ? body.timeframe.trim() : "";

    if (!topic || !timeframe) {
      return NextResponse.json(
        { error: "Topic and timeframe are required" },
        { status: 400 }
      );
    }

    if (!TOPIC_REGEX.test(topic) || !TIMEFRAME_REGEX.test(timeframe)) {
      return NextResponse.json(
        { error: "Invalid topic or timeframe format." },
        { status: 400 }
      );
    }

    const response = await fetch(`${BACKEND_URL}/api/generate-roadmap`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        topic,
        timeframe,
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      console.error("Roadmap backend POST error status:", response.status);
      return NextResponse.json(
        { error: "Failed to start roadmap generation." },
        { status: response.status >= 400 && response.status < 500 ? response.status : 502 }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: any) {
    console.error("Error in Next.js roadmap proxy (POST):", error?.message || error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`roadmap-get:${ip}`, 60, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many status requests. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
      );
    }

    const { searchParams } = new URL(req.url);
    const jobId = (searchParams.get("job_id") || "").trim();

    if (!jobId) {
      return NextResponse.json(
        { error: "job_id is required" },
        { status: 400 }
      );
    }

    if (!JOB_ID_REGEX.test(jobId)) {
      return NextResponse.json(
        { error: "Invalid job_id format." },
        { status: 400 }
      );
    }

    const response = await fetch(
      `${BACKEND_URL}/api/roadmap-status/${encodeURIComponent(jobId)}`,
      { signal: AbortSignal.timeout(10_000) }
    );

    if (!response.ok) {
      console.error("Roadmap backend GET error status:", response.status);
      return NextResponse.json(
        { error: "Failed to fetch roadmap status." },
        { status: response.status >= 400 && response.status < 500 ? response.status : 502 }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: any) {
    console.error("Error in Next.js roadmap proxy (GET):", error?.message || error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
