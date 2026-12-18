import mongoose, { Schema } from "mongoose";

const meetingSchema = new Schema(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        meetingCode: {
            type: String,
            required: true,
            trim: true,
            lowercase: true
        },
        date: {
            type: Date,
            default: Date.now,
            required: true
        }
    },
    { timestamps: true }
);

meetingSchema.index({ userId: 1, date: -1 });

const Meeting = mongoose.model("Meeting", meetingSchema);

export { Meeting };
