import nodemailer from "nodemailer";

// Recovery is opt-in until a trusted origin and SMTP account are configured.
export function mailConfig(env = process.env) {
    if (env.PASSWORD_RECOVERY_ENABLED === undefined || env.PASSWORD_RECOVERY_ENABLED === "0") return null;
    if (env.PASSWORD_RECOVERY_ENABLED !== "1") throw new Error("Invalid PASSWORD_RECOVERY_ENABLED");
    const localFixture = env.NODE_ENV === "test" && env.SMTP_HOST === "127.0.0.1" && env.SMTP_ALLOW_INSECURE_LOCAL === "1";
    const port = Number(env.SMTP_PORT || 587);
    let origin;
    try { origin = new URL(env.PUBLIC_ORIGIN); } catch { throw new Error("Password recovery requires PUBLIC_ORIGIN"); }
    const localOrigin = origin.protocol === "http:" && ["localhost","127.0.0.1"].includes(origin.hostname);
    if (origin.origin !== env.PUBLIC_ORIGIN || (origin.protocol !== "https:" && !(env.NODE_ENV !== "production" && localOrigin))) throw new Error("Invalid password recovery PUBLIC_ORIGIN");
    if (!env.SMTP_HOST || !Number.isInteger(port) || port < 1 || port > 65535 ||
        !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(env.SMTP_FROM || "") ||
        (!localFixture && (!env.SMTP_USER || !env.SMTP_PASSWORD))) throw new Error("Invalid SMTP configuration");
    if (env.SMTP_SECURE !== undefined && !["0","1"].includes(env.SMTP_SECURE)) throw new Error("Invalid SMTP_SECURE");
    if (env.SMTP_ALLOW_INSECURE_LOCAL === "1" && !localFixture) throw new Error("Insecure SMTP is only permitted for isolated tests");
    const secure = env.SMTP_SECURE === "1" || (env.SMTP_SECURE === undefined && port === 465);
    return { origin: origin.origin, from: env.SMTP_FROM, options: {
        host: env.SMTP_HOST, port, secure, requireTLS: !secure && !localFixture,
        ignoreTLS: localFixture, ...(localFixture ? {} : { auth: {user: env.SMTP_USER, pass: env.SMTP_PASSWORD} }),
        connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 10000,
        logger: false, debug: false, disableFileAccess: true, disableUrlAccess: true
    } };
}

export async function sendResetEmail(config, email, token) {
    const url = new URL("/reset-password.html", config.origin);
    url.hash = "token=" + token;
    const transport = nodemailer.createTransport(config.options);
    try {
        await transport.sendMail({
            from: config.from, to: {address: email, name: ""}, subject: "CampusLibrary password reset",
            text: "A password reset was requested. Open this link within 20 minutes: " + url.href +
                "\nIf you did not request a reset, ignore this email. Never share this link.",
            disableFileAccess: true, disableUrlAccess: true
        });
    } finally { transport.close(); }
}
