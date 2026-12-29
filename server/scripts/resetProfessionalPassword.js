
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../src/models/User");

const resetPassword = async () => {
    try {
        const email = process.env.RESET_PROFESSIONAL_EMAIL;
        const newPassword = process.env.RESET_PROFESSIONAL_PASSWORD;

        if (!email || !newPassword || newPassword.length < 6) {
            throw new Error("Provide an email and a password of at least 6 characters");
        }

        await mongoose.connect(process.env.MONGODB_URI);

        const user = await User.findOne({
            email: email.toLowerCase(),
            role: "professional"
        });

        if (!user) {
            throw new Error("Professional account not found");
        }

        user.password = await bcrypt.hash(newPassword, 10);
        await user.save();

        console.log("Rahul's password reset successfully!");
    } catch (error) {
        console.error("Password reset failed:", error.message);
    } finally {
        await mongoose.disconnect();
    }
};

resetPassword();
