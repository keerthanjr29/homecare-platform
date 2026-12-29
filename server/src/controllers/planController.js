
const Plan = require("../models/Plan");

// GET ALL ACTIVE PLANS (PUBLIC)
const getPlans = async (req, res) => {
    try {
        const plans = await Plan.find({ isActive: true })
            .sort({ price: 1 });

        return res.status(200).json({
            success: true,
            count: plans.length,
            plans
        });
    } catch (error) {
        console.error("Get Plans Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve plans"
        });
    }
};

// CREATE PLAN (ADMIN ONLY)
const createPlan = async (req, res) => {
    try {
        const {
            name,
            description,
            price,
            durationDays,
            features,
            serviceAllowances,
            emergencyDiscount,
            prioritySupport,
            dedicatedManager
        } = req.body;

        const allowedNames = ["basic", "standard", "premium"];

        if (
            typeof name !== "string" ||
            !allowedNames.includes(name.trim().toLowerCase()) ||
            typeof description !== "string" ||
            description.trim().length < 5 ||
            description.trim().length > 1000 ||
            typeof price !== "number" ||
            !Number.isFinite(price) ||
            price < 0 ||
            !Number.isInteger(durationDays) ||
            durationDays < 1 ||
            !Array.isArray(features) ||
            features.length === 0 ||
            features.length > 30 ||
            !serviceAllowances ||
            typeof serviceAllowances !== "object" ||
            Array.isArray(serviceAllowances)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid plan details"
            });
        }

        const normalizedName = name.trim().toLowerCase();

        const allowanceKeys = [
            "cleaning",
            "plumbing",
            "electrical",
            "acServicing",
            "applianceServicing"
        ];

        for (const key of allowanceKeys) {
            const value = serviceAllowances[key];

            if (
                value !== undefined &&
                (!Number.isInteger(value) || value < -1)
            ) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid service allowance: ${key}`
                });
            }
        }

        const normalizedFeatures = features.map(feature =>
            typeof feature === "string" ? feature.trim() : ""
        );

        if (
            normalizedFeatures.some(
                feature => !feature || feature.length > 200
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Each feature must contain 1 to 200 characters"
            });
        }

        if (
            emergencyDiscount !== undefined &&
            (
                typeof emergencyDiscount !== "number" ||
                !Number.isFinite(emergencyDiscount) ||
                emergencyDiscount < 0 ||
                emergencyDiscount > 100
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Emergency discount must be between 0 and 100"
            });
        }

        if (
            prioritySupport !== undefined &&
            typeof prioritySupport !== "boolean"
        ) {
            return res.status(400).json({
                success: false,
                message: "Priority support must be a boolean"
            });
        }

        if (
            dedicatedManager !== undefined &&
            typeof dedicatedManager !== "boolean"
        ) {
            return res.status(400).json({
                success: false,
                message: "Dedicated manager must be a boolean"
            });
        }

        const existingPlan = await Plan.findOne({
            name: normalizedName
        });

        if (existingPlan) {
            return res.status(409).json({
                success: false,
                message: "A plan with this name already exists"
            });
        }

        const plan = await Plan.create({
            name: normalizedName,
            description: description.trim(),
            price,
            durationDays,
            features: normalizedFeatures,
            serviceAllowances,
            emergencyDiscount,
            prioritySupport,
            dedicatedManager
        });

        return res.status(201).json({
            success: true,
            message: "Subscription plan created successfully",
            plan
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A plan with this name already exists"
            });
        }

        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Plan validation failed"
            });
        }

        console.error("Create Plan Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create subscription plan"
        });
    }
};


const updatePlan = async (req, res) => {
  try {
    const allowed = [
      "name", "description", "price", "durationDays", "features",
      "serviceAllowances", "emergencyDiscount", "prioritySupport",
      "dedicatedManager", "isActive"
    ];
    const updates = {};

    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({ success: false, message: "No valid fields provided" });
    }

    if (updates.name !== undefined) {
      updates.name = String(updates.name).trim().toLowerCase();
    }

    const plan = await Plan.findById(req.params.id);

    if (!plan) {
      return res.status(404).json({ success: false, message: "Plan not found" });
    }

    Object.assign(plan, updates);
    await plan.save();

    return res.status(200).json({
      success: true,
      message: "Subscription plan updated successfully",
      plan
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "A plan with this name already exists" });
    }

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ success: false, message: "Invalid plan details" });
    }

    console.error("Update Plan Error:", error);
    return res.status(500).json({ success: false, message: "Failed to update subscription plan" });
  }
};


const getAllPlansAdmin = async (req, res) => {
  try {
    const plans = await Plan.find().sort({ price: 1 });
    return res.status(200).json({ success: true, count: plans.length, plans });
  } catch (error) {
    console.error("Admin Get Plans Error:", error);
    return res.status(500).json({ success: false, message: "Failed to retrieve plans" });
  }
};

module.exports = {
    getAllPlansAdmin,
    updatePlan,
    getPlans,
    createPlan
};
