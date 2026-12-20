import mongoose, { Schema } from "mongoose";

const meetingRoomSchema = new Schema(
    {
        meetingCode: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true,
            index: true
        },
        hostId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        hostUsername: {
            type: String,
            required: true
        },
        title: {
            type: String,
            trim: true,
            maxlength: 100,
            default: "Video Meeting"
        },
        isLocked: {
            type: Boolean,
            default: false
        },
        allowGuests: {
            type: Boolean,
            default: true
        },
        waitingRoom: {
            type: Boolean,
            default: false
        },
        passcodeHash: {
            type: String,
            select: false,
            default: null
        }
    },
    { timestamps: true }
);

const MeetingRoom = mongoose.model("MeetingRoom", meetingRoomSchema);

export { MeetingRoom };
