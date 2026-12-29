
const User = require("../models/User");
const Professional = require("../models/Professional");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// PROFESSIONAL REGISTRATION
const registerProfessional = async (req, res) => {
    let newUser = null;

    try {
        const {
            name,
            email,
            password,
            phone,
            serviceCategories,
            experience,
            address,
            city,
            documents
        } = req.body;

        // Validate required fields
        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            typeof phone !== "string" ||
            typeof address !== "string" ||
            typeof city !== "string" ||
            !name.trim() ||
            !email.trim() ||
            !password ||
            !phone.trim() ||
            !address.trim() ||
            !city.trim() ||
            experience === undefined ||
            !Array.isArray(serviceCategories) ||
            !Array.isArray(documents)
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields must be provided in the correct format"
            });
        }

        const normalizedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();
        const normalizedPhone = phone.trim();
        const normalizedAddress = address.trim();
        const normalizedCity = city.trim();

        if (normalizedName.length < 2 || normalizedName.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Name must contain between 2 and 100 characters"
            });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (
            !emailRegex.test(normalizedEmail) ||
            normalizedEmail.length > 254
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address"
            });
        }

        if (password.length < 6 || password.length > 128) {
            return res.status(400).json({
                success: false,
                message: "Password must contain between 6 and 128 characters"
            });
        }

        if (!/^[0-9+\-\s()]{7,20}$/.test(normalizedPhone)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid phone number"
            });
        }

        if (
            !Number.isInteger(Number(experience)) ||
            Number(experience) < 0 ||
            Number(experience) > 60
        ) {
            return res.status(400).json({
                success: false,
                message: "Experience must be a whole number between 0 and 60"
            });
        }

        if (
            normalizedAddress.length > 300 ||
            normalizedCity.length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Address or city is too long"
            });
        }

        if (
            serviceCategories.length === 0 ||
            serviceCategories.length > 10 ||
            serviceCategories.some(
                category =>
                    typeof category !== "string" ||
                    !category.trim()
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Select valid service categories"
            });
        }

        if (
            documents.length === 0 ||
            documents.length > 5 ||
            documents.some(document =>
                !document ||
                typeof document !== "object" ||
                Array.isArray(document)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Submit between 1 and 5 valid verification documents"
            });
        }

        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET is missing");

            return res.status(500).json({
                success: false,
                message: "Authentication configuration error"
            });
        }

        // Check existing account
        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create user account
        newUser = await User.create({
            name: normalizedName,
            email: normalizedEmail,
            password: hashedPassword,
            phone: normalizedPhone,
            role: "professional"
        });

        // Create professional profile
        const professional = await Professional.create({
            user: newUser._id,
            serviceCategories,
            experience: Number(experience),
            address: normalizedAddress,
            city: normalizedCity,
            documents,
            verificationStatus: "pending"
        });

        // Generate JWT
        const token = jwt.sign(
            {
                id: newUser._id.toString(),
                tokenVersion: newUser.tokenVersion
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d",
                algorithm: "HS256"
            }
        );

        return res.status(201).json({
            success: true,
            message: "Professional registered successfully. Your profile is awaiting admin verification.",
            token,
            user: {
                id: newUser._id,
                name: newUser.name,
                email: newUser.email,
                role: newUser.role
            },
            professional: {
                id: professional._id,
                serviceCategories: professional.serviceCategories,
                verificationStatus: professional.verificationStatus
            }
        });

    } catch (error) {
        // Roll back user creation if professional profile creation fails.
        if (newUser?._id) {
            try {
                await User.findByIdAndDelete(newUser._id);
            } catch (cleanupError) {
                console.error(
                    "Professional registration cleanup failed:",
                    cleanupError
                );
            }
        }

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        console.error("Professional Registration Error:", error);

        return res.status(500).json({
            success: false,
            message: "Professional registration failed"
        });
    }
};

module.exports = {
    registerProfessional
};
