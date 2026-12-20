import httpStatus from "http-status";
import { Meeting } from "../models/meeting.model.js";
import { MeetingRoom } from "../models/meetingRoom.model.js";
import { MeetingSummary } from "../models/meetingSummary.model.js";
import {
    askMeetingCopilot,
    generateMeetingBrief,
    getGeminiModel,
    isAiConfigured
} from "../services/ai.service.js";
import { isValidMeetingCode, normalizeMeetingCode } from "../utils/authToken.js";

const authorizeMeetingAccess = async (meetingCode, user, req) => {
    const [room, summary, history] = await Promise.all([
        MeetingRoom.findOne({ meetingCode }).lean(),
        MeetingSummary.findOne({ meetingCode }),
        Meeting.findOne({ meetingCode, userId: user._id }).lean()
    ]);

    const isHost = Boolean(room && room.hostId.equals(user._id));
    const isTrackedParticipant = Boolean(
        summary && summary.participantUserIds.some((id) => id.equals(user._id))
    );
    const isActiveInSocket = Boolean(
        typeof req.app.locals.isUserActiveInRoom === "function" &&
        req.app.locals.isUserActiveInRoom(meetingCode, user._id.toString())
    );

    const allowed = isHost || isTrackedParticipant || Boolean(history) || isActiveInSocket;
    return { allowed, room, summary };
};

export const getAiStatus = (req, res) => {
    return res.status(httpStatus.OK).json({
        configured: isAiConfigured(),
        model: getGeminiModel()
    });
};

export const getMeetingNotes = async (req, res, next) => {
    try {
        const meetingCode = normalizeMeetingCode(req.params.code);
        if (!isValidMeetingCode(meetingCode)) {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "Invalid meeting code format" });
        }

        const { allowed, room, summary } = await authorizeMeetingAccess(meetingCode, req.user, req);
        if (!allowed) {
            return res.status(httpStatus.FORBIDDEN).json({
                message: "You are not authorized to access notes for this meeting"
            });
        }

        const liveTranscript =
            typeof req.app.locals.getRoomTranscript === "function"
                ? req.app.locals.getRoomTranscript(meetingCode)
                : [];

        const transcript = (summary?.transcript?.length ? summary.transcript : liveTranscript) || [];

        return res.status(httpStatus.OK).json({
            meetingCode,
            title: summary?.title || room?.title || "CONFERA Meeting",
            participants: summary?.participantNames || [],
            transcript,
            aiSummary: summary?.aiSummary?.generatedAt ? summary.aiSummary : null
        });
    } catch (error) {
        return next(error);
    }
};

export const summarizeMeeting = async (req, res, next) => {
    try {
        const meetingCode = normalizeMeetingCode(req.params.code);
        if (!isValidMeetingCode(meetingCode)) {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "Invalid meeting code format" });
        }

        const { allowed, room, summary } = await authorizeMeetingAccess(meetingCode, req.user, req);
        if (!allowed) {
            return res.status(httpStatus.FORBIDDEN).json({
                message: "You are not authorized to summarize this meeting"
            });
        }

        const liveTranscript =
            typeof req.app.locals.getRoomTranscript === "function"
                ? req.app.locals.getRoomTranscript(meetingCode)
                : [];

        const dbTranscript = summary?.transcript || [];
        const mergedTranscript = dbTranscript.length >= liveTranscript.length ? dbTranscript : liveTranscript;

        if (mergedTranscript.length === 0) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "No speech captions or chat messages have been captured in this meeting yet."
            });
        }

        const title = summary?.title || room?.title || "CONFERA Meeting";
        const participants = summary?.participantNames?.length
            ? summary.participantNames
            : [req.user.name];

        const brief = await generateMeetingBrief({
            title,
            participants,
            transcript: mergedTranscript
        });

        const aiSummary = {
            overview: brief.overview,
            keyDecisions: brief.keyDecisions,
            actionItems: brief.actionItems,
            topics: brief.topics,
            generatedAt: new Date(),
            generatedBy: req.user.username,
            model: brief.model
        };

        const updated = await MeetingSummary.findOneAndUpdate(
            { meetingCode },
            {
                $setOnInsert: { meetingCode, title },
                $addToSet: {
                    participantUserIds: req.user._id,
                    participantNames: req.user.name
                },
                $set: { aiSummary }
            },
            { upsert: true, new: true }
        ).lean();

        return res.status(httpStatus.OK).json({
            meetingCode,
            title: updated.title,
            aiSummary: updated.aiSummary,
            transcriptCount: mergedTranscript.length
        });
    } catch (error) {
        if (error?.expose && error?.status) {
            return res.status(error.status).json({ message: error.message });
        }
        if (error?.status === 503) {
            return res.status(503).json({ message: error.message });
        }
        return next(error);
    }
};

export const askMeetingAi = async (req, res, next) => {
    try {
        const meetingCode = normalizeMeetingCode(req.params.code);
        if (!isValidMeetingCode(meetingCode)) {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "Invalid meeting code format" });
        }

        const rawQuestion = req.body?.question;
        if (typeof rawQuestion !== "string" || rawQuestion.trim().length < 2 || rawQuestion.trim().length > 500) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Question must be between 2 and 500 characters"
            });
        }

        const { allowed, room, summary } = await authorizeMeetingAccess(meetingCode, req.user, req);
        if (!allowed) {
            return res.status(httpStatus.FORBIDDEN).json({
                message: "You are not authorized to query AI Copilot for this meeting"
            });
        }

        const liveTranscript =
            typeof req.app.locals.getRoomTranscript === "function"
                ? req.app.locals.getRoomTranscript(meetingCode)
                : [];

        const dbTranscript = summary?.transcript || [];
        const mergedTranscript = dbTranscript.length >= liveTranscript.length ? dbTranscript : liveTranscript;

        const title = summary?.title || room?.title || "CONFERA Meeting";
        const participants = summary?.participantNames?.length
            ? summary.participantNames
            : [req.user.name];

        const result = await askMeetingCopilot({
            title,
            participants,
            transcript: mergedTranscript,
            question: rawQuestion.trim()
        });

        return res.status(httpStatus.OK).json({
            meetingCode,
            answer: result.answer,
            model: result.model
        });
    } catch (error) {
        if (error?.expose && error?.status) {
            return res.status(error.status).json({ message: error.message });
        }
        if (error?.status === 503) {
            return res.status(503).json({ message: error.message });
        }
        return next(error);
    }
};
