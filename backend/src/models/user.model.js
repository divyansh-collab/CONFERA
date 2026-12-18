import mongoose, { Schema } from "mongoose";

const userSchema = new Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 80
        },
        username: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true,
            minlength: 3,
            maxlength: 40
        },
        password: {
            type: String,
            required: true,
            select: false
        }
    },
    { timestamps: true }
);

const User = mongoose.model("User", userSchema);

export { User };
