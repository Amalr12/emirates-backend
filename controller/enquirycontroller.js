const mongoose = require("mongoose");
const enquiries = require("../model/enquirymodel");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_STATUSES = ["new", "read", "archived"];

const validateEnquiryPayload = (body) => {
    const firstName = (body?.firstName || "").trim();
    const lastName = (body?.lastName || "").trim();
    const email = (body?.email || "").trim().toLowerCase();
    const phone = (body?.phone || "").trim();
    const message = (body?.message || "").trim();

    const errors = {};

    if (!firstName || firstName.length < 2) {
        errors.firstName = "First name must be at least 2 characters.";
    } else if (firstName.length > 50) {
        errors.firstName = "First name must be under 50 characters.";
    }

    if (!lastName || lastName.length < 1) {
        errors.lastName = "Last name is required.";
    } else if (lastName.length > 50) {
        errors.lastName = "Last name must be under 50 characters.";
    }

    if (!email || !EMAIL_REGEX.test(email)) {
        errors.email = "Please enter a valid email address.";
    }

    const digitsCount = phone.replace(/\D/g, "").length;
    if (!phone || !/^[+\d\s()-]{7,20}$/.test(phone) || digitsCount < 7 || digitsCount > 15) {
        errors.phone = "Please enter a valid phone number (7 to 15 digits).";
    }

    if (!message || message.length < 10) {
        errors.message = "Message must be at least 10 characters.";
    } else if (message.length > 2000) {
        errors.message = "Message must be under 2000 characters.";
    }

    return {
        isValid: Object.keys(errors).length === 0,
        errors,
        data: { firstName, lastName, email, phone, message }
    };
};

// Public: Submit an enquiry
exports.createEnquiryController = async (req, res) => {
    try {
        const { isValid, errors, data } = validateEnquiryPayload(req.body);

        if (!isValid) {
            return res.status(400).json({
                success: false,
                message: "Please correct the highlighted errors in the enquiry form.",
                errors
            });
        }

        const newEnquiry = await enquiries.create({
            ...data,
            status: "new",
            userId: req.userId || null
        });

        return res.status(201).json({
            success: true,
            message: "Your enquiry has been submitted successfully! Our team will get back to you soon.",
            enquiry: newEnquiry
        });
    } catch (error) {
        console.error("Create enquiry error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit enquiry. Please try again later."
        });
    }
};

// Authenticated User: View own submitted enquiries
exports.getMyEnquiriesController = async (req, res) => {
    try {
        const list = await enquiries
            .find({
                $or: [
                    { userId: req.user._id },
                    { email: req.user.email.toLowerCase() }
                ]
            })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            enquiries: list
        });
    } catch (error) {
        console.error("Get my enquiries error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load your enquiries."
        });
    }
};

// Admin: Get all enquiries with status filtering, search, and counts
exports.getAllEnquiriesController = async (req, res) => {
    try {
        const statusFilter = (req.query?.status || "all").toLowerCase().trim();
        const search = (req.query?.search || "").trim();

        const query = {};
        if (statusFilter !== "all" && VALID_STATUSES.includes(statusFilter)) {
            query.status = statusFilter;
        }

        if (search) {
            const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(escaped, "i");
            query.$or = [
                { firstName: regex },
                { lastName: regex },
                { email: regex },
                { phone: regex },
                { message: regex }
            ];
        }

        const [list, statusCounts] = await Promise.all([
            enquiries.find(query).sort({ createdAt: -1 }),
            enquiries.aggregate([
                { $group: { _id: "$status", count: { $sum: 1 } } }
            ])
        ]);

        const counts = { all: 0, new: 0, read: 0, archived: 0 };
        for (const item of statusCounts) {
            if (item._id in counts) {
                counts[item._id] = item.count;
                counts.all += item.count;
            }
        }

        return res.status(200).json({
            success: true,
            enquiries: list,
            counts
        });
    } catch (error) {
        console.error("Admin get enquiries error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch enquiries."
        });
    }
};

// Admin: Get single enquiry details
exports.getEnquiryByIdController = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid enquiry ID."
        });
    }

    try {
        const enquiry = await enquiries.findById(id);
        if (!enquiry) {
            return res.status(404).json({
                success: false,
                message: "Enquiry not found."
            });
        }

        return res.status(200).json({
            success: true,
            enquiry
        });
    } catch (error) {
        console.error("Get enquiry by id error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch enquiry details."
        });
    }
};

// Admin: Update enquiry status (new, read, archived)
exports.updateEnquiryStatusController = async (req, res) => {
    const { id } = req.params;
    const status = (req.body?.status || "").toLowerCase().trim();

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid enquiry ID."
        });
    }

    if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
            success: false,
            message: "Invalid status. Allowed values: new, read, archived."
        });
    }

    try {
        const enquiry = await enquiries.findById(id);
        if (!enquiry) {
            return res.status(404).json({
                success: false,
                message: "Enquiry not found."
            });
        }

        enquiry.status = status;
        if (status === "read") {
            enquiry.readAt = enquiry.readAt || new Date();
            enquiry.archivedAt = null;
        } else if (status === "archived") {
            enquiry.archivedAt = new Date();
            if (!enquiry.readAt) {
                enquiry.readAt = new Date();
            }
        } else if (status === "new") {
            enquiry.readAt = null;
            enquiry.archivedAt = null;
        }

        await enquiry.save();

        const labels = {
            new: "marked as new",
            read: "marked as read",
            archived: "archived"
        };

        return res.status(200).json({
            success: true,
            message: `Enquiry ${labels[status]} successfully.`,
            enquiry
        });
    } catch (error) {
        console.error("Update enquiry status error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update enquiry status."
        });
    }
};

// Admin: Permanently delete an enquiry
exports.deleteEnquiryController = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid enquiry ID."
        });
    }

    try {
        const deleted = await enquiries.findByIdAndDelete(id);
        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Enquiry not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Enquiry permanently deleted.",
            deletedId: id
        });
    } catch (error) {
        console.error("Delete enquiry error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete enquiry."
        });
    }
};
