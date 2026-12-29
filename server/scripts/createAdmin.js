
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../src/models/User");

const createAdmin = async () => {
    try {
        const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_PHONE } =
            process.env;

        if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || !ADMIN_PHONE) {
            throw new Error("Please provide all ADMIN_* values in .env");
        }

        if (ADMIN_PASSWORD.length < 12) {
            throw new Error("Admin password must contain at least 12 characters");
        }

        await mongoose.connect(process.env.MONGODB_URI);

        const email = ADMIN_EMAIL.trim().toLowerCase();

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            throw new Error(
                "This email already exists. Choose a new email; this script will not change an existing account's role."
            );
        }

        const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);

        const admin = await User.create({
            name: ADMIN_NAME,
            email,
            password: hashedPassword,
            phone: ADMIN_PHONE,
            role: "admin"
        });

        console.log("Admin account created successfully!");
        console.log({
            id: admin._id,
            name: admin.name,
            email: admin.email,
            role: admin.role
        });

    } catch (error) {
        console.error("Admin creation failed:", error.message);
        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
    }
};

createAdmin();
