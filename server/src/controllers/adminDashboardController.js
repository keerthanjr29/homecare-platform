
const User = require("../models/User");
const Professional = require("../models/Professional");
const Booking = require("../models/Booking");
const Subscription = require("../models/Subscription");
const Payment = require("../models/Payment");
const Dispute = require("../models/Dispute");
const Refund = require("../models/Refund");

// Use original booking price, falling back for legacy records.
const getBookingPrice = (booking) => {
    return Number(
        booking.servicePrice ?? booking.service?.basePrice ?? 0
    );
};

// Safe professional population.
// Never return verification documents or identity numbers.
const professionalPopulation = {
    path: "professional",
    select: "user serviceCategories experience address city verificationStatus isAvailable",
    populate: {
        path: "user",
        select: "name email"
    }
};

// ADMIN DASHBOARD
const getAdminDashboard = async (req, res) => {
    try {
        const now = new Date();

        const [
            totalCustomers,
            totalProfessionals,
            pendingProfessionals,
            totalBookings,
            completedCount,
            pendingBookings,
            assignedBookings,
            acceptedBookings,
            cancelledBookings,
            rejectedBookings,
            activeSubscriptions,
            expiredSubscriptions,
            cancelledSubscriptions,
            successfulPayments,
            totalPayments,
            completedBookings,
            recentBookings,
            totalDisputes,
            openDisputes,
            underReviewDisputes,
            resolvedDisputes,
            rejectedDisputes,
            refundStats
        ] = await Promise.all([

            User.countDocuments({ role: "customer" }),

            Professional.countDocuments(),

            Professional.countDocuments({
                verificationStatus: "pending"
            }),

            Booking.countDocuments(),

            Booking.countDocuments({ status: "completed" }),

            Booking.countDocuments({ status: "pending" }),

            Booking.countDocuments({ status: "assigned" }),

            Booking.countDocuments({ status: "accepted" }),

            Booking.countDocuments({ status: "cancelled" }),

            Booking.countDocuments({ status: "rejected" }),

            Subscription.countDocuments({
                status: "active",
                endDate: { $gt: now }
            }),

            Subscription.countDocuments({
                status: "expired"
            }),

            Subscription.countDocuments({
                status: "cancelled"
            }),

            Payment.aggregate([
                { $match: { status: "success" } },
                {
                    $group: {
                        _id: null,
                        total: { $sum: "$amount" }
                    }
                }
            ]),

            Payment.countDocuments({ status: "success" }),

            Booking.find({ status: "completed" })
                .populate("service", "name basePrice")
                .lean(),

            Booking.find()
                .populate("customer", "name email")
                .populate("service", "name category basePrice")
                .populate(professionalPopulation)
                .sort({ createdAt: -1 })
                .limit(5)
                .lean(),

            Dispute.countDocuments(),

            Dispute.countDocuments({ status: "open" }),

            Dispute.countDocuments({ status: "under_review" }),

            Dispute.countDocuments({ status: "resolved" }),

            Dispute.countDocuments({ status: "rejected" }),

            Refund.aggregate([
                {
                    $group: {
                        _id: null,
                        totalRefunds: { $sum: "$amount" },
                        refundCount: { $sum: 1 }
                    }
                }
            ])
        ]);

        // Gross completed service revenue
        const serviceRevenue = completedBookings.reduce(
            (sum, booking) => sum + getBookingPrice(booking),
            0
        );

        const professionalPayout = serviceRevenue * 0.80;
        const platformCommission = serviceRevenue * 0.20;

        const subscriptionRevenue =
            successfulPayments[0]?.total || 0;

        const totalRefundAmount =
            refundStats[0]?.totalRefunds || 0;

        const refundCount =
            refundStats[0]?.refundCount || 0;

        return res.status(200).json({
            success: true,

            dashboard: {
                users: {
                    totalCustomers,
                    totalProfessionals,
                    pendingProfessionals
                },

                bookings: {
                    totalBookings,
                    completedBookings: completedCount,
                    pendingBookings,
                    assignedBookings,
                    acceptedBookings,
                    cancelledBookings,
                    rejectedBookings
                },

                subscriptions: {
                    activeSubscriptions,
                    expiredSubscriptions,
                    cancelledSubscriptions
                },

                revenue: {
                    subscriptionRevenue: Number(
                        subscriptionRevenue.toFixed(2)
                    ),

                    successfulPayments: totalPayments,

                    completedServiceRevenue: Number(
                        serviceRevenue.toFixed(2)
                    ),

                    professionalPayout: Number(
                        professionalPayout.toFixed(2)
                    ),

                    estimatedServiceCommission: Number(
                        platformCommission.toFixed(2)
                    ),

                    professionalShare: 80,
                    platformShare: 20,

                    revenueType: "Gross completed service revenue"
                },

                disputes: {
                    totalDisputes,
                    openDisputes,
                    underReviewDisputes,
                    resolvedDisputes,
                    rejectedDisputes
                },

                refunds: {
                    totalRefunds: refundCount,
                    totalRefundAmount: Number(
                        totalRefundAmount.toFixed(2)
                    )
                },

                recentBookings
            }
        });

    } catch (error) {
        console.error("Admin Dashboard Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load admin dashboard"
        });
    }
};

// PROFESSIONAL COMMISSION REPORT
const getCommissionReport = async (req, res) => {
    try {
        const bookings = await Booking.find({
            status: "completed"
        })
            .populate("service", "name basePrice")
            .populate(professionalPopulation)
            .sort({ updatedAt: -1 })
            .lean();

        const report = {};

        let totalRevenue = 0;
        let totalPayout = 0;
        let totalCommission = 0;

        for (const booking of bookings) {
            const price = getBookingPrice(booking);

            const payout = price * 0.80;
            const commission = price * 0.20;

            totalRevenue += price;
            totalPayout += payout;
            totalCommission += commission;

            const professionalId =
                booking.professional?._id?.toString() || "unknown";

            if (!report[professionalId]) {
                report[professionalId] = {
                    professionalId,
                    professionalName:
                        booking.professional?.user?.name || "Unknown",
                    completedBookings: 0,
                    serviceRevenue: 0,
                    professionalEarnings: 0,
                    platformCommission: 0
                };
            }

            report[professionalId].completedBookings++;
            report[professionalId].serviceRevenue += price;
            report[professionalId].professionalEarnings += payout;
            report[professionalId].platformCommission += commission;
        }

        const professionals = Object.values(report).map(item => ({
            ...item,
            serviceRevenue: Number(item.serviceRevenue.toFixed(2)),
            professionalEarnings: Number(
                item.professionalEarnings.toFixed(2)
            ),
            platformCommission: Number(
                item.platformCommission.toFixed(2)
            )
        }));

        return res.status(200).json({
            success: true,

            summary: {
                completedBookings: bookings.length,
                totalServiceRevenue: Number(totalRevenue.toFixed(2)),
                totalProfessionalPayout: Number(totalPayout.toFixed(2)),
                totalPlatformCommission: Number(
                    totalCommission.toFixed(2)
                ),
                professionalShare: 80,
                platformShare: 20
            },

            professionals
        });

    } catch (error) {
        console.error("Commission Report Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to generate commission report"
        });
    }
};

module.exports = {
    getAdminDashboard,
    getCommissionReport
};
