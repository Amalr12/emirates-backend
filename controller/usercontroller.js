const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const users = require("../model/usermodel");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const hashPassword = (password) => {
    const salt = crypto.randomBytes(16).toString("hex");
    const derivedKey = crypto.scryptSync(password, salt, 64).toString("hex");
    return `scrypt:${salt}:${derivedKey}`;
};

const verifyPassword = (password, storedPassword) => {
    if (!storedPassword || typeof storedPassword !== "string") {
        return false;
    }

    if (storedPassword.startsWith("scrypt:")) {
        const parts = storedPassword.split(":");
        if (parts.length !== 3) return false;
        const [, salt, originalHash] = parts;
        const derivedKey = crypto.scryptSync(password, salt, 64);
        const originalBuffer = Buffer.from(originalHash, "hex");
        if (derivedKey.length !== originalBuffer.length) return false;
        return crypto.timingSafeEqual(derivedKey, originalBuffer);
    }

    return storedPassword === password;
};

const sanitizeUser = (userDoc) => {
    if (!userDoc) return null;
    const obj = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
    delete obj.password;
    return obj;
};

exports.ensureAdminUser = async () => {
    try {
        const adminEmail = (process.env.ADMIN_EMAIL || "admin@gmail.com").trim().toLowerCase();
        const adminPassword = process.env.ADMIN_PASSWORD || "Admin@123";
        const adminUsername = (process.env.ADMIN_USERNAME || "Emirates Admin").trim();

        const existingAdmin = await users.findOne({ email: adminEmail });
        if (!existingAdmin) {
            await users.create({
                username: adminUsername,
                email: adminEmail,
                password: hashPassword(adminPassword),
                role: "admin"
            });
            console.log(`Default admin account initialized (${adminEmail})`);
        } else if (existingAdmin.role !== "admin") {
            existingAdmin.role = "admin";
            await existingAdmin.save();
            console.log(`Updated role to admin for ${adminEmail}`);
        }
    } catch (error) {
        console.error("Failed to initialize admin user:", error.message || error);
    }
};

// Register
exports.registerController = async (req, res) => {
    const username = req.body?.username?.trim();
    const email = req.body?.email?.trim().toLowerCase();
    const password = req.body?.password;

    if (!username || !email || !password) {
        return res.status(400).json("Please fill in all required fields.");
    }

    if (username.length < 2) {
        return res.status(400).json("Username must be at least 2 characters.");
    }

    if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json("Please enter a valid email address.");
    }

    if (password.length < 6) {
        return res.status(400).json("Password must be at least 6 characters.");
    }

    try {
        const existingUser = await users.findOne({ email });
        if (existingUser) {
            return res.status(406).json("User already exists with this email.");
        }

        const newUser = new users({
            username,
            email,
            password: hashPassword(password),
            role: "user"
        });

        await newUser.save();
        return res.status(201).json(sanitizeUser(newUser));
    } catch (error) {
        console.error("Register error:", error);
        return res.status(500).json("Registration failed. Please try again.");
    }
};

// Login
exports.loginController = async (req, res) => {
    const email = req.body?.email?.trim().toLowerCase();
    const password = req.body?.password;

    if (!email || !password) {
        return res.status(400).json("Email and password are required.");
    }

    if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json("Please enter a valid email address.");
    }

    try {
        const existingUser = await users.findOne({ email });
        if (!existingUser) {
            return res.status(403).json("User does not exist. Please register.");
        }

        const isPasswordValid = verifyPassword(password, existingUser.password);
        if (!isPasswordValid) {
            return res.status(406).json("Incorrect credentials.");
        }

        // Upgrade legacy plaintext password if matched
        if (!existingUser.password.startsWith("scrypt:")) {
            existingUser.password = hashPassword(password);
            await existingUser.save();
        }

        const secret = (process.env.secretKey || "").trim().replace(/\\n$/, "");
        if (!secret) {
            return res.status(500).json("Server authentication key is not configured.");
        }

        const token = jwt.sign(
            {
                userId: existingUser._id,
                userMail: existingUser.email,
                role: existingUser.role
            },
            secret,
            { expiresIn: "1d" }
        );

        return res.status(200).json({
            existingUser: sanitizeUser(existingUser),
            token
        });
    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json("Login failed. Please try again.");
    }
};

// Authenticated current user profile
exports.getProfileController = async (req, res) => {
    return res.status(200).json({
        user: req.user
    });
};
