import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
const MAX_PROXY_BODY_BYTES = 25 * 1024 * 1024 + 256 * 1024;

function getApiOrigin(): string {
  const origin = (
    process.env.API_ORIGIN ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    "http://localhost:8000"
  )
    .trim()
    .replace(/\/+$/, "");
  return origin.replace(/\/api$/, "");
}

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const apiOrigin = getApiOrigin();
  const segments = (path || []).filter(Boolean);
  if (segments[0] === "api") {
    segments.shift();
  }
  const targetUrl = new URL(`${apiOrigin}/api/${segments.join("/")}`);
  targetUrl.search = request.nextUrl.search;

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_PROXY_BODY_BYTES) {
    return NextResponse.json({ detail: "Request body exceeds the 25 MiB upload limit." }, { status: 413 });
  }

  const reqHeaders = new Headers(request.headers);
  reqHeaders.delete("host");
  reqHeaders.delete("connection");
  reqHeaders.delete("keep-alive");
  reqHeaders.delete("content-length");
  reqHeaders.delete("accept-encoding");

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);
  let requestBodyTooLarge = false;

  try {
    const isBodyAllowed = request.method !== "GET" && request.method !== "HEAD";
    let receivedBodyBytes = 0;
    const body = isBodyAllowed && request.body
      ? request.body.pipeThrough(
          new TransformStream<Uint8Array, Uint8Array>({
            transform(chunk, streamController) {
              receivedBodyBytes += chunk.byteLength;
              if (receivedBodyBytes > MAX_PROXY_BODY_BYTES) {
                requestBodyTooLarge = true;
                streamController.error(new Error("Request body exceeds proxy limit"));
                return;
              }
              streamController.enqueue(chunk);
            },
          }),
        )
      : undefined;

    const fetchInit = {
      method: request.method,
      headers: reqHeaders,
      body,
      signal: controller.signal,
      cache: "no-store",
      ...(body ? { duplex: "half" as const } : {}),
    } as RequestInit & { duplex?: "half" };
    const backendResponse = await fetch(targetUrl.toString(), fetchInit);

    clearTimeout(timeoutId);

    // If upstream Render returns no-server, the backend service is down or misconfigured
    const renderRouting = backendResponse.headers.get("x-render-routing");
    if (backendResponse.status === 404 && renderRouting === "no-server") {
      console.error(
        `Next.js proxy: upstream backend at ${apiOrigin} returned no-server (service down or misconfigured API_ORIGIN)`,
      );
      return NextResponse.json(
        { detail: "The LegalAI service is temporarily unavailable. Please try again later." },
        { status: 502 },
      );
    }

    const STRIP_RESPONSE_HEADERS = new Set([
      "content-encoding",
      "content-length",
      "transfer-encoding",
      "connection",
      "keep-alive",
      "set-cookie",
    ]);

    const resHeaders = new Headers();
    backendResponse.headers.forEach((value, key) => {
      if (!STRIP_RESPONSE_HEADERS.has(key.toLowerCase())) {
        resHeaders.set(key, value);
      }
    });

    const isNoContent =
      backendResponse.status === 204 ||
      backendResponse.status === 304 ||
      request.method === "HEAD";

    let responseBody: BodyInit | null = isNoContent ? null : backendResponse.body;
    const isBrowserAuthResponse =
      request.method === "POST" &&
      (targetUrl.pathname.endsWith("/api/auth/login") || targetUrl.pathname.endsWith("/api/auth/register"));

    if (isBrowserAuthResponse && !isNoContent) {
      try {
        const authPayload: unknown = await backendResponse.json();
        if (typeof authPayload === "object" && authPayload !== null && !Array.isArray(authPayload)) {
          const { token: _token, ...browserPayload } = authPayload as Record<string, unknown>;
          responseBody = JSON.stringify(browserPayload);
          resHeaders.set("content-type", "application/json; charset=utf-8");
        } else {
          responseBody = JSON.stringify(authPayload);
          resHeaders.set("content-type", "application/json; charset=utf-8");
        }
      } catch {
        responseBody = null;
      }
    }

    const response = new NextResponse(responseBody, {
      status: backendResponse.status,
      statusText: backendResponse.statusText,
      headers: resHeaders,
    });

    // Relay Set-Cookie headers individually to preserve cookie attributes and multi-cookie responses
    const setCookies =
      typeof backendResponse.headers.getSetCookie === "function"
        ? backendResponse.headers.getSetCookie()
        : backendResponse.headers.get("set-cookie")
          ? [backendResponse.headers.get("set-cookie")!]
          : [];

    for (const cookie of setCookies) {
      response.headers.append("set-cookie", cookie);
    }

    return response;
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    if (requestBodyTooLarge) {
      return NextResponse.json({ detail: "Request body exceeds the 25 MiB upload limit." }, { status: 413 });
    }
    console.error("Next.js proxy error forwarding to", apiOrigin, err);
    return NextResponse.json(
      { detail: "Backend analysis service unreachable or timed out." },
      { status: 504 },
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
export const PATCH = proxyRequest;
export const HEAD = proxyRequest;
