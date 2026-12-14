// import mongoose
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        username: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        password: {
            type: String,
            required: true
        },
        role: {
            type: String,
            enum: ["user", "admin"],
            default: "user"
        },
        bio: {
            type: String,
            default: ""
        },
        profile: {
            type: String,
            default: ""
        }
    },
    { timestamps: true }
);

const users = mongoose.model("users", userSchema);
module.exports = users;