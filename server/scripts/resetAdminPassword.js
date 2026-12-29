
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../src/models/User");

const resetAdminPassword = async () => {
    try {
        const newPassword = process.env.ADMIN_RESET_PASSWORD;

        if (!newPassword || newPassword.length < 12) {
            throw new Error("Password must contain at least 12 characters");
        }

        await mongoose.connect(process.env.MONGODB_URI);

        const admin = await User.findOne({
            email: "admin@homecare.test",
            role: "admin"
        });

        if (!admin) {
            throw new Error("Admin account not found");
        }

        admin.password = await bcrypt.hash(newPassword, 12);

        await admin.save();

        console.log("Admin password updated successfully!");

    } catch (error) {
        console.error("Password reset failed:", error.message);
        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
    }
};

resetAdminPassword();
