import bcrypt from "bcrypt";
import { Server } from "socket.io";
import { MeetingRoom } from "../models/meetingRoom.model.js";
import {
    isJwtError,
    isSessionActive,
    isValidMeetingCode,
    normalizeMeetingCode,
    verifyAuthToken
} from "../utils/authToken.js";

const MAX_SIGNAL_LENGTH = 64 * 1024;
const MAX_CHAT_LENGTH = 2000;

const isPlainObject = (value) =>
    value !== null && typeof value === "object" && !Array.isArray(value);

const buildAllowedOrigins = () => {
    const configured = (process.env.CLIENT_ORIGIN || "http://localhost:3000")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    for (const localOrigin of [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000"
    ]) {
        if (!configured.includes(localOrigin)) {
            configured.push(localOrigin);
        }
    }
    return configured;
};

export const connectToSocket = (server) => {
    const allowedOrigins = buildAllowedOrigins();

    const io = new Server(server, {
        maxHttpBufferSize: 100 * 1024,
        cors: {
            origin: allowedOrigins.includes("*") ? true : allowedOrigins,
            methods: ["GET", "POST"],
            credentials: true
        },
        allowRequest: (req, callback) => {
            const origin = req.headers.origin;
            const host = req.headers.host;
            if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }
            try {
                if (host && new URL(origin).host === host) {
                    return callback(null, true);
                }
            } catch (e) {
                // Invalid origin URL
            }
            return callback("Origin not allowed", false);
        }
    });

    const rooms = new Map();
    const socketToRoom = new Map();

    const getParticipantsList = (room) => Array.from(room.participants.values());
    const getConnectionsList = (room) => Array.from(room.participants.keys());

    const removeSocketFromRoom = (socketId) => {
        const roomCode = socketToRoom.get(socketId);
        socketToRoom.delete(socketId);

        if (!roomCode) return;

        const room = rooms.get(roomCode);
        if (!room) return;

        room.participants.delete(socketId);

        const targetSocket = io.sockets.sockets.get(socketId);
        if (targetSocket) {
            targetSocket.leave(roomCode);
        }

        if (room.participants.size === 0) {
            rooms.delete(roomCode);
        } else {
            io.to(roomCode).emit("user-left", socketId, getParticipantsList(room));
        }
    };

    const verifyActiveHostSocket = async (socket) => {
        const roomCode = socketToRoom.get(socket.id);
        if (!roomCode) return null;

        const room = rooms.get(roomCode);
        const caller = room?.participants.get(socket.id);
        if (!room || !caller?.isHost) {
            return null;
        }

        if (socket.data.user && socket.data.jti) {
            const stillActive = await isSessionActive(socket.data.user._id, socket.data.jti);
            if (!stillActive) {
                return { revoked: true };
            }
        }

        return { roomCode, room, caller };
    };

    io.syncRoomLock = (roomCode, isLocked) => {
        const room = rooms.get(roomCode);
        if (!room) return;
        room.isLocked = Boolean(isLocked);
        io.to(roomCode).emit("room-lock-updated", { isLocked: room.isLocked });
    };

    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;
            if (!token) {
                socket.data.user = null;
                socket.data.jti = null;
                socket.data.isGuest = true;
                return next();
            }

            const authResult = await verifyAuthToken(token);
            if (!authResult) {
                return next(new Error("Unauthorized: Invalid or expired session"));
            }

            socket.data.user = authResult.user;
            socket.data.jti = authResult.jti;
            socket.data.isGuest = false;
            return next();
        } catch (error) {
            if (isJwtError(error)) {
                return next(new Error("Unauthorized: Invalid or expired session"));
            }
            return next(new Error("Service unavailable: Unable to verify authentication"));
        }
    });

    io.on("connection", (socket) => {
        socket.on("join-call", async (payload) => {
            try {
                const isObj = isPlainObject(payload);
                const rawCode = typeof payload === "string" ? payload : (isObj ? payload.roomCode : "");
                const roomCode = normalizeMeetingCode(rawCode);

                if (!isValidMeetingCode(roomCode)) {
                    socket.emit("join-error", {
                        code: "INVALID_CODE",
                        message: "Invalid meeting code. Use 3-64 letters, numbers, '-' or '_'."
                    });
                    return;
                }

                if (socket.data.user && socket.data.jti) {
                    const sessionValid = await isSessionActive(socket.data.user._id, socket.data.jti);
                    if (!sessionValid) {
                        socket.emit("join-error", {
                            code: "SESSION_REVOKED",
                            message: "Your session has expired or been logged out. Please sign in again."
                        });
                        return;
                    }
                }

                if (socketToRoom.has(socket.id)) {
                    removeSocketFromRoom(socket.id);
                }

                const dbRoom = await MeetingRoom.findOne({ meetingCode: roomCode }).select("+passcodeHash");
                const existingRoomState = rooms.get(roomCode);

                let isHost = false;
                let isLocked = Boolean(existingRoomState?.isLocked);

                if (dbRoom) {
                    isHost = Boolean(socket.data.user && dbRoom.hostId.equals(socket.data.user._id));
                    isLocked = Boolean(dbRoom.isLocked);

                    if (!dbRoom.allowGuests && !socket.data.user) {
                        socket.emit("join-error", {
                            code: "AUTH_REQUIRED",
                            message: "This meeting is restricted to signed-in users."
                        });
                        return;
                    }

                    if (isLocked && !isHost) {
                        socket.emit("join-error", {
                            code: "ROOM_LOCKED",
                            message: "This meeting has been locked by the host."
                        });
                        return;
                    }

                    if (dbRoom.passcodeHash && !isHost) {
                        const suppliedPasscode = isObj && typeof payload.passcode === "string"
                            ? payload.passcode.trim()
                            : "";
                        const passcodeValid = suppliedPasscode
                            ? await bcrypt.compare(suppliedPasscode, dbRoom.passcodeHash)
                            : false;

                        if (!passcodeValid) {
                            socket.emit("join-error", {
                                code: "INVALID_PASSCODE",
                                message: "Invalid or missing meeting passcode."
                            });
                            return;
                        }
                    }
                } else if (existingRoomState) {
                    isHost = Boolean(
                        socket.data.user &&
                        existingRoomState.hostUserId === socket.data.user._id.toString()
                    );
                    if (existingRoomState.isLocked && !isHost) {
                        socket.emit("join-error", {
                            code: "ROOM_LOCKED",
                            message: "This meeting has been locked by the host."
                        });
                        return;
                    }
                } else if (socket.data.user) {
                    isHost = true;
                }

                const requestedName = isObj && typeof payload.displayName === "string"
                    ? payload.displayName.trim().slice(0, 50)
                    : "";

                const displayName = socket.data.user
                    ? (requestedName || socket.data.user.name)
                    : (requestedName || "Guest");

                if (!rooms.has(roomCode)) {
                    rooms.set(roomCode, {
                        participants: new Map(),
                        messages: [],
                        isLocked,
                        hostUserId: dbRoom
                            ? dbRoom.hostId.toString()
                            : (socket.data.user ? socket.data.user._id.toString() : null)
                    });
                } else if (dbRoom) {
                    existingRoomState.isLocked = dbRoom.isLocked;
                    existingRoomState.hostUserId = dbRoom.hostId.toString();
                }

                const room = rooms.get(roomCode);
                room.participants.set(socket.id, {
                    socketId: socket.id,
                    displayName,
                    username: socket.data.user ? socket.data.user.username : null,
                    isHost,
                    isGuest: !socket.data.user
                });
                socketToRoom.set(socket.id, roomCode);

                await socket.join(roomCode);

                const participants = getParticipantsList(room);
                const connections = getConnectionsList(room);

                socket.emit("room-joined", {
                    roomCode,
                    isHost,
                    isLocked: room.isLocked,
                    participants,
                    messages: room.messages
                });

                io.to(roomCode).emit("user-joined", socket.id, connections, participants);
            } catch (error) {
                socket.emit("join-error", {
                    code: "JOIN_FAILED",
                    message: "Unable to join the meeting right now."
                });
            }
        });

        socket.on("signal", (toId, message) => {
            if (typeof toId !== "string" || typeof message !== "string") return;
            if (!message || message.length > MAX_SIGNAL_LENGTH) return;
            if (toId === socket.id) return;

            const senderRoom = socketToRoom.get(socket.id);
            const targetRoom = socketToRoom.get(toId);
            if (!senderRoom || senderRoom !== targetRoom) {
                return;
            }

            io.to(toId).emit("signal", socket.id, message);
        });

        socket.on("chat-message", (rawData) => {
            const roomCode = socketToRoom.get(socket.id);
            if (!roomCode) return;

            const room = rooms.get(roomCode);
            const participant = room?.participants.get(socket.id);
            if (!room || !participant) return;

            if (typeof rawData !== "string") return;
            const text = rawData.trim();
            if (!text || text.length > MAX_CHAT_LENGTH) return;

            const entry = {
                data: text,
                sender: participant.displayName,
                socketIdSender: socket.id,
                isHost: participant.isHost,
                timestamp: new Date().toISOString()
            };

            room.messages.push(entry);
            if (room.messages.length > 200) {
                room.messages = room.messages.slice(-200);
            }

            io.to(roomCode).emit(
                "chat-message",
                entry.data,
                entry.sender,
                entry.socketIdSender,
                { isHost: entry.isHost, timestamp: entry.timestamp }
            );
        });

        socket.on("toggle-room-lock", async () => {
            try {
                const ctx = await verifyActiveHostSocket(socket);
                if (!ctx) {
                    socket.emit("room-error", { message: "Only the host can lock or unlock the room." });
                    return;
                }
                if (ctx.revoked) {
                    socket.emit("room-error", { message: "Session revoked. Please sign in again." });
                    return;
                }

                ctx.room.isLocked = !ctx.room.isLocked;
                await MeetingRoom.updateOne(
                    { meetingCode: ctx.roomCode },
                    { $set: { isLocked: ctx.room.isLocked } }
                ).catch(() => {});

                io.to(ctx.roomCode).emit("room-lock-updated", { isLocked: ctx.room.isLocked });
            } catch (error) {
                socket.emit("room-error", { message: "Unable to update room lock state." });
            }
        });

        socket.on("mute-participant", async (targetSocketId) => {
            try {
                if (typeof targetSocketId !== "string") return;
                const ctx = await verifyActiveHostSocket(socket);
                if (!ctx) {
                    socket.emit("room-error", { message: "Only the host can mute participants." });
                    return;
                }
                if (ctx.revoked) {
                    socket.emit("room-error", { message: "Session revoked. Please sign in again." });
                    return;
                }

                if (targetSocketId === socket.id || !ctx.room.participants.has(targetSocketId)) return;
                io.to(targetSocketId).emit("force-mute", { by: ctx.caller.displayName });
            } catch (error) {
                socket.emit("room-error", { message: "Unable to mute participant." });
            }
        });

        socket.on("kick-participant", async (targetSocketId) => {
            try {
                if (typeof targetSocketId !== "string") return;
                const ctx = await verifyActiveHostSocket(socket);
                if (!ctx) {
                    socket.emit("room-error", { message: "Only the host can remove participants." });
                    return;
                }
                if (ctx.revoked) {
                    socket.emit("room-error", { message: "Session revoked. Please sign in again." });
                    return;
                }

                if (targetSocketId === socket.id || !ctx.room.participants.has(targetSocketId)) return;
                io.to(targetSocketId).emit("kicked-from-call", {
                    message: "You were removed from the meeting by the host."
                });
                removeSocketFromRoom(targetSocketId);
            } catch (error) {
                socket.emit("room-error", { message: "Unable to remove participant." });
            }
        });

        socket.on("end-meeting", async () => {
            try {
                const ctx = await verifyActiveHostSocket(socket);
                if (!ctx) {
                    socket.emit("room-error", { message: "Only the host can end the meeting for everyone." });
                    return;
                }
                if (ctx.revoked) {
                    socket.emit("room-error", { message: "Session revoked. Please sign in again." });
                    return;
                }

                io.to(ctx.roomCode).emit("meeting-ended", {
                    message: "The host ended the meeting."
                });

                const memberIds = getConnectionsList(ctx.room);
                for (const memberId of memberIds) {
                    socketToRoom.delete(memberId);
                    const memberSocket = io.sockets.sockets.get(memberId);
                    if (memberSocket) {
                        memberSocket.leave(ctx.roomCode);
                    }
                }
                rooms.delete(ctx.roomCode);
            } catch (error) {
                socket.emit("room-error", { message: "Unable to end meeting." });
            }
        });

        socket.on("leave-call", () => {
            removeSocketFromRoom(socket.id);
        });

        socket.on("disconnect", () => {
            removeSocketFromRoom(socket.id);
        });
    });

    return io;
};
