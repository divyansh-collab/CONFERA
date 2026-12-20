import bcrypt from "bcrypt";
import { Server } from "socket.io";
import { MeetingRoom } from "../models/meetingRoom.model.js";
import { MeetingSummary } from "../models/meetingSummary.model.js";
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
    const socketToWaitingRoom = new Map();

    const getParticipantsList = (room) => Array.from(room.participants.values());
    const getConnectionsList = (room) => Array.from(room.participants.keys());
    const getWaitingList = (room) => Array.from(room.waitingQueue.values());

    const emitWaitingQueueToHosts = (room) => {
        const queue = getWaitingList(room);
        for (const p of room.participants.values()) {
            if (p.isHost) {
                io.to(p.socketId).emit("waiting-queue-updated", queue);
            }
        }
    };

    const cleanupRoomIfEmpty = (roomCode, room) => {
        if (room.participants.size === 0 && room.waitingQueue.size === 0) {
            rooms.delete(roomCode);
        }
    };

    const removeFromWaitingRoom = (socketId) => {
        const waitingRoomCode = socketToWaitingRoom.get(socketId);
        socketToWaitingRoom.delete(socketId);
        if (!waitingRoomCode) return;

        const room = rooms.get(waitingRoomCode);
        if (!room) return;

        if (room.waitingQueue.delete(socketId)) {
            emitWaitingQueueToHosts(room);
        }
        cleanupRoomIfEmpty(waitingRoomCode, room);
    };

    const removeSocketFromRoom = (socketId) => {
        removeFromWaitingRoom(socketId);

        const roomCode = socketToRoom.get(socketId);
        socketToRoom.delete(socketId);

        if (!roomCode) return;

        const room = rooms.get(roomCode);
        if (!room) return;

        const departing = room.participants.get(socketId);
        room.participants.delete(socketId);

        const targetSocket = io.sockets.sockets.get(socketId);
        if (targetSocket) {
            targetSocket.leave(roomCode);
        }

        if (room.participants.size === 0) {
            // Decline remaining waiting guests when the room closes completely
            for (const waiting of room.waitingQueue.values()) {
                socketToWaitingRoom.delete(waiting.socketId);
                io.to(waiting.socketId).emit("join-error", {
                    code: "ROOM_CLOSED",
                    message: "The host has ended or left the meeting."
                });
            }
            room.waitingQueue.clear();
            rooms.delete(roomCode);
        } else {
            io.to(roomCode).emit("user-left", socketId, getParticipantsList(room), {
                displayName: departing?.displayName || "Participant"
            });
        }
    };

    const persistTranscriptLine = (roomCode, title, entry) => {
        MeetingSummary.updateOne(
            { meetingCode: roomCode },
            {
                $setOnInsert: { meetingCode: roomCode, title: title || "CONFERA Meeting" },
                $push: { transcript: { $each: [entry], $slice: -500 } }
            },
            { upsert: true }
        ).catch(() => {});
    };

    const admitSocketToRoom = async (targetSocket, roomCode, participantInfo) => {
        const room = rooms.get(roomCode);
        if (!room) return;

        room.participants.set(targetSocket.id, participantInfo);
        socketToRoom.set(targetSocket.id, roomCode);
        await targetSocket.join(roomCode);

        const summaryUpdate = {
            $setOnInsert: { meetingCode: roomCode, title: room.title || "CONFERA Meeting" },
            $addToSet: { participantNames: participantInfo.displayName }
        };
        if (targetSocket.data.user?._id) {
            summaryUpdate.$addToSet.participantUserIds = targetSocket.data.user._id;
        }
        MeetingSummary.updateOne({ meetingCode: roomCode }, summaryUpdate, { upsert: true }).catch(() => {});

        const participants = getParticipantsList(room);
        const connections = getConnectionsList(room);

        targetSocket.emit("room-joined", {
            roomCode,
            isHost: participantInfo.isHost,
            isLocked: room.isLocked,
            waitingRoom: room.waitingRoom,
            participants,
            waitingParticipants: participantInfo.isHost ? getWaitingList(room) : [],
            messages: room.messages,
            transcript: room.transcript
        });

        io.to(roomCode).emit("user-joined", targetSocket.id, connections, participants);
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

    io.syncRoomWaiting = (roomCode, waitingRoom) => {
        const room = rooms.get(roomCode);
        if (!room) return;
        room.waitingRoom = Boolean(waitingRoom);
        io.to(roomCode).emit("room-waiting-updated", { waitingRoom: room.waitingRoom });
    };

    io.getRoomTranscript = (roomCode) => {
        const room = rooms.get(roomCode);
        return room ? [...room.transcript] : [];
    };

    io.isUserActiveInRoom = (roomCode, userIdStr) => {
        const room = rooms.get(roomCode);
        if (!room || !userIdStr) return false;
        for (const p of room.participants.values()) {
            if (p.userId && p.userId === userIdStr) {
                return true;
            }
        }
        return false;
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

                if (socketToRoom.has(socket.id) || socketToWaitingRoom.has(socket.id)) {
                    removeSocketFromRoom(socket.id);
                }

                const dbRoom = await MeetingRoom.findOne({ meetingCode: roomCode }).select("+passcodeHash");
                const existingRoomState = rooms.get(roomCode);

                let isHost = false;
                let isLocked = Boolean(existingRoomState?.isLocked);
                let waitingRoom = Boolean(existingRoomState?.waitingRoom);

                if (dbRoom) {
                    isHost = Boolean(socket.data.user && dbRoom.hostId.equals(socket.data.user._id));
                    isLocked = Boolean(dbRoom.isLocked);
                    waitingRoom = Boolean(dbRoom.waitingRoom);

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

                const audioEnabled = isObj && typeof payload.audioEnabled === "boolean"
                    ? payload.audioEnabled
                    : true;
                const videoEnabled = isObj && typeof payload.videoEnabled === "boolean"
                    ? payload.videoEnabled
                    : true;

                if (!rooms.has(roomCode)) {
                    rooms.set(roomCode, {
                        participants: new Map(),
                        waitingQueue: new Map(),
                        messages: [],
                        transcript: [],
                        title: dbRoom?.title || "CONFERA Meeting",
                        isLocked,
                        waitingRoom,
                        hostUserId: dbRoom
                            ? dbRoom.hostId.toString()
                            : (socket.data.user ? socket.data.user._id.toString() : null)
                    });
                } else if (dbRoom) {
                    existingRoomState.isLocked = dbRoom.isLocked;
                    existingRoomState.waitingRoom = Boolean(dbRoom.waitingRoom);
                    existingRoomState.title = dbRoom.title || existingRoomState.title;
                    existingRoomState.hostUserId = dbRoom.hostId.toString();
                }

                const room = rooms.get(roomCode);
                const participantInfo = {
                    socketId: socket.id,
                    userId: socket.data.user ? socket.data.user._id.toString() : null,
                    displayName,
                    username: socket.data.user ? socket.data.user.username : null,
                    isHost,
                    isGuest: !socket.data.user,
                    audioEnabled,
                    videoEnabled,
                    isScreenSharing: false
                };

                if (room.waitingRoom && !isHost) {
                    room.waitingQueue.set(socket.id, {
                        socketId: socket.id,
                        displayName,
                        username: participantInfo.username,
                        isGuest: participantInfo.isGuest,
                        requestedAt: new Date().toISOString(),
                        participantInfo
                    });
                    socketToWaitingRoom.set(socket.id, roomCode);
                    socket.emit("waiting-for-host", {
                        roomCode,
                        title: dbRoom?.title || "CONFERA Meeting"
                    });
                    emitWaitingQueueToHosts(room);
                    return;
                }

                await admitSocketToRoom(socket, roomCode, participantInfo);
            } catch (error) {
                socket.emit("join-error", {
                    code: "JOIN_FAILED",
                    message: "Unable to join the meeting right now."
                });
            }
        });

        socket.on("media-state", (payload) => {
            if (!isPlainObject(payload)) return;
            const roomCode = socketToRoom.get(socket.id);
            if (!roomCode) return;

            const room = rooms.get(roomCode);
            const participant = room?.participants.get(socket.id);
            if (!room || !participant) return;

            if (typeof payload.audioEnabled === "boolean") {
                participant.audioEnabled = payload.audioEnabled;
            }
            if (typeof payload.videoEnabled === "boolean") {
                participant.videoEnabled = payload.videoEnabled;
            }
            if (typeof payload.isScreenSharing === "boolean") {
                participant.isScreenSharing = payload.isScreenSharing;
            }

            io.to(roomCode).emit("participant-media-updated", {
                socketId: socket.id,
                audioEnabled: participant.audioEnabled,
                videoEnabled: participant.videoEnabled,
                isScreenSharing: participant.isScreenSharing
            });
        });

        socket.on("admit-participant", async (targetSocketId) => {
            try {
                if (typeof targetSocketId !== "string") return;
                const ctx = await verifyActiveHostSocket(socket);
                if (!ctx) {
                    socket.emit("room-error", { message: "Only the host can admit waiting participants." });
                    return;
                }
                if (ctx.revoked) {
                    socket.emit("room-error", { message: "Session revoked. Please sign in again." });
                    return;
                }

                const entry = ctx.room.waitingQueue.get(targetSocketId);
                if (!entry) return;

                const targetSocket = io.sockets.sockets.get(targetSocketId);
                ctx.room.waitingQueue.delete(targetSocketId);
                socketToWaitingRoom.delete(targetSocketId);
                emitWaitingQueueToHosts(ctx.room);

                if (targetSocket) {
                    await admitSocketToRoom(targetSocket, ctx.roomCode, entry.participantInfo);
                }
            } catch (error) {
                socket.emit("room-error", { message: "Unable to admit participant." });
            }
        });

        socket.on("decline-participant", async (targetSocketId) => {
            try {
                if (typeof targetSocketId !== "string") return;
                const ctx = await verifyActiveHostSocket(socket);
                if (!ctx) {
                    socket.emit("room-error", { message: "Only the host can decline waiting participants." });
                    return;
                }
                if (ctx.revoked) {
                    socket.emit("room-error", { message: "Session revoked. Please sign in again." });
                    return;
                }

                if (!ctx.room.waitingQueue.has(targetSocketId)) return;
                ctx.room.waitingQueue.delete(targetSocketId);
                socketToWaitingRoom.delete(targetSocketId);
                emitWaitingQueueToHosts(ctx.room);

                io.to(targetSocketId).emit("join-error", {
                    code: "HOST_DECLINED",
                    message: "Your request to join was declined by the host."
                });
            } catch (error) {
                socket.emit("room-error", { message: "Unable to decline participant." });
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

            const transcriptEntry = {
                speaker: participant.displayName,
                text,
                source: "chat",
                timestamp: new Date()
            };
            room.transcript.push(transcriptEntry);
            if (room.transcript.length > 500) {
                room.transcript = room.transcript.slice(-500);
            }
            persistTranscriptLine(roomCode, room.title, transcriptEntry);
        });

        socket.on("transcript-entry", (rawPayload) => {
            const roomCode = socketToRoom.get(socket.id);
            if (!roomCode) return;

            const room = rooms.get(roomCode);
            const participant = room?.participants.get(socket.id);
            if (!room || !participant) return;

            const rawText = typeof rawPayload === "string"
                ? rawPayload
                : (isPlainObject(rawPayload) ? rawPayload.text : "");

            if (typeof rawText !== "string") return;
            const text = rawText.trim();
            if (!text || text.length > 500) return;

            const entry = {
                speaker: participant.displayName,
                text,
                source: "speech",
                timestamp: new Date()
            };

            room.transcript.push(entry);
            if (room.transcript.length > 500) {
                room.transcript = room.transcript.slice(-500);
            }
            persistTranscriptLine(roomCode, room.title, entry);

            io.to(roomCode).emit("transcript-updated", entry);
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

        socket.on("toggle-waiting-room", async () => {
            try {
                const ctx = await verifyActiveHostSocket(socket);
                if (!ctx) {
                    socket.emit("room-error", { message: "Only the host can change waiting room settings." });
                    return;
                }
                if (ctx.revoked) {
                    socket.emit("room-error", { message: "Session revoked. Please sign in again." });
                    return;
                }

                ctx.room.waitingRoom = !ctx.room.waitingRoom;
                await MeetingRoom.updateOne(
                    { meetingCode: ctx.roomCode },
                    { $set: { waitingRoom: ctx.room.waitingRoom } }
                ).catch(() => {});

                io.to(ctx.roomCode).emit("room-waiting-updated", { waitingRoom: ctx.room.waitingRoom });
            } catch (error) {
                socket.emit("room-error", { message: "Unable to update waiting room setting." });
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

                const targetParticipant = ctx.room.participants.get(targetSocketId);
                if (targetSocketId === socket.id || !targetParticipant) return;

                targetParticipant.audioEnabled = false;
                io.to(targetSocketId).emit("force-mute", { by: ctx.caller.displayName });
                io.to(ctx.roomCode).emit("participant-media-updated", {
                    socketId: targetSocketId,
                    audioEnabled: false,
                    videoEnabled: targetParticipant.videoEnabled,
                    isScreenSharing: targetParticipant.isScreenSharing
                });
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

                for (const waiting of ctx.room.waitingQueue.values()) {
                    socketToWaitingRoom.delete(waiting.socketId);
                    io.to(waiting.socketId).emit("join-error", {
                        code: "MEETING_ENDED",
                        message: "The host ended the meeting."
                    });
                }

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
