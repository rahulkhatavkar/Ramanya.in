const MAX_LENGTHS = {
  name: 120,
  email: 320,
  subject: 200,
  message: 5000,
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/inquiries") {
      if (request.method !== "POST") {
        return jsonResponse({ ok: false, error: "Method not allowed" }, 405, { Allow: "POST" });
      }
      return saveInquiry(request, env, url);
    }

    if (url.pathname === "/api/inquiries.csv") {
      if (request.method !== "GET") {
        return jsonResponse({ ok: false, error: "Method not allowed" }, 405, { Allow: "GET" });
      }
      return exportInquiries(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};

async function saveInquiry(request, env, url) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) {
    return jsonResponse({ ok: false, error: "Forbidden" }, 403);
  }

  if (!request.headers.get("Content-Type")?.includes("application/json")) {
    return jsonResponse({ ok: false, error: "Expected JSON" }, 415);
  }

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 8192) {
    return jsonResponse({ ok: false, error: "Request too large" }, 413);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "Invalid request" }, 400);
  }

  if (typeof payload.website === "string" && payload.website.trim()) {
    return jsonResponse({ ok: true });
  }

  const inquiry = {};
  for (const [field, maxLength] of Object.entries(MAX_LENGTHS)) {
    if (typeof payload[field] !== "string") {
      return jsonResponse({ ok: false, error: "Please complete all fields" }, 400);
    }
    inquiry[field] = payload[field].trim();
    if (!inquiry[field] || inquiry[field].length > maxLength) {
      return jsonResponse({ ok: false, error: "Please check the form fields" }, 400);
    }
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inquiry.email)) {
    return jsonResponse({ ok: false, error: "Please provide a valid email address" }, 400);
  }

  try {
    await env.DB.prepare(
      "INSERT INTO inquiries (name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?)",
    )
      .bind(
        inquiry.name,
        inquiry.email,
        inquiry.subject,
        inquiry.message,
        new Date().toISOString(),
      )
      .run();
  } catch {
    return jsonResponse({ ok: false, error: "Inquiry storage is unavailable" }, 503);
  }

  return jsonResponse({ ok: true }, 201);
}

async function exportInquiries(request, env) {
  if (!env.EXPORT_PASSWORD) {
    return new Response("CSV export is not configured.", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  if (!isAuthorized(request, env.EXPORT_PASSWORD)) {
    return new Response("Authentication required.", {
      status: 401,
      headers: {
        "Cache-Control": "no-store",
        "WWW-Authenticate": 'Basic realm="Ramanya inquiries"',
      },
    });
  }

  const { results } = await env.DB.prepare(
    "SELECT created_at, name, email, subject, message FROM inquiries ORDER BY id ASC",
  ).all();
  const rows = [
    ["Submitted at", "Name", "Email", "Subject", "Message"],
    ...results.map((row) => [row.created_at, row.name, row.email, row.subject, row.message]),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;

  return new Response(csv, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Disposition": 'attachment; filename="ramanya-inquiries.csv"',
      "Content-Type": "text/csv; charset=utf-8",
    },
  });
}

function isAuthorized(request, password) {
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Basic ")) return false;

  try {
    const credentials = atob(authorization.slice(6));
    const separator = credentials.indexOf(":");
    return separator > 0 && credentials.slice(0, separator) === "export" && credentials.slice(separator + 1) === password;
  } catch {
    return false;
  }
}

function csvCell(value) {
  const text = String(value ?? "");
  const safeText = /^[\t\r\n ]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...extraHeaders },
  });
}