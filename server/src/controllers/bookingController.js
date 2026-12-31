
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Service = require("../models/Service");
const Subscription = require("../models/Subscription");
const Professional = require("../models/Professional");
const createNotification = require("../utils/createNotification");

const categoryToBenefit = {
    cleaning: "cleaning",
    plumbing: "plumbing",
    electrical: "electrical",
    "ac-repair": "acServicing",
    "appliance-repair": "applianceServicing"
};

const activeBookingStatuses = ["assigned", "accepted"];

const notifySafely = async (notificationData) => {
    try {
        await createNotification(notificationData);
    } catch (error) {
        console.error("Notification Error:", error);
    }
};

const restoreBenefit = async (booking, session = null) => {
    if (!booking.subscription || !booking.benefitKey) {
        throw new Error("Booking subscription or benefit information is missing");
    }

    const benefitPath = `benefitsUsed.${booking.benefitKey}`;

    let query = Subscription.updateOne(
        {
            _id: booking.subscription,
            [benefitPath]: { $gt: 0 }
        },
        {
            $inc: { [benefitPath]: -1 }
        }
    );

    if (session) query = query.session(session);

    const result = await query;

    if (result.modifiedCount !== 1) {
        throw new Error("Failed to restore subscription benefit");
    }
};

// CHECK WHETHER A PROFESSIONAL HAS AN OVERLAPPING BOOKING.
// Supports older bookings without a saved serviceDuration.
const hasScheduleConflict = async ({
    professionalId,
    scheduledAt,
    duration,
    excludeBookingId = null,
    session = null
}) => {
    const start = new Date(scheduledAt);
    const end = new Date(start.getTime() + duration * 60000);

    const filter = {
        professional: professionalId,
        status: { $in: activeBookingStatuses }
    };

    if (excludeBookingId) {
        filter._id = { $ne: excludeBookingId };
    }

    let query = Booking.find(filter)
        .select("_id scheduledAt serviceDuration service")
        .populate("service", "duration");

    if (session) query = query.session(session);

    const existingBookings = await query;

    return existingBookings.some((existing) => {
        const existingStart = new Date(existing.scheduledAt);

        const existingDuration =
    existing.serviceDuration ?? existing.service?.duration;

        // If duration is unavailable, conservatively block the same time.
        if (
            !Number.isFinite(existingDuration) ||
            existingDuration < 1
        ) {
            return existingStart.getTime() === start.getTime();
        }

        const existingEnd = new Date(
            existingStart.getTime() + existingDuration * 60000
        );

        return start < existingEnd && end > existingStart;
    });
};

// CUSTOMER CREATES BOOKING
const createBooking = async (req, res) => {
    let session = null;

    try {
        const { serviceId, scheduledAt, address, notes } = req.body;

        if (
            !serviceId ||
            !mongoose.Types.ObjectId.isValid(serviceId) ||
            !scheduledAt ||
            typeof address !== "string" ||
            !address.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid service, date and address are required"
            });
        }

        if (address.trim().length > 500) {
            return res.status(400).json({
                success: false,
                message: "Address cannot exceed 500 characters"
            });
        }

        if (
            notes !== undefined &&
            notes !== null &&
            (typeof notes !== "string" || notes.length > 1000)
        ) {
            return res.status(400).json({
                success: false,
                message: "Notes must be a string of maximum 1000 characters"
            });
        }

        const bookingDate = new Date(scheduledAt);

        if (
            Number.isNaN(bookingDate.getTime()) ||
            bookingDate <= new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please select a future booking date"
            });
        }

        const service = await Service.findOne({
            _id: serviceId,
            isActive: true
        });

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "Service not found"
            });
        }

        const benefitKey = categoryToBenefit[service.category];

        if (!benefitKey) {
            return res.status(400).json({
                success: false,
                message: "Unsupported service category"
            });
        }

        session = await mongoose.startSession();

        let booking = null;

        await session.withTransaction(async () => {
            const now = new Date();

            const subscription = await Subscription.findOneAndUpdate(
                {
                    customer: req.user.id,
                    status: "active",
                    startDate: { $lte: now },
                    endDate: { $gt: now },
                    $or: [
                        {
                            [`serviceAllowances.${benefitKey}`]: -1
                        },
                        {
                            $expr: {
                                $lt: [
                                    {
                                        $ifNull: [
                                            `$benefitsUsed.${benefitKey}`,
                                            0
                                        ]
                                    },
                                    {
                                        $ifNull: [
                                            `$serviceAllowances.${benefitKey}`,
                                            0
                                        ]
                                    }
                                ]
                            }
                        }
                    ]
                },
                {
                    $inc: {
                        [`benefitsUsed.${benefitKey}`]: 1
                    }
                },
                {
                    returnDocument: "after",
                    sort: { endDate: 1 },
                    session
                }
            );

            if (!subscription) {
                throw new Error("NO_SUBSCRIPTION_BENEFIT");
            }

            booking = new Booking({
                customer: req.user.id,
                service: service._id,
                servicePrice: service.basePrice,
                serviceDuration: service.duration,
                subscription: subscription._id,
                scheduledAt: bookingDate,
                address: address.trim(),
                notes: notes ? notes.trim() : "",
                benefitKey
            });

            await booking.save({ session });
        });

        await notifySafely({
            recipient: req.user.id,
            title: "Booking created",
            message: `Your ${service.name} booking has been created successfully.`,
            type: "booking_created",
            relatedBooking: booking._id
        });

        return res.status(201).json({
            success: true,
            message: "Service booking created successfully",
            booking
        });

    } catch (error) {
        if (error.message === "NO_SUBSCRIPTION_BENEFIT") {
            return res.status(409).json({
                success: false,
                message: "No active subscription or available benefit for this service"
            });
        }

        console.error("Create Booking Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create booking"
        });

    } finally {
        if (session) await session.endSession();
    }
};

// CUSTOMER VIEWS OWN BOOKINGS
const getMyBookings = async (req, res) => {
    try {
        const bookings = await Booking.find({
            customer: req.user.id
        })
            .populate("service", "name category basePrice duration")
            .populate({
                path: "professional",
                select: "user serviceCategories experience address city verificationStatus isAvailable",
                populate: {
                    path: "user",
                    select: "name phone"
                }
            })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: bookings.length,
            bookings
        });

    } catch (error) {
        console.error("Get My Bookings Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve bookings"
        });
    }
};

// ADMIN ASSIGNS APPROVED PROFESSIONAL
const assignProfessional = async (req, res) => {
    let session = null;

    try {
        const { professionalId } = req.body;
        const { id: bookingId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(professionalId || "")) {
            return res.status(400).json({
                success: false,
                message: "Valid professional ID is required"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID"
            });
        }

        session = await mongoose.startSession();

        let updatedBooking;
        let professionalUser;
        let serviceName;
        let customerId;

        await session.withTransaction(async () => {
            // Lock the professional document within this transaction.
            // Concurrent assignments to the same professional will conflict
            // and retry, so the second transaction sees the first assignment.
            const professionalLock = await Professional.updateOne(
                {
                    _id: professionalId,
                    verificationStatus: "approved",
                    isAvailable: true
                },
                {
                    $inc: { __v: 1 }
                },
                { session }
            );

            if (professionalLock.matchedCount !== 1) {
                throw new Error("PROFESSIONAL_NOT_AVAILABLE");
            }

            const professional = await Professional.findById(professionalId)
                .populate("user", "name isActive")
                .session(session);

            if (
                !professional ||
                !professional.user ||
                professional.user.isActive !== true
            ) {
                throw new Error("PROFESSIONAL_NOT_AVAILABLE");
            }

            const booking = await Booking.findById(bookingId)
                .populate("service", "category name duration")
                .session(session);

            if (!booking) {
                throw new Error("BOOKING_NOT_FOUND");
            }

            if (!["pending", "rejected"].includes(booking.status)) {
    throw new Error("BOOKING_ALREADY_UPDATED");
}

if (
    booking.status === "rejected" &&
    String(booking.professional) === String(professional._id)
) {
    throw new Error("SAME_REJECTED_PROFESSIONAL");
}

            if (
                !Array.isArray(professional.serviceCategories) ||
                !professional.serviceCategories.includes(booking.service.category)
            ) {
                throw new Error("SERVICE_CATEGORY_MISMATCH");
            }

            const duration =
                booking.serviceDuration ??
                booking.service.duration;

            if (!Number.isInteger(duration) || duration < 1) {
                throw new Error("INVALID_SERVICE_DURATION");
            }

            const conflict = await hasScheduleConflict({
                professionalId: professional._id,
                scheduledAt: booking.scheduledAt,
                duration,
                session
            });

            if (conflict) {
                throw new Error("SCHEDULE_CONFLICT");
            }

            if (booking.status === "rejected") {
    const now = new Date();
    const benefitPath = `benefitsUsed.${booking.benefitKey}`;
    const allowancePath = `serviceAllowances.${booking.benefitKey}`;

    const subscription = await Subscription.findOneAndUpdate(
        {
            _id: booking.subscription,
            customer: booking.customer,
            status: "active",
            startDate: { $lte: now },
            endDate: { $gt: now },
            $or: [
                { [allowancePath]: -1 },
                {
                    $expr: {
                        $lt: [
                            { $ifNull: [`$${benefitPath}`, 0] },
                            { $ifNull: [`$${allowancePath}`, 0] }
                        ]
                    }
                }
            ]
        },
        {
            $inc: { [benefitPath]: 1 }
        },
        { session }
    );

    if (!subscription) {
        throw new Error("NO_SUBSCRIPTION_BENEFIT");
    }
}

            updatedBooking = await Booking.findOneAndUpdate(
                {
    _id: booking._id,
    status: booking.status,
    professional: booking.professional
},
                {
                    $set: {
                        professional: professional._id,
                        status: "assigned"
                    }
                },
                {
                    returnDocument: "after",
                    session
                }
            );

            if (!updatedBooking) {
                throw new Error("BOOKING_ALREADY_UPDATED");
            }

            professionalUser = professional.user;
            serviceName = booking.service.name;
            customerId = booking.customer;
        });

        await session.endSession();
        session = null;

        await Promise.all([
            notifySafely({
                recipient: customerId,
                title: "Professional assigned",
                message: `${professionalUser.name} has been assigned to your ${serviceName} booking.`,
                type: "booking_assigned",
                relatedBooking: updatedBooking._id
            }),

            notifySafely({
                recipient: professionalUser._id,
                title: "New booking assigned",
                message: `You have been assigned a ${serviceName} booking.`,
                type: "booking_assigned",
                relatedBooking: updatedBooking._id
            })
        ]);

        return res.status(200).json({
            success: true,
            message: "Professional assigned successfully",
            booking: updatedBooking
        });

    } catch (error) {
        if (error.message === "PROFESSIONAL_NOT_AVAILABLE") {
            return res.status(404).json({
                success: false,
                message: "Approved, active and available professional not found"
            });
        }

        if (error.message === "BOOKING_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        if (error.message === "BOOKING_ALREADY_UPDATED") {
            return res.status(409).json({
                success: false,
                message: "Only pending or rejected bookings can be assigned"
            });
        }

        if (error.message === "SAME_REJECTED_PROFESSIONAL") {
    return res.status(400).json({
        success: false,
        message: "Please select a different professional"
    });
}

if (error.message === "NO_SUBSCRIPTION_BENEFIT") {
    return res.status(409).json({
        success: false,
        message: "Customer does not have an available active subscription benefit for reassignment"
    });
}

        if (error.message === "SERVICE_CATEGORY_MISMATCH") {
            return res.status(400).json({
                success: false,
                message: "Professional does not provide this service"
            });
        }

        if (error.message === "INVALID_SERVICE_DURATION") {
            return res.status(400).json({
                success: false,
                message: "Service duration is invalid"
            });
        }

        if (error.message === "SCHEDULE_CONFLICT") {
            return res.status(409).json({
                success: false,
                message: "Professional already has a booking during this time"
            });
        }

        console.error("Assign Professional Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to assign professional"
        });

    } finally {
        if (session) await session.endSession();
    }
};

// PROFESSIONAL VIEWS ASSIGNED BOOKINGS
const getProfessionalBookings = async (req, res) => {
    try {
        const bookings = await Booking.find({
            professional: req.professional._id
        })
            .populate("service", "name category duration")
            .populate("customer", "name phone")
            .sort({ scheduledAt: 1 });

        return res.status(200).json({
            success: true,
            count: bookings.length,
            bookings
        });

    } catch (error) {
        console.error("Get Professional Bookings Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve professional bookings"
        });
    }
};

// PROFESSIONAL ACCEPTS, REJECTS OR COMPLETES BOOKING
const updateBookingStatus = async (req, res) => {
    let session = null;

    try {
        const { status } = req.body;

        if (!["accepted", "rejected", "completed"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking status"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID"
            });
        }

        const allowedTransitions = {
            assigned: ["accepted", "rejected"],
            accepted: ["completed"]
        };

        const booking = await Booking.findOne({
            _id: req.params.id,
            professional: req.professional._id
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Assigned booking not found"
            });
        }

        if (!allowedTransitions[booking.status]?.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "This booking status change is not allowed"
            });
        }

        if (status === "rejected") {
            session = await mongoose.startSession();

            await session.withTransaction(async () => {
                const updated = await Booking.findOneAndUpdate(
                    {
                        _id: booking._id,
                        professional: req.professional._id,
                        status: "assigned"
                    },
                    {
                        $set: { status: "rejected" }
                    },
                    {
                        returnDocument: "after",
                        session
                    }
                );

                if (!updated) {
                    throw new Error("BOOKING_ALREADY_UPDATED");
                }

                await restoreBenefit(updated, session);
            });

        } else {
            const updated = await Booking.findOneAndUpdate(
                {
                    _id: booking._id,
                    professional: req.professional._id,
                    status: booking.status
                },
                {
                    $set: { status }
                },
                {
                    returnDocument: "after"
                }
            );

            if (!updated) {
                return res.status(409).json({
                    success: false,
                    message: "Booking was already updated"
                });
            }
        }

        const notificationDetails = {
            accepted: {
                title: "Booking accepted",
                message: "Your professional has accepted your booking.",
                type: "booking_accepted"
            },
            rejected: {
                title: "Booking rejected",
                message: "Your professional could not accept your booking. Your subscription benefit has been restored.",
                type: "booking_rejected"
            },
            completed: {
                title: "Service completed",
                message: "Your professional has marked your service as completed. You can now submit a review.",
                type: "booking_completed"
            }
        };

        const notification = notificationDetails[status];

        await notifySafely({
            recipient: booking.customer,
            title: notification.title,
            message: notification.message,
            type: notification.type,
            relatedBooking: booking._id
        });

        return res.status(200).json({
            success: true,
            message: `Booking ${status} successfully`
        });

    } catch (error) {
        if (error.message === "BOOKING_ALREADY_UPDATED") {
            return res.status(409).json({
                success: false,
                message: "Booking was already updated"
            });
        }

        console.error("Update Booking Status Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update booking"
        });

    } finally {
        if (session) await session.endSession();
    }
};

// CUSTOMER CANCELS PENDING OR ASSIGNED BOOKING
const cancelBooking = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid booking ID"
        });
    }

    const session = await mongoose.startSession();
    let cancelledBooking = null;

    try {
        await session.withTransaction(async () => {
            cancelledBooking = await Booking.findOneAndUpdate(
                {
                    _id: req.params.id,
                    customer: req.user.id,
                    status: { $in: ["pending", "assigned"] }
                },
                {
                    $set: {
                        status: "cancelled",
                        cancellationReason: "Cancelled by customer"
                    }
                },
                {
                    returnDocument: "after",
                    session
                }
            );

            if (!cancelledBooking) {
                throw new Error("BOOKING_NOT_CANCELLABLE");
            }

            await restoreBenefit(cancelledBooking, session);
        });

        if (cancelledBooking.professional) {
            const professional = await Professional.findById(
                cancelledBooking.professional
            ).select("user");

            if (professional?.user) {
                await notifySafely({
                    recipient: professional.user,
                    title: "Booking cancelled",
                    message: "A customer has cancelled an assigned booking.",
                    type: "booking_cancelled",
                    relatedBooking: cancelledBooking._id
                });
            }
        }

        return res.status(200).json({
            success: true,
            message: "Booking cancelled and benefit restored"
        });

    } catch (error) {
        if (error.message === "BOOKING_NOT_CANCELLABLE") {
            return res.status(400).json({
                success: false,
                message: "Booking not found or cannot be cancelled"
            });
        }

        console.error("Customer Cancel Booking Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to cancel booking"
        });

    } finally {
        await session.endSession();
    }
};

// ADMIN CANCELS PENDING OR ASSIGNED BOOKING
const adminCancelBooking = async (req, res) => {
    const { reason } = req.body;

    if (!reason || typeof reason !== "string" || !reason.trim()) {
        return res.status(400).json({
            success: false,
            message: "Cancellation reason is required"
        });
    }

    if (reason.trim().length > 500) {
        return res.status(400).json({
            success: false,
            message: "Cancellation reason cannot exceed 500 characters"
        });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid booking ID"
        });
    }

    const session = await mongoose.startSession();

    try {
        let cancelledBooking = null;
        let bookingNotFound = false;

        await session.withTransaction(async () => {
            cancelledBooking = await Booking.findOneAndUpdate(
                {
                    _id: req.params.id,
                    status: { $in: ["pending", "assigned"] }
                },
                {
                    $set: {
                        status: "cancelled",
                        cancellationReason: reason.trim()
                    }
                },
                {
                    returnDocument: "after",
                    session
                }
            );

            if (!cancelledBooking) {
                const exists = await Booking.exists({
                    _id: req.params.id
                }).session(session);

                bookingNotFound = !exists;
                return;
            }

            await restoreBenefit(cancelledBooking, session);
        });

        if (!cancelledBooking) {
            return res.status(bookingNotFound ? 404 : 400).json({
                success: false,
                message: bookingNotFound
                    ? "Booking not found"
                    : "Only pending or assigned bookings can be cancelled"
            });
        }

        await notifySafely({
            recipient: cancelledBooking.customer,
            title: "Booking cancelled",
            message: `Your booking has been cancelled by the administrator. Reason: ${reason.trim()}`,
            type: "booking_cancelled",
            relatedBooking: cancelledBooking._id
        });

        if (cancelledBooking.professional) {
            const professional = await Professional.findById(
                cancelledBooking.professional
            ).select("user");

            if (professional?.user) {
                await notifySafely({
                    recipient: professional.user,
                    title: "Booking cancelled",
                    message: "An administrator has cancelled an assigned booking.",
                    type: "booking_cancelled",
                    relatedBooking: cancelledBooking._id
                });
            }
        }

        return res.status(200).json({
            success: true,
            message: "Booking cancelled and subscription benefit restored",
            booking: cancelledBooking
        });

    } catch (error) {
        console.error("Admin Cancel Booking Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to cancel booking"
        });

    } finally {
        await session.endSession();
    }
};

module.exports = {
    createBooking,
    getMyBookings,
    assignProfessional,
    getProfessionalBookings,
    updateBookingStatus,
    cancelBooking,
    adminCancelBooking
};
