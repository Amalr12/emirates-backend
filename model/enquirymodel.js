const mongoose = require("mongoose");

const enquirySchema = new mongoose.Schema(
    {
        firstName: {
            type: String,
            required: true,
            trim: true
        },
        lastName: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true
        },
        phone: {
            type: String,
            required: true,
            trim: true
        },
        message: {
            type: String,
            required: true,
            trim: true
        },
        status: {
            type: String,
            enum: ["new", "read", "archived"],
            default: "new"
        },
        readAt: {
            type: Date,
            default: null
        },
        archivedAt: {
            type: Date,
            default: null
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "users",
            default: null
        }
    },
    { timestamps: true }
);

const enquiries = mongoose.model("enquiries", enquirySchema);
module.exports = enquiries;
