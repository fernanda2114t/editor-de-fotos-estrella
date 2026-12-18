import { createHash, randomBytes } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { NextRequest, NextResponse } from "next/server";

const scope = "https://www.googleapis.com/auth/drive.readonly";
const cookie = "estrella-drive-flow";
const cookieOptions = { httpOnly: true, sameSite: "lax", path: "/api/auth/google" } as const;
const random = () => randomBytes(32).toString("base64url");
const status = (state: string) => NextResponse.json({ state }, { headers: { "Cache-Control": "no-store" } });

async function verifyDrive(token: string) {
  const response = await fetch("https://www.googleapis.com/drive/v3/files?pageSize=1&fields=files(id)", {
    headers: { Authorization: "Bearer " + token }, cache: "no-store", signal: AbortSignal.timeout(12000),
  });
  return response.status;
}

let session: { token: string; expires: number; key: string } | undefined;
let refreshing: Promise<string> | undefined;
const formats = ["image/jpeg", "image/png", "image/webp"];
const drive = "https://www.googleapis.com/drive/v3/files";

async function content(request: NextRequest, token: string, action: string) {
  const query = request.nextUrl.searchParams;
  const headers = { Authorization: "Bearer " + token };
  const get = (url: string) => fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(25000) });
  const failure = (code: number) => {
    if (code === 401) session = undefined;
    return status(code === 403 ? "forbidden" : "error");
  };
  if (action === "images") {
    const folder = query.get("folder") || "root";
    if (!/^[\w-]+$/.test(folder)) return new NextResponse(null, { status: 400 });
    const recent = folder === "recent";
    const types = recent ? formats : [...formats, "application/vnd.google-apps.folder"];
    const filters = ["trashed = false", "(" + types.map(type => "mimeType = '" + type + "'").join(" or ") + ")"];
    if (!recent) filters.push("'" + folder + "' in parents");
    const params = new URLSearchParams({
      q: filters.join(" and "), fields: "nextPageToken,files(id,name,size,mimeType)",
      pageSize: "40", orderBy: recent ? "modifiedTime desc" : "folder,name_natural", spaces: "drive",
    });
    const cursor = query.get("cursor");
    if (cursor) params.set("pageToken", cursor);
    const response = await get(drive + "?" + params);
    if (!response.ok) return failure(response.status);
    return NextResponse.json(await response.json(), { headers: { "Cache-Control": "private, no-store" } });
  }
  const id = query.get("id");
  if (!id || !/^[\w-]+$/.test(id)) return new NextResponse(null, { status: 400 });
  const meta = await get(drive + "/" + id + "?fields=mimeType,size,thumbnailLink");
  if (!meta.ok) return failure(meta.status);
  const file = await meta.json();
  if (!formats.includes(file.mimeType)) return new NextResponse(null, { status: 415 });
  const thumb = action === "thumbnail" && file.thumbnailLink ? new URL(file.thumbnailLink) : null;
  if (thumb && (thumb.protocol !== "https:" || !thumb.hostname.endsWith(".googleusercontent.com"))) {
    return new NextResponse(null, { status: 403 });
  }
  if (!thumb && Number(file.size) > 20 * 1024 * 1024) return new NextResponse(null, { status: 413 });
  const response = await get(thumb?.href ?? drive + "/" + id + "?alt=media");
  const type = response.headers.get("content-type")?.split(";")[0] ?? "";
  if (!response.ok || !formats.includes(type)) return new NextResponse(null, { status: 502 });
  return new NextResponse(response.body, { headers: {
    "Content-Type": type, "Cache-Control": "private, no-store", "Cross-Origin-Resource-Policy": "same-origin",
  } });
}
export async function GET(request: NextRequest, context: RouteContext<"/api/auth/google/[action]">) {
  const { action } = await context.params;
  const file = process.env.ESTRELLA_GOOGLE_JSON;
  const redirect = process.env.GOOGLE_REDIRECT_URI;
  if (!file || !redirect) return status("unconfigured");
  const origin = new URL(redirect).origin;
  if (origin !== "http://127.0.0.1:3011" || request.headers.get("host") !== new URL(origin).host) {
    return new NextResponse(null, { status: 403 });
  }
  const finish = (result: string) => {
    const response = NextResponse.redirect(origin + "/?drive=" + result);
    response.cookies.set(cookie, "", { ...cookieOptions, maxAge: 0 });
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  };
  try {
    const { web } = JSON.parse(await readFile(file, "utf8"));
    if (!web?.client_id || !web.client_secret || !web.redirect_uris?.includes(redirect)) return status("unconfigured");
    const tokenFile = join(dirname(file), "estrella-drive-token.json");
    async function exchange(params: Record<string, string>) {
      const response = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST", signal: AbortSignal.timeout(15000),
        body: new URLSearchParams({ client_id: web.client_id, client_secret: web.client_secret, ...params }),
      });
      if (!response.ok) throw new Error("OAuth");
      return response.json();
    }

    if (action === "connect") {
      const state = random();
      const verifier = random();
      const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      url.search = new URLSearchParams({
        client_id: web.client_id, redirect_uri: redirect, scope, response_type: "code",
        access_type: "offline", prompt: "consent", state, code_challenge_method: "S256",
        code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      }).toString();
      const response = NextResponse.redirect(url);
      response.headers.set("Cache-Control", "no-store");
      response.cookies.set(cookie, state + "." + verifier, { ...cookieOptions, maxAge: 600 });
      return response;
    }

    if (action === "callback") {
      const [state, verifier] = (request.cookies.get(cookie)?.value ?? "").split(".");
      const query = request.nextUrl.searchParams;
      if (!state || !verifier || query.get("state") !== state) return finish("expired");
      const code = query.get("code");
      if (!code) return finish("cancelled");
      const tokens = await exchange({ code, code_verifier: verifier, redirect_uri: redirect, grant_type: "authorization_code" });
      if (!tokens.refresh_token || !tokens.scope?.split(" ").includes(scope)) return finish("denied");
      const temporary = tokenFile + "." + random();
      await writeFile(temporary, JSON.stringify({ refresh_token: tokens.refresh_token }), { mode: 0o600, flag: "wx" });
      await rename(temporary, tokenFile);
      return finish("authorized");
    }

    if (["status", "images", "thumbnail", "image"].includes(action)) {
      if (request.headers.get("sec-fetch-site") === "cross-site") return new NextResponse(null, { status: 403 });
      const saved = await readFile(tokenFile, "utf8").catch((error) => {
        if (error.code === "ENOENT") return null;
        throw error;
      });
      if (!saved) return status("pending");
      const key = createHash("sha256").update(saved).digest("hex");
      if (!session || session.key !== key || session.expires <= Date.now()) {
        refreshing ??= exchange({ grant_type: "refresh_token", refresh_token: JSON.parse(saved).refresh_token })
          .then(tokens => {
            if (!tokens.scope?.split(" ").includes(scope)) throw new Error("scope");
            session = { key, token: tokens.access_token, expires: Date.now() + (tokens.expires_in - 60) * 1000 };
            return session.token;
          }).finally(() => { refreshing = undefined; });
        await refreshing;
      }
      if (!session || session.key !== key) return status("error");
      if (action !== "status") return await content(request, session.token, action);
      const result = await verifyDrive(session.token);
      return status(result === 200 ? "connected" : result === 403 ? "forbidden" : "error");
    }
    return new NextResponse(null, { status: 404 });
  } catch {
    return action === "callback" || action === "connect" ? finish("error") : status("error");
  }
}
