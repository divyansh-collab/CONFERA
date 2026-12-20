import mongoose, { Schema } from "mongoose";

const transcriptLineSchema = new Schema(
    {
        speaker: { type: String, required: true, trim: true, maxlength: 80 },
        text: { type: String, required: true, trim: true, maxlength: 2000 },
        source: { type: String, enum: ["speech", "chat"], default: "speech" },
        timestamp: { type: Date, default: Date.now }
    },
    { _id: false }
);

const actionItemSchema = new Schema(
    {
        owner: { type: String, trim: true, default: "Team" },
        task: { type: String, required: true, trim: true },
        priority: { type: String, enum: ["High", "Medium", "Low"], default: "Medium" }
    },
    { _id: false }
);

const meetingSummarySchema = new Schema(
    {
        meetingCode: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true,
            index: true
        },
        title: {
            type: String,
            trim: true,
            default: "CONFERA Meeting"
        },
        participantUserIds: {
            type: [{ type: Schema.Types.ObjectId, ref: "User" }],
            default: []
        },
        participantNames: {
            type: [String],
            default: []
        },
        transcript: {
            type: [transcriptLineSchema],
            default: []
        },
        aiSummary: {
            overview: { type: String, default: "" },
            keyDecisions: { type: [String], default: [] },
            actionItems: { type: [actionItemSchema], default: [] },
            topics: { type: [String], default: [] },
            generatedAt: { type: Date, default: null },
            generatedBy: { type: String, default: null },
            model: { type: String, default: null }
        }
    },
    { timestamps: true }
);

const MeetingSummary = mongoose.model("MeetingSummary", meetingSummarySchema);

export { MeetingSummary };
