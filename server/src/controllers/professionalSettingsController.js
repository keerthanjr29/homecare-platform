
const updateAvailability = async (req, res) => {
    try {
        const { isAvailable } = req.body;

        if (typeof isAvailable !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isAvailable must be true or false"
            });
        }

        req.professional.isAvailable = isAvailable;
        await req.professional.save();

        return res.status(200).json({
            success: true,
            message: isAvailable
                ? "You are now available for bookings"
                : "You are now unavailable for bookings",
            isAvailable: req.professional.isAvailable
        });

    } catch (error) {
        console.error("Update Availability Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update availability"
        });
    }
};

module.exports = { updateAvailability };
