
const Professional = require("../models/Professional");

const requireApprovedProfessional = async (req, res, next) => {
    try {
        if (!req.user?.id || req.user.role !== "professional") {
            return res.status(403).json({
                success: false,
                message: "Professional access only"
            });
        }

        const professional = await Professional.findOne({
            user: req.user.id
        });

        if (!professional) {
            return res.status(404).json({
                success: false,
                message: "Professional profile not found"
            });
        }

        if (professional.verificationStatus !== "approved") {
            return res.status(403).json({
                success: false,
                message: professional.verificationStatus === "rejected"
                    ? "Your professional application was rejected"
                    : "Your account is awaiting admin approval"
            });
        }

        req.professional = professional;

        next();

    } catch (error) {
    return next(error);
}
};

module.exports = requireApprovedProfessional;
