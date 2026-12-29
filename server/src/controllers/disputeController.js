
const mongoose = require("mongoose");
const crypto = require("crypto");

const Dispute = require("../models/Dispute");
const Refund = require("../models/Refund");
const Booking = require("../models/Booking");
const Professional = require("../models/Professional");
const createNotification = require("../utils/createNotification");

// Keep notifications separate from critical database operations.
const notifySafely = async (data) => {
    try {
        await createNotification(data);
    } catch (error) {
        console.error("Notification Error:", error.message);
    }
};

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// CUSTOMER: RAISE A DISPUTE
const createDispute = async (req, res) => {
    try {
        const { reason, description } = req.body;
        const { bookingId } = req.params;

        if (!isValidId(bookingId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID"
            });
        }

        const allowedReasons = [
            "poor_service",
            "incomplete_service",
            "professional_behavior",
            "damage",
            "billing_issue",
            "other"
        ];

        if (!allowedReasons.includes(reason)) {
            return res.status(400).json({
                success: false,
                message: "Please select a valid dispute reason"
            });
        }

        if (
            typeof description !== "string" ||
            !description.trim() ||
            description.trim().length > 1000
        ) {
            return res.status(400).json({
                success: false,
                message: "Description is required and must be under 1000 characters"
            });
        }

        const booking = await Booking.findOne({
            _id: bookingId,
            customer: req.user.id
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        if (
            !["assigned", "accepted", "completed"].includes(booking.status) ||
            !booking.professional
        ) {
            return res.status(400).json({
                success: false,
                message: "A dispute can only be raised for an assigned booking"
            });
        }

        const existingDispute = await Dispute.findOne({
            booking: bookingId
        });

        if (existingDispute) {
            return res.status(409).json({
                success: false,
                message: "A dispute already exists for this booking"
            });
        }

        const dispute = await Dispute.create({
            booking: booking._id,
            customer: req.user.id,
            professional: booking.professional,
            reason,
            description: description.trim()
        });

        const professional = await Professional.findById(
            booking.professional
        ).select("user");

        if (professional?.user) {
            await notifySafely({
                recipient: professional.user,
                title: "New customer dispute",
                message: "A customer has raised a dispute about one of your bookings.",
                type: "general",
                relatedBooking: booking._id
            });
        }

        return res.status(201).json({
            success: true,
            message: "Dispute submitted successfully",
            dispute
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A dispute already exists for this booking"
            });
        }

        console.error("Create Dispute Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create dispute"
        });
    }
};

// CUSTOMER: VIEW MY DISPUTES
const getMyDisputes = async (req, res) => {
    try {
        const disputes = await Dispute.find({
            customer: req.user.id
        })
            .populate("booking", "scheduledAt status address servicePrice")
            .populate({
                path: "professional",
                select: "city",
                populate: {
                    path: "user",
                    select: "name"
                }
            })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: disputes.length,
            disputes
        });

    } catch (error) {
        console.error("Get My Disputes Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve disputes"
        });
    }
};

// PROFESSIONAL: VIEW ASSIGNED DISPUTES
const getProfessionalDisputes = async (req, res) => {
    try {
        const professional = await Professional.findOne({
            user: req.user.id
        }).select("_id");

        if (!professional) {
            return res.status(404).json({
                success: false,
                message: "Professional profile not found"
            });
        }

        const disputes = await Dispute.find({
            professional: professional._id
        })
            .populate("booking", "scheduledAt status address")
            .populate("customer", "name email phone")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: disputes.length,
            disputes
        });

    } catch (error) {
        console.error("Get Professional Disputes Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve disputes"
        });
    }
};

// PROFESSIONAL: RESPOND TO DISPUTE
const respondToDispute = async (req, res) => {
    try {
        const { response } = req.body;
        const { disputeId } = req.params;

        if (!isValidId(disputeId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid dispute ID"
            });
        }

        if (
            typeof response !== "string" ||
            !response.trim() ||
            response.trim().length > 1000
        ) {
            return res.status(400).json({
                success: false,
                message: "Response is required and must be under 1000 characters"
            });
        }

        const professional = await Professional.findOne({
            user: req.user.id
        }).select("_id");

        if (!professional) {
            return res.status(404).json({
                success: false,
                message: "Professional profile not found"
            });
        }

        const dispute = await Dispute.findOneAndUpdate(
            {
                _id: disputeId,
                professional: professional._id,
                status: { $in: ["open", "under_review"] }
            },
            {
                $set: {
                    professionalResponse: response.trim(),
                    status: "under_review"
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!dispute) {
            const exists = await Dispute.exists({
                _id: disputeId,
                professional: professional._id
            });

            return res.status(exists ? 400 : 404).json({
                success: false,
                message: exists
                    ? "This dispute has already been closed"
                    : "Dispute not found"
            });
        }

        await notifySafely({
            recipient: dispute.customer,
            title: "Professional responded to dispute",
            message: "The professional has submitted a response to your dispute.",
            type: "general",
            relatedBooking: dispute.booking
        });

        return res.status(200).json({
            success: true,
            message: "Dispute response submitted successfully",
            dispute
        });

    } catch (error) {
        console.error("Respond to Dispute Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to submit dispute response"
        });
    }
};

// ADMIN: VIEW ALL DISPUTES
const getAllDisputes = async (req, res) => {
    try {
        const filter = {};

        if (req.query.status) {
            const allowedStatuses = [
                "open",
                "under_review",
                "resolved",
                "rejected"
            ];

            if (!allowedStatuses.includes(req.query.status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid dispute status"
                });
            }

            filter.status = req.query.status;
        }

        const disputes = await Dispute.find(filter)
            .populate("customer", "name email phone")
            .populate({
                path: "professional",
                select: "city user",
                populate: {
                    path: "user",
                    select: "name email phone"
                }
            })
            .populate("booking", "scheduledAt status address servicePrice")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: disputes.length,
            disputes
        });

    } catch (error) {
        console.error("Get All Disputes Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve disputes"
        });
    }
};

// ADMIN: RESOLVE OR REJECT DISPUTE
const resolveDispute = async (req, res) => {
    let session;

    try {
        const {
            decision,
            resolutionNote = "",
            refundAmount = 0
        } = req.body;

        const { disputeId } = req.params;

        if (!isValidId(disputeId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid dispute ID"
            });
        }

        if (!["resolved", "rejected"].includes(decision)) {
            return res.status(400).json({
                success: false,
                message: "Decision must be resolved or rejected"
            });
        }

        if (
            typeof resolutionNote !== "string" ||
            resolutionNote.trim().length > 1000
        ) {
            return res.status(400).json({
                success: false,
                message: "Resolution note must be under 1000 characters"
            });
        }

        if (
            typeof refundAmount !== "number" &&
            typeof refundAmount !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Refund amount must be a valid non-negative number"
            });
        }

        if (
            typeof refundAmount === "string" &&
            !/^\d+(\.\d{1,2})?$/.test(refundAmount.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Refund amount must have at most 2 decimal places"
            });
        }

        const amount = Number(refundAmount);

        if (
            !Number.isFinite(amount) ||
            amount < 0 ||
            Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8
        ) {
            return res.status(400).json({
                success: false,
                message: "Refund amount must be non-negative with at most 2 decimal places"
            });
        }

        if (decision === "rejected" && amount > 0) {
            return res.status(400).json({
                success: false,
                message: "A rejected dispute cannot receive a refund"
            });
        }

        session = await mongoose.startSession();

        let updatedDispute;

        await session.withTransaction(async () => {
            const dispute = await Dispute.findById(disputeId)
                .session(session);

            if (!dispute) {
                const error = new Error("DISPUTE_NOT_FOUND");
                throw error;
            }

            if (!["open", "under_review"].includes(dispute.status)) {
                const error = new Error("DISPUTE_ALREADY_CLOSED");
                throw error;
            }

            const booking = await Booking.findById(dispute.booking)
                .select("service servicePrice")
                .populate("service", "basePrice")
                .session(session);

            if (!booking) {
                const error = new Error("BOOKING_NOT_FOUND");
                throw error;
            }

            if (amount > 0) {
                const bookingPrice = Number(
                    booking.servicePrice ??
                    booking.service?.basePrice ??
                    0
                );

                if (
                    !Number.isFinite(bookingPrice) ||
                    bookingPrice <= 0 ||
                    amount > bookingPrice
                ) {
                    const error = new Error("REFUND_EXCEEDS_BOOKING_PRICE");
                    throw error;
                }
            }

            updatedDispute = await Dispute.findOneAndUpdate(
                {
                    _id: disputeId,
                    status: { $in: ["open", "under_review"] }
                },
                {
                    $set: {
                        status: decision,
                        resolutionNote: resolutionNote.trim(),
                        refundAmount: amount,
                        refundStatus: amount > 0
                            ? "processed"
                            : "not_applicable",
                        reviewedBy: req.user.id,
                        reviewedAt: new Date()
                    }
                },
                {
                    returnDocument: "after",
                    runValidators: true,
                    session
                }
            );

            if (!updatedDispute) {
                const error = new Error("DISPUTE_ALREADY_CLOSED");
                throw error;
            }

            if (amount > 0) {
                const transactionId =
                    "RF" + Date.now() +
                    crypto.randomBytes(5).toString("hex").toUpperCase();

                await Refund.create(
                    [{
                        dispute: dispute._id,
                        booking: booking._id,
                        customer: dispute.customer,
                        amount,
                        transactionId
                    }],
                    { session }
                );
            }
        });

        updatedDispute = await Dispute.findById(disputeId);

        if (!updatedDispute) {
            throw new Error("DISPUTE_NOT_FOUND");
        }

        await notifySafely({
            recipient: updatedDispute.customer,
            title: "Dispute decision updated",
            message: amount > 0
                ? `Your dispute has been resolved. A demo refund of ₹${amount.toFixed(2)} has been recorded.`
                : `Your dispute has been ${decision}.`,
            type: "general",
            relatedBooking: updatedDispute.booking
        });

        return res.status(200).json({
            success: true,
            message: "Dispute decision saved successfully",
            dispute: updatedDispute,
            refund: amount > 0
                ? {
                    amount,
                    status: "processed",
                    type: "demo"
                }
                : null
        });

    } catch (error) {
        if (
            error.code === 11000 ||
            error.message === "DISPUTE_ALREADY_CLOSED"
        ) {
            return res.status(409).json({
                success: false,
                message: "This dispute has already been closed or a refund already exists"
            });
        }

        if (error.message === "DISPUTE_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Dispute not found"
            });
        }

        if (error.message === "BOOKING_NOT_FOUND") {
            return res.status(400).json({
                success: false,
                message: "The booking associated with this dispute was not found"
            });
        }

        if (error.message === "REFUND_EXCEEDS_BOOKING_PRICE") {
            return res.status(400).json({
                success: false,
                message: "Refund cannot exceed the original booking price"
            });
        }

        console.error("Resolve Dispute Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to process dispute decision"
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};

// ADMIN: VIEW REFUND RECORDS
const getAllRefunds = async (req, res) => {
    try {
        const refunds = await Refund.find()
            .populate("customer", "name email")
            .populate("booking", "scheduledAt status")
            .populate("dispute", "reason status")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: refunds.length,
            refunds
        });

    } catch (error) {
        console.error("Get Refunds Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve refunds"
        });
    }
};

module.exports = {
    createDispute,
    getMyDisputes,
    getProfessionalDisputes,
    respondToDispute,
    getAllDisputes,
    resolveDispute,
    getAllRefunds
};
