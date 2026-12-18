import { rateLimit } from "express-rate-limit";
import { isJwtError, verifyAuthToken } from "../utils/authToken.js";

const extractBearerToken = (req) => {
    const authHeader = req.headers?.authorization;
    if (!authHeader || typeof authHeader !== "string") {
        return null;
    }
    const [scheme, token] = authHeader.split(" ");
    if (scheme !== "Bearer" || !token) {
        return null;
    }
    return token.trim();
};

export const requireAuth = async (req, res, next) => {
    try {
        const token = extractBearerToken(req);
        if (!token) {
            return res.status(401).json({ message: "Authentication required" });
        }

        const authResult = await verifyAuthToken(token);
        if (!authResult) {
            return res.status(401).json({ message: "Invalid or expired authentication token" });
        }

        req.user = authResult.user;
        req.authJti = authResult.jti;
        return next();
    } catch (error) {
        if (isJwtError(error)) {
            return res.status(401).json({ message: "Invalid or expired authentication token" });
        }
        return next(error);
    }
};

export const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers?.authorization;
        if (!authHeader) {
            req.user = null;
            return next();
        }

        const token = extractBearerToken(req);
        if (!token) {
            return res.status(401).json({ message: "Malformed authorization header" });
        }

        const authResult = await verifyAuthToken(token);
        if (!authResult) {
            return res.status(401).json({ message: "Invalid or expired authentication token" });
        }

        req.user = authResult.user;
        req.authJti = authResult.jti;
        return next();
    } catch (error) {
        if (isJwtError(error)) {
            return res.status(401).json({ message: "Invalid or expired authentication token" });
        }
        return next(error);
    }
};

export const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.AUTH_RATE_LIMIT_MAX || 30),
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.DISABLE_RATE_LIMIT === "true",
    message: { message: "Too many authentication attempts. Please try again later." }
});
