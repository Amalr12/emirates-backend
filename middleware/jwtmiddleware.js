const jwt = require("jsonwebtoken");
const users = require("../model/usermodel");

const extractToken = (req) => {
    const authHeader =
        req.headers["authorization"] ||
        req.headers["Authorization"] ||
        req.headers["x-access-token"];

    if (!authHeader || typeof authHeader !== "string") {
        return null;
    }

    const rawToken = authHeader.startsWith("Bearer ")
        ? authHeader.slice(7)
        : authHeader;

    const cleaned = rawToken.replace(/^["']|["']$/g, "").trim();
    if (!cleaned || cleaned === "null" || cleaned === "undefined") {
        return null;
    }
    return cleaned;
};

const verifyJwtToken = (token) => {
    const secret = (process.env.secretKey || "").trim().replace(/\\n$/, "");
    if (!secret) {
        throw new Error("Server JWT secret key is not configured.");
    }
    return jwt.verify(token, secret);
};

const jwtMiddleware = async (req, res, next) => {
    try {
        const token = extractToken(req);
        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authorization token missing. Please log in."
            });
        }

        const decoded = verifyJwtToken(token);
        const query = decoded.userId
            ? { _id: decoded.userId }
            : { email: (decoded.userMail || "").toLowerCase() };

        const existingUser = await users.findOne(query).select("-password");
        if (!existingUser) {
            return res.status(401).json({
                success: false,
                message: "User account not found. Please log in again."
            });
        }

        req.payload = existingUser.email;
        req.userId = existingUser._id;
        req.user = existingUser;
        next();
    } catch (error) {
        console.error("JWT verification error:", error.message || error);
        return res.status(401).json({
            success: false,
            message: "Invalid or expired session. Please log in again."
        });
    }
};

const adminMiddleware = (req, res, next) => {
    if (!req.user || req.user.role !== "admin") {
        return res.status(403).json({
            success: false,
            message: "Access denied. Administrator privileges required."
        });
    }
    next();
};

const optionalJwtMiddleware = async (req, res, next) => {
    try {
        const token = extractToken(req);
        if (!token) {
            return next();
        }
        const decoded = verifyJwtToken(token);
        const query = decoded.userId
            ? { _id: decoded.userId }
            : { email: (decoded.userMail || "").toLowerCase() };
        const existingUser = await users.findOne(query).select("-password");
        if (existingUser) {
            req.userId = existingUser._id;
            req.user = existingUser;
        }
    } catch (_) {
        // Guests or expired tokens can still submit public enquiries
    }
    next();
};

module.exports = {
    jwtMiddleware,
    adminMiddleware,
    optionalJwtMiddleware
};
