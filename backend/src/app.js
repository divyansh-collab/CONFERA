import "dotenv/config";
import dns from "node:dns";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { createServer } from "node:http";
import { fileURLToPath, pathToFileURL } from "node:url";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import { connectToSocket } from "./controllers/socketManager.js";
import userRoutes from "./routes/users.routes.js";
import meetingRoutes from "./routes/meetings.routes.js";
import aiRoutes from "./routes/ai.routes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const buildCorsOrigins = () => {
    const origins = (process.env.CLIENT_ORIGIN || "http://localhost:3000")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
    for (const localOrigin of [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000"
    ]) {
        if (!origins.includes(localOrigin)) {
            origins.push(localOrigin);
        }
    }
    return origins;
};

export const createAppServer = () => {
    const app = express();
    const server = createServer(app);
    const io = connectToSocket(server);
    const allowedOrigins = buildCorsOrigins();

    app.locals.syncRoomLock = io.syncRoomLock;
    app.locals.syncRoomWaiting = io.syncRoomWaiting;
    app.locals.getRoomTranscript = io.getRoomTranscript;
    app.locals.isUserActiveInRoom = io.isUserActiveInRoom;
    app.set("port", Number(process.env.PORT) || 8000);
    app.set("trust proxy", 1);
    app.use(helmet({ contentSecurityPolicy: false }));

    const corsOptionsDelegate = (req, callback) => {
        const origin = req.headers.origin;
        if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
            return callback(null, { origin: true, credentials: true });
        }
        try {
            if (req.headers.host && new URL(origin).host === req.headers.host) {
                return callback(null, { origin: true, credentials: true });
            }
        } catch (e) {
            // Invalid origin URL
        }
        const err = new Error("CORS origin not allowed");
        err.status = 403;
        return callback(err);
    };

    app.use(cors(corsOptionsDelegate));
    app.use(express.json({ limit: "40kb" }));
    app.use(express.urlencoded({ limit: "40kb", extended: true }));

    app.get("/api/v1/health", (req, res) => {
        const dbConnected = mongoose.connection.readyState === 1;
        res.status(dbConnected ? 200 : 503).json({
            status: dbConnected ? "ok" : "degraded",
            database: dbConnected ? "connected" : "disconnected"
        });
    });

    app.use("/api/v1/users", userRoutes);
    app.use("/api/v1/meetings", meetingRoutes);
    app.use("/api/v1/ai", aiRoutes);

    app.use("/api/*", (req, res) => {
        res.status(404).json({ message: "API route not found" });
    });

    const frontendBuildDir = path.resolve(__dirname, "../../frontend/build");
    const frontendIndexPath = path.join(frontendBuildDir, "index.html");
    if (process.env.SERVE_FRONTEND !== "false" && fs.existsSync(frontendIndexPath)) {
        app.use(express.static(frontendBuildDir));
        app.get("*", (req, res) => {
            res.sendFile(frontendIndexPath);
        });
    } else {
        app.use((req, res) => {
            res.status(404).json({ message: "API route not found" });
        });
    }

    // Global JSON error handler prevents Express from rendering HTML stack traces
    app.use((err, req, res, next) => {
        if (res.headersSent) {
            return next(err);
        }

        if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
            return res.status(400).json({ message: "Invalid JSON payload" });
        }

        if (err?.type === "entity.too.large" || err?.status === 413) {
            return res.status(413).json({ message: "Request payload exceeds size limit" });
        }

        if (err?.status === 403) {
            return res.status(403).json({ message: err.message || "Forbidden" });
        }

        if (err?.name === "ValidationError" || err?.name === "CastError") {
            return res.status(400).json({ message: "Invalid request data" });
        }

        console.error("Unhandled backend error:", err?.message || err);
        return res.status(err?.status || 500).json({
            message: "Internal server error"
        });
    });

    return { app, server, io };
};

export const startServer = async () => {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
        throw new Error("MONGODB_URI is not configured. Check backend/.env.");
    }
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 16) {
        throw new Error("JWT_SECRET must be configured (at least 16 characters). Check backend/.env.");
    }

    mongoose.set("strictQuery", true);

    const { app, server, io } = createAppServer();
    let connectionDb;
    try {
        connectionDb = await mongoose.connect(mongoUri);
    } catch (err) {
        if (mongoUri.startsWith("mongodb+srv://") && /querySrv/i.test(err?.message || "")) {
            dns.setServers(["8.8.8.8", "1.1.1.1"]);
            connectionDb = await mongoose.connect(mongoUri);
        } else {
            throw err;
        }
    }
    console.log(`MongoDB connected: ${connectionDb.connection.host}/${connectionDb.connection.name}`);

    const port = app.get("port");
    await new Promise((resolve) => {
        server.listen(port, resolve);
    });
    console.log(`Server listening on http://localhost:${port}`);

    let shuttingDown = false;
    const shutdown = async (signal) => {
        if (shuttingDown) return;
        shuttingDown = true;
        console.log(`Received ${signal}; closing server cleanly...`);
        io.close();
        await new Promise((resolve) => server.close(resolve));
        await mongoose.disconnect().catch(() => {});
        process.exit(0);
    };

    process.once("SIGINT", () => shutdown("SIGINT"));
    process.once("SIGTERM", () => shutdown("SIGTERM"));

    return { app, server, io };
};

const isDirectEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectEntry) {
    startServer().catch((err) => {
        console.error("Failed to start server:", err.message);
        process.exit(1);
    });
}
