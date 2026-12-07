import { ApiError } from "../utils/ApiError.js";
import { mailConfig } from "./mail.js";

export function validateRuntime(env = process.env) {
    const production = env.NODE_ENV === "production";
    const port = Number(env.PORT || 8000);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
    if (!/^mongodb(?:\+srv)?:\/\//.test(env.MONGODB_URI || "")) throw new Error("MONGODB_URI is required");
    for (const key of ["ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET"]) {
        if (!env[key] || (production && (Buffer.byteLength(env[key]) < 32 || /replace-with|ci-only|example|changeme/i.test(env[key])))) throw new Error("Invalid " + key);
    }
    if (env.ACCESS_TOKEN_SECRET === env.REFRESH_TOKEN_SECRET) throw new Error("Signing secrets must differ");
    for (const key of ["ACCESS_TOKEN_EXPIRY", "REFRESH_TOKEN_EXPIRY"]) {
        if (!/^[1-9]\d*(s|m|h|d)$/.test(env[key] || "")) throw new Error("Invalid " + key);
    }
    if (production) {
        let origin;
        try { origin = new URL(env.PUBLIC_ORIGIN); } catch { throw new Error("PUBLIC_ORIGIN must be an HTTPS origin"); }
        if (origin.protocol !== "https:" || origin.origin !== env.PUBLIC_ORIGIN) throw new Error("PUBLIC_ORIGIN must be an HTTPS origin");
        if (env.CORS_ORIGIN && env.CORS_ORIGIN !== env.PUBLIC_ORIGIN) throw new Error("Production requires same-origin frontend");
    }
    if (env.TRUST_PROXY !== undefined && !["0","1"].includes(env.TRUST_PROXY)) throw new Error("TRUST_PROXY must be 0 or 1");
    mailConfig(env);
    return { production, port };
}

export function cookieOptions(env = process.env) {
    return { httpOnly: true, sameSite: "lax", secure: env.NODE_ENV === "production", path: "/" };
}

export function allowedOrigins(env = process.env) {
    return env.NODE_ENV === "production" ? [env.PUBLIC_ORIGIN].filter(Boolean) :
        [env.PUBLIC_ORIGIN, env.CORS_ORIGIN, "http://localhost:5500", "http://127.0.0.1:5500", "http://localhost:"+(env.PORT || 8000), "http://127.0.0.1:"+(env.PORT || 8000)].filter(Boolean);
}

export function enforceBrowserOrigin(req, res, next) {
    if (["GET","HEAD","OPTIONS"].includes(req.method)) return next();
    const origin = req.get("Origin");
    if ((origin && !allowedOrigins().includes(origin)) || req.get("Sec-Fetch-Site") === "cross-site") {
        return next(new ApiError(403, "Cross-origin request denied"));
    }
    return next();
}
