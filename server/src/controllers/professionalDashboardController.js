
const Professional = require("../models/Professional");
const Booking = require("../models/Booking");
const Review = require("../models/Review");

// Use the price saved when the booking was created.
// Fall back to the current service price for legacy records.
const getBookingPrice = (booking) => {
    return Number(
        booking.servicePrice ?? booking.service?.basePrice ?? 0
    );
};

const getProfessionalDashboard = async (req, res) => {
    try {
        const professional = req.professional;

        const [bookings, reviews] = await Promise.all([
            Booking.find({ professional: professional._id })
                .populate("service", "name category basePrice duration")
                .populate("customer", "name email phone")
                .sort({ createdAt: -1 }),

            Review.find({ professional: professional._id })
        ]);

        const completed = bookings.filter(
            booking => booking.status === "completed"
        );

        const earnings = completed.reduce((result, booking) => {
            const price = getBookingPrice(booking);

            result.serviceRevenue += price;
            result.professionalEarnings += price * 0.80;
            result.platformCommission += price * 0.20;

            return result;
        }, {
            serviceRevenue: 0,
            professionalEarnings: 0,
            platformCommission: 0
        });

        const averageRating = reviews.length
            ? Number((
                reviews.reduce((sum, review) => sum + review.rating, 0) /
                reviews.length
            ).toFixed(1))
            : 0;

        const count = status =>
            bookings.filter(booking => booking.status === status).length;

        return res.status(200).json({
            success: true,
            dashboard: {
                professional: {
                    name: req.user.name,
                    serviceCategories: professional.serviceCategories,
                    verificationStatus: professional.verificationStatus,
                    isAvailable: professional.isAvailable
                },
                statistics: {
                    totalBookings: bookings.length,
                    completedBookings: completed.length,
                    pendingBookings: count("pending"),
                    assignedBookings: count("assigned"),
                    acceptedBookings: count("accepted"),
                    totalReviews: reviews.length,
                    averageRating
                },
                earnings: {
                    serviceRevenue: Number(
                        earnings.serviceRevenue.toFixed(2)
                    ),
                    totalEarnings: Number(
                        earnings.professionalEarnings.toFixed(2)
                    ),
                    platformCommission: Number(
                        earnings.platformCommission.toFixed(2)
                    ),
                    payoutPercentage: 80,
                    commissionPercentage: 20
                },
                recentBookings: bookings.slice(0, 5)
            }
        });

    } catch (error) {
        console.error("Professional Dashboard Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load professional dashboard"
        });
    }
};

// Detailed professional earnings history
const getProfessionalEarnings = async (req, res) => {
    try {
        const professional = req.professional;

        const bookings = await Booking.find({
            professional: professional._id,
            status: "completed"
        })
            .populate("service", "name basePrice")
            .populate("customer", "name")
            .sort({ updatedAt: -1 });

        const earnings = bookings.map(booking => {
            const price = getBookingPrice(booking);

            return {
                bookingId: booking._id,
                service: booking.service?.name || "Service",
                customer: booking.customer?.name || "Customer",
                servicePrice: price,
                professionalEarnings: Number(
                    (price * 0.80).toFixed(2)
                ),
                platformCommission: Number(
                    (price * 0.20).toFixed(2)
                ),
                completedAt: booking.updatedAt
            };
        });

        const totalServiceRevenue = earnings.reduce(
            (sum, item) => sum + item.servicePrice,
            0
        );

        const totalEarnings = earnings.reduce(
            (sum, item) => sum + item.professionalEarnings,
            0
        );

        const totalCommission = earnings.reduce(
            (sum, item) => sum + item.platformCommission,
            0
        );

        return res.status(200).json({
            success: true,
            summary: {
                completedBookings: earnings.length,
                totalServiceRevenue: Number(
                    totalServiceRevenue.toFixed(2)
                ),
                totalEarnings: Number(totalEarnings.toFixed(2)),
                totalCommission: Number(totalCommission.toFixed(2))
            },
            earnings
        });

    } catch (error) {
        console.error("Professional Earnings Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve earnings"
        });
    }
};

module.exports = {
    getProfessionalDashboard,
    getProfessionalEarnings
};
