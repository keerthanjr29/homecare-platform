
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const User = require("../models/User");
const Professional = require("../models/Professional");

// SAFE PROFESSIONAL RESPONSE
const getSafeProfessional = (professional) => ({
    id: professional._id,
    user: professional.user,
    serviceCategories: professional.serviceCategories,
    experience: professional.experience,
    address: professional.address,
    city: professional.city,
    verificationStatus: professional.verificationStatus,
    rejectionReason: professional.rejectionReason,
    reviewedBy: professional.reviewedBy,
    reviewedAt: professional.reviewedAt,
    isAvailable: professional.isAvailable,
    createdAt: professional.createdAt,
    updatedAt: professional.updatedAt
});

// GET ALL CUSTOMERS
const getAllCustomers = async (req, res) => {
    try {
        const customers = await User.find({
            role: "customer"
        })
            .select("-password")
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            count: customers.length,
            customers
        });

    } catch (error) {
        console.error("Get Customers Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch customers"
        });
    }
};

// GET ALL PROFESSIONALS
const getAllProfessionals = async (req, res) => {
    try {
        const professionals = await Professional.find()
            .populate("user", "name email phone isActive")
            .sort({ createdAt: -1 })
            .lean();

        const safeProfessionals = professionals.map(
            getSafeProfessional
        );

        return res.status(200).json({
            success: true,
            count: safeProfessionals.length,
            professionals: safeProfessionals
        });

    } catch (error) {
        console.error("Get Professionals Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch professionals"
        });
    }
};

// ACTIVATE / DEACTIVATE CUSTOMER OR PROFESSIONAL
const updateUserStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { isActive } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isActive must be true or false"
            });
        }

        const user = await User.findById(id);

        if (
            !user ||
            !["customer", "professional"].includes(user.role)
        ) {
            return res.status(404).json({
                success: false,
                message: "Customer or professional not found"
            });
        }

        user.isActive = isActive;
user.tokenVersion = (user.tokenVersion ?? 0) + 1;

await user.save();

        return res.status(200).json({
            success: true,
            message: isActive
                ? "User account activated successfully"
                : "User account deactivated successfully",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isActive: user.isActive
            }
        });

    } catch (error) {
        console.error("Update User Status Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update user status"
        });
    }
};

// GET ALL PENDING PROFESSIONAL APPLICATIONS
const getPendingProfessionals = async (req, res) => {
    try {
        const professionals = await Professional.find({
            verificationStatus: "pending"
        })
            .populate("user", "name email phone")
            .sort({ createdAt: -1 })
            .lean();

        const safeProfessionals = professionals.map(
            getSafeProfessional
        );

        return res.status(200).json({
            success: true,
            count: safeProfessionals.length,
            professionals: safeProfessionals
        });

    } catch (error) {
        console.error("Get Pending Professionals Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch pending applications"
        });
    }
};

// APPROVE PROFESSIONAL
const approveProfessional = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid professional ID"
            });
        }

        const professional = await Professional.findById(id);

        if (!professional) {
            return res.status(404).json({
                success: false,
                message: "Professional application not found"
            });
        }

        if (professional.verificationStatus !== "pending") {
            return res.status(400).json({
                success: false,
                message: "This application has already been reviewed"
            });
        }

        professional.verificationStatus = "approved";
        professional.rejectionReason = "";
        professional.reviewedBy = req.user.id;
        professional.reviewedAt = new Date();

        await professional.save();

        const populatedProfessional = await Professional.findById(id)
            .select("-documents")
            .populate("user", "name email phone isActive")
            .lean();

        return res.status(200).json({
            success: true,
            message: "Professional approved successfully",
            professional: getSafeProfessional(populatedProfessional)
        });

    } catch (error) {
        console.error("Approve Professional Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to approve professional"
        });
    }
};

// REJECT PROFESSIONAL
const rejectProfessional = async (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid professional ID"
            });
        }

        if (
            typeof reason !== "string" ||
            !reason.trim() ||
            reason.trim().length > 1000
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid rejection reason is required (maximum 1000 characters)"
            });
        }

        const professional = await Professional.findById(id);

        if (!professional) {
            return res.status(404).json({
                success: false,
                message: "Professional application not found"
            });
        }

        if (professional.verificationStatus !== "pending") {
            return res.status(400).json({
                success: false,
                message: "This application has already been reviewed"
            });
        }

        professional.verificationStatus = "rejected";
        professional.rejectionReason = reason.trim();
        professional.reviewedBy = req.user.id;
        professional.reviewedAt = new Date();

        await professional.save();

        const populatedProfessional = await Professional.findById(id)
            .select("-documents")
            .populate("user", "name email phone isActive")
            .lean();

        return res.status(200).json({
            success: true,
            message: "Professional application rejected",
            professional: getSafeProfessional(populatedProfessional)
        });

    } catch (error) {
        console.error("Reject Professional Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to reject professional"
        });
    }
};

// GET ALL BOOKINGS
const getAllBookings = async (req, res) => {
    try {
        const { status } = req.query;

        const allowedStatuses = [
            "pending",
            "assigned",
            "accepted",
            "rejected",
            "completed",
            "cancelled"
        ];

        const filter = {};

        if (status) {
            if (!allowedStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid booking status"
                });
            }

            filter.status = status;
        }

        const bookings = await Booking.find(filter)
            .populate("customer", "name email phone")
            .populate("service", "name category basePrice duration")
            .populate({
                path: "professional",
                select: "serviceCategories city verificationStatus",
                populate: {
                    path: "user",
                    select: "name email phone"
                }
            })
            .populate("subscription", "planName amountPaid status")
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            count: bookings.length,
            bookings
        });

    } catch (error) {
        console.error("Get All Bookings Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch bookings"
        });
    }
};

module.exports = {
    getAllCustomers,
    getAllProfessionals,
    updateUserStatus,
    getPendingProfessionals,
    approveProfessional,
    rejectProfessional,
    getAllBookings
};
