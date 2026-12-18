const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  });
}

function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return "";
  const allowed = String(env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return allowed.includes(origin) ? origin : "";
}

function corsHeaders(origin) {
  if (!origin) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "Authorization,Content-Type",
    "access-control-max-age": "86400",
    "vary": "Origin",
  };
}

function decodeJwtPayload(token) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Malformed Firebase ID token.");
  const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return JSON.parse(atob(padded));
}

async function verifyFirebaseIdToken(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return { error: "A Firebase ID token is required.", status: 401 };

  if (!env.FIREBASE_API_KEY) {
    return { error: "Firebase token verification is not configured yet.", status: 503 };
  }

  let claims;
  try {
    claims = decodeJwtPayload(match[1]);
  } catch {
    return { error: "Invalid Firebase ID token.", status: 401 };
  }

  const projectId = String(env.FIREBASE_PROJECT_ID || "");
  const now = Math.floor(Date.now() / 1000);
  if (
    !projectId ||
    claims.aud !== projectId ||
    claims.iss !== `https://securetoken.google.com/${projectId}` ||
    typeof claims.sub !== "string" ||
    claims.sub.length === 0 ||
    typeof claims.exp !== "number" ||
    claims.exp <= now ||
    typeof claims.iat !== "number" ||
    claims.iat > now + 300
  ) {
    return { error: "Firebase ID token claims are invalid or expired.", status: 401 };
  }

  // Firebase Identity Toolkit validates the token signature and returns the
  // authoritative UID. Decoded JWT claims alone are never treated as proof.
  let lookup;
  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idToken: match[1] }),
      }
    );
    if (!response.ok) {
      return { error: "Firebase rejected the ID token.", status: 401 };
    }
    lookup = await response.json();
  } catch {
    return { error: "Firebase Authentication verification is temporarily unavailable.", status: 502 };
  }

  const firebaseUser = Array.isArray(lookup.users) ? lookup.users[0] : null;
  if (!firebaseUser || firebaseUser.localId !== claims.sub) {
    return { error: "Firebase user verification failed.", status: 401 };
  }

  return {
    user: {
      uid: firebaseUser.localId,
      email: typeof firebaseUser.email === "string" ? firebaseUser.email : "",
      emailVerified: firebaseUser.emailVerified === true,
      admin: claims.admin === true,
    },
  };
}

export default {
  async fetch(request, env) {
    const origin = allowedOrigin(request, env);
    const cors = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      if (request.headers.get("Origin") && !origin) {
        return json({ error: "Origin is not allowed." }, 403);
      }
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (request.headers.get("Origin") && !origin) {
      return json({ error: "Origin is not allowed." }, 403);
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({
        ok: true,
        service: "nafasat-api",
        stage: "foundation",
        firebaseProject: env.FIREBASE_PROJECT_ID || null,
      }, 200, cors);
    }

    if (url.pathname === "/v1/auth/verify" && request.method === "POST") {
      const result = await verifyFirebaseIdToken(request, env);
      if (result.error) return json({ error: result.error }, result.status, cors);
      return json({ ok: true, user: result.user }, 200, cors);
    }

    return json({ error: "Not found." }, 404, cors);
  },
};
