

const ALLOWED_ORIGINS = new Set([
  "https://starestkor.github.io",
  "https://korean-travel-assistant.pages.dev"
]);

const DEFAULT_ORIGIN = "https://starestkor.github.io";

export function cors(origin) {
  const allowedOrigin = ALLOWED_ORIGINS.has(origin)
    ? origin
    : DEFAULT_ORIGIN;

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

export function json(data, status = 200, origin = DEFAULT_ORIGIN) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...cors(origin),
      "Content-Type": "application/json; charset=utf-8"
    }
  });
}

export function preflight(origin = DEFAULT_ORIGIN) {
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return new Response(null, { status: 403 });
  }

  return new Response(null, {
    status: 204,
    headers: cors(origin || DEFAULT_ORIGIN)
  });
}

export async function verifyGoogle(request, env) {
  const origin = request.headers.get("Origin");

  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    throw new Error("Origin not allowed");
  }

  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ")
    ? auth.slice(7)
    : "";

  if (!token) {
    throw new Error("Google login required");
  }

  const response = await fetch(
    "https://oauth2.googleapis.com/tokeninfo?id_token=" +
    encodeURIComponent(token)
  );

  if (!response.ok) {
    throw new Error(
      "Google token expired or invalid. Please sign in again."
    );
  }

  const info = await response.json();

  const validIssuer = [
    "accounts.google.com",
    "https://accounts.google.com"
  ].includes(info.iss);

  const validAudience = info.aud === env.GOOGLE_CLIENT_ID;
  const validExpiration =
    Number(info.exp) * 1000 > Date.now();

  const validEmail =
    info.email_verified === "true" ||
    info.email_verified === true;

  if (
    !validAudience ||
    !validIssuer ||
    !validExpiration ||
    !validEmail ||
    !info.sub
  ) {
    throw new Error("Google account verification failed");
  }

  return {
    id: info.sub,
    email: info.email || "",
    name: info.name || "",
    picture: info.picture || ""
  };
}

export function safeError(error) {
  return error?.message || "Request failed";
}
