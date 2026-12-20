import crypto from "node:crypto";
import bcrypt from "bcrypt";
import httpStatus from "http-status";
import { Meeting } from "../models/meeting.model.js";
import { MeetingRoom } from "../models/meetingRoom.model.js";
import { isValidMeetingCode, normalizeMeetingCode } from "../utils/authToken.js";

const CODE_CHARS = "abcdefghijkmnpqrstuvwxyz23456789";

const DEFAULT_ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

const getConfiguredIceServers = () => {
    const raw = process.env.ICE_SERVERS_JSON;
    if (!raw) return DEFAULT_ICE_SERVERS;
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
        }
    } catch (e) {
        // Fallback to default STUN if env JSON is malformed
    }
    return DEFAULT_ICE_SERVERS;
};

const generateMeetingCode = () => {
    const bytes = crypto.randomBytes(9);
    let raw = "";
    for (let i = 0; i < 9; i++) {
        raw += CODE_CHARS[bytes[i] % CODE_CHARS.length];
    }
    return `${raw.slice(0, 3)}-${raw.slice(3, 6)}-${raw.slice(6, 9)}`;
};

const formatRoomInfo = (room, currentUser) => ({
    exists: true,
    meetingCode: room.meetingCode,
    title: room.title,
    hostUsername: room.hostUsername,
    isHost: Boolean(currentUser && room.hostId.equals(currentUser._id)),
    isLocked: room.isLocked,
    allowGuests: room.allowGuests,
    waitingRoom: Boolean(room.waitingRoom),
    requiresPasscode: Boolean(room.passcodeHash),
    iceServers: getConfiguredIceServers()
});

export const createMeeting = async (req, res, next) => {
    try {
        const rawTitle = typeof req.body?.title === "string" ? req.body.title.trim() : "";
        const title = rawTitle ? rawTitle.slice(0, 100) : "Video Meeting";
        const allowGuests = req.body?.allowGuests !== undefined ? Boolean(req.body.allowGuests) : true;
        const waitingRoom = Boolean(req.body?.waitingRoom);
        const rawPasscode = typeof req.body?.passcode === "string" ? req.body.passcode.trim() : "";

        if (rawPasscode) {
            if (rawPasscode.length < 4 || Buffer.byteLength(rawPasscode, "utf8") > 72) {
                return res.status(httpStatus.BAD_REQUEST).json({
                    message: "Meeting passcode must be between 4 characters and 72 bytes"
                });
            }
        }

        let meetingCode = "";
        if (req.body?.meetingCode !== undefined) {
            meetingCode = normalizeMeetingCode(req.body.meetingCode);
            if (!isValidMeetingCode(meetingCode)) {
                return res.status(httpStatus.BAD_REQUEST).json({
                    message: "Meeting code must be 3-64 characters using letters, numbers, '-' or '_'"
                });
            }
            const existing = await MeetingRoom.findOne({ meetingCode }).select("_id").lean();
            if (existing) {
                return res.status(httpStatus.CONFLICT).json({
                    message: "A meeting room with this code already exists"
                });
            }
        } else {
            for (let attempt = 0; attempt < 5; attempt++) {
                const candidate = generateMeetingCode();
                const existing = await MeetingRoom.findOne({ meetingCode: candidate }).select("_id").lean();
                if (!existing) {
                    meetingCode = candidate;
                    break;
                }
            }
            if (!meetingCode) {
                return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
                    message: "Could not allocate a unique meeting code"
                });
            }
        }

        const passcodeHash = rawPasscode ? await bcrypt.hash(rawPasscode, 10) : null;

        const room = await MeetingRoom.create({
            meetingCode,
            hostId: req.user._id,
            hostUsername: req.user.username,
            title,
            allowGuests,
            waitingRoom,
            passcodeHash
        });

        await Meeting.create({
            userId: req.user._id,
            meetingCode
        });

        return res.status(httpStatus.CREATED).json(formatRoomInfo(room, req.user));
    } catch (error) {
        if (error?.code === 11000) {
            return res.status(httpStatus.CONFLICT).json({ message: "Meeting code already exists" });
        }
        return next(error);
    }
};

export const getMeetingInfo = async (req, res, next) => {
    try {
        const meetingCode = normalizeMeetingCode(req.params.code);
        if (!isValidMeetingCode(meetingCode)) {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "Invalid meeting code format" });
        }

        const room = await MeetingRoom.findOne({ meetingCode }).select("+passcodeHash");
        if (!room) {
            return res.status(httpStatus.OK).json({
                exists: false,
                meetingCode,
                title: "Instant Room",
                hostUsername: null,
                isHost: false,
                isLocked: false,
                allowGuests: true,
                waitingRoom: false,
                requiresPasscode: false,
                iceServers: getConfiguredIceServers()
            });
        }

        return res.status(httpStatus.OK).json(formatRoomInfo(room, req.user));
    } catch (error) {
        return next(error);
    }
};

export const updateMeetingSettings = async (req, res, next) => {
    try {
        const meetingCode = normalizeMeetingCode(req.params.code);
        if (!isValidMeetingCode(meetingCode)) {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "Invalid meeting code format" });
        }

        const room = await MeetingRoom.findOne({ meetingCode }).select("+passcodeHash");
        if (!room) {
            return res.status(httpStatus.NOT_FOUND).json({ message: "Meeting room not found" });
        }

        if (!room.hostId.equals(req.user._id)) {
            return res.status(httpStatus.FORBIDDEN).json({ message: "Only the meeting host can change settings" });
        }

        const lockChanged = typeof req.body?.isLocked === "boolean" && req.body.isLocked !== room.isLocked;
        const waitingChanged = typeof req.body?.waitingRoom === "boolean" && req.body.waitingRoom !== room.waitingRoom;
        if (typeof req.body?.isLocked === "boolean") {
            room.isLocked = req.body.isLocked;
        }
        if (typeof req.body?.allowGuests === "boolean") {
            room.allowGuests = req.body.allowGuests;
        }
        if (typeof req.body?.waitingRoom === "boolean") {
            room.waitingRoom = req.body.waitingRoom;
        }
        if (typeof req.body?.title === "string" && req.body.title.trim()) {
            room.title = req.body.title.trim().slice(0, 100);
        }

        await room.save();

        if (lockChanged && typeof req.app.locals.syncRoomLock === "function") {
            req.app.locals.syncRoomLock(meetingCode, room.isLocked);
        }
        if (waitingChanged && typeof req.app.locals.syncRoomWaiting === "function") {
            req.app.locals.syncRoomWaiting(meetingCode, room.waitingRoom);
        }

        return res.status(httpStatus.OK).json(formatRoomInfo(room, req.user));
    } catch (error) {
        return next(error);
    }
};
