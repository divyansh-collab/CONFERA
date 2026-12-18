import httpStatus from "http-status";
import bcrypt from "bcrypt";
import { User } from "../models/user.model.js";
import { Meeting } from "../models/meeting.model.js";
import { Session } from "../models/session.model.js";
import { createAuthSession, isValidMeetingCode, normalizeMeetingCode } from "../utils/authToken.js";

const BCRYPT_ROUNDS = 10;

const sanitizeUser = (user) => ({
    id: user._id.toString(),
    name: user.name,
    username: user.username
});

const login = async (req, res, next) => {
    try {
        const rawUsername = req.body?.username;
        const password = req.body?.password;

        if (typeof rawUsername !== "string" || typeof password !== "string" || !rawUsername.trim() || !password) {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "Username and password are required" });
        }

        const username = rawUsername.trim().toLowerCase();
        const user = await User.findOne({ username }).select("+password");

        if (!user) {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "Invalid username or password" });
        }

        const isPasswordCorrect = await bcrypt.compare(password, user.password);
        if (!isPasswordCorrect) {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "Invalid username or password" });
        }

        const { token } = await createAuthSession(user);

        return res.status(httpStatus.OK).json({
            token,
            user: sanitizeUser(user)
        });
    } catch (error) {
        return next(error);
    }
};

const register = async (req, res, next) => {
    try {
        const rawName = req.body?.name;
        const rawUsername = req.body?.username;
        const password = req.body?.password;

        if (typeof rawName !== "string" || typeof rawUsername !== "string" || typeof password !== "string") {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "Name, username, and password are required" });
        }

        const name = rawName.trim();
        const username = rawUsername.trim().toLowerCase();

        if (name.length < 2 || name.length > 80) {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "Full name must be between 2 and 80 characters" });
        }

        if (!/^[a-z0-9_.-]{3,40}$/.test(username)) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Username must be 3-40 characters (letters, numbers, ., _, -)"
            });
        }

        if (password.trim().length < 6 || password.length < 6) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Password must be at least 6 non-whitespace characters"
            });
        }

        if (Buffer.byteLength(password, "utf8") > 72) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Password must not exceed 72 bytes"
            });
        }

        const existingUser = await User.findOne({ username }).select("_id").lean();
        if (existingUser) {
            return res.status(httpStatus.CONFLICT).json({ message: "Username already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

        const newUser = new User({
            name,
            username,
            password: hashedPassword
        });

        await newUser.save();

        return res.status(httpStatus.CREATED).json({
            message: "User registered successfully",
            user: sanitizeUser(newUser)
        });
    } catch (error) {
        if (error?.code === 11000) {
            return res.status(httpStatus.CONFLICT).json({ message: "Username already exists" });
        }
        return next(error);
    }
};

const getCurrentUser = async (req, res) => {
    return res.status(httpStatus.OK).json({ user: sanitizeUser(req.user) });
};

const logout = async (req, res, next) => {
    try {
        await Session.deleteOne({ jti: req.authJti, userId: req.user._id });
        return res.status(httpStatus.OK).json({ message: "Logged out successfully" });
    } catch (error) {
        return next(error);
    }
};

const logoutAll = async (req, res, next) => {
    try {
        await Session.deleteMany({ userId: req.user._id });
        return res.status(httpStatus.OK).json({ message: "Logged out from all devices" });
    } catch (error) {
        return next(error);
    }
};

const getUserHistory = async (req, res, next) => {
    try {
        const meetings = await Meeting.find({ userId: req.user._id })
            .sort({ date: -1 })
            .limit(100)
            .lean();
        return res.status(httpStatus.OK).json(meetings);
    } catch (error) {
        return next(error);
    }
};

const addToHistory = async (req, res, next) => {
    try {
        const meetingCode = normalizeMeetingCode(req.body?.meeting_code);

        if (!isValidMeetingCode(meetingCode)) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Meeting code must be 3-64 characters using letters, numbers, '-' or '_'"
            });
        }

        const newMeeting = new Meeting({
            userId: req.user._id,
            meetingCode
        });

        await newMeeting.save();

        return res.status(httpStatus.CREATED).json({
            message: "Added meeting to history",
            meeting: newMeeting
        });
    } catch (error) {
        return next(error);
    }
};

export { login, register, getCurrentUser, logout, logoutAll, getUserHistory, addToHistory };
