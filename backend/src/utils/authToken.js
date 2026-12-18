import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { Session } from "../models/session.model.js";
import { User } from "../models/user.model.js";

const MAX_ACTIVE_SESSIONS = 10;

const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.trim().length < 16) {
        throw new Error("JWT_SECRET environment variable must be configured (at least 16 characters).");
    }
    return secret;
};

export const isJwtError = (error) =>
    error?.name === "JsonWebTokenError" ||
    error?.name === "TokenExpiredError" ||
    error?.name === "NotBeforeError";

/**
 * Signs a JWT and atomically persists its JTI in the Session collection (TTL-indexed).
 */
export const createAuthSession = async (user) => {
    const jti = crypto.randomBytes(16).toString("hex");
    const expiresIn = process.env.JWT_EXPIRES_IN || "7d";
    const token = jwt.sign(
        {
            sub: user._id.toString(),
            username: user.username,
            name: user.name,
            jti
        },
        getJwtSecret(),
        { expiresIn }
    );

    const decoded = jwt.decode(token);
    const expiresAt = decoded?.exp
        ? new Date(decoded.exp * 1000)
        : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await Session.create({
        userId: user._id,
        jti,
        expiresAt
    });

    // Enforce bounded active session count per user without document-version race conditions
    const overflow = await Session.find({ userId: user._id })
        .sort({ createdAt: -1 })
        .skip(MAX_ACTIVE_SESSIONS)
        .select("_id")
        .lean();

    if (overflow.length > 0) {
        await Session.deleteMany({ _id: { $in: overflow.map((doc) => doc._id) } });
    }

    return { token, jti, expiresAt };
};

/**
 * Verifies a JWT signature, expiration, and confirms its JTI exists in active Sessions.
 */
export const verifyAuthToken = async (token) => {
    if (!token || typeof token !== "string" || token.trim() === "") {
        return null;
    }

    const payload = jwt.verify(token.trim(), getJwtSecret());
    if (!payload?.sub || !payload?.jti) {
        return null;
    }

    const now = new Date();
    const [session, user] = await Promise.all([
        Session.findOne({
            jti: payload.jti,
            userId: payload.sub,
            expiresAt: { $gt: now }
        }).lean(),
        User.findById(payload.sub)
    ]);

    if (!session || !user) {
        return null;
    }

    return { user, jti: payload.jti };
};

export const isSessionActive = async (userId, jti) => {
    if (!userId || !jti) return false;
    const exists = await Session.exists({
        userId,
        jti,
        expiresAt: { $gt: new Date() }
    });
    return Boolean(exists);
};

export const normalizeMeetingCode = (rawCode) => {
    if (typeof rawCode !== "string") return "";
    return rawCode.trim().toLowerCase();
};

export const isValidMeetingCode = (code) => /^[a-z0-9_-]{3,64}$/.test(code);
