
const Service = require("../models/Service");

const getServices = async (req, res) => {
    try {
        const services = await Service.find({ isActive: true })
            .sort({ category: 1, name: 1 });

        return res.status(200).json({
            success: true,
            count: services.length,
            services
        });

    } catch (error) {
        console.error("Get Services Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve services"
        });
    }
};

const createService = async (req, res) => {
    try {
        const {
            name,
            description,
            category,
            basePrice,
            duration
        } = req.body;

        if (
            typeof name !== "string" ||
            typeof description !== "string" ||
            typeof category !== "string" ||
            typeof basePrice !== "number" ||
            typeof duration !== "number"
        ) {
            return res.status(400).json({
                success: false,
                message: "All service fields must have valid types"
            });
        }

        const normalizedName = name.trim();
        const normalizedDescription = description.trim();

        if (
            normalizedName.length < 2 ||
            normalizedName.length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Service name must contain 2 to 100 characters"
            });
        }

        if (
            !normalizedDescription ||
            normalizedDescription.length > 1000
        ) {
            return res.status(400).json({
                success: false,
                message: "Description must contain 1 to 1000 characters"
            });
        }

        const allowedCategories = [
            "cleaning",
            "plumbing",
            "electrical",
            "ac-repair",
            "appliance-repair"
        ];

        if (!allowedCategories.includes(category)) {
            return res.status(400).json({
                success: false,
                message: "Invalid service category"
            });
        }

        if (
            !Number.isFinite(basePrice) ||
            basePrice < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Base price must be a valid non-negative number"
            });
        }

        if (
            !Number.isInteger(duration) ||
            duration < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Duration must be a positive whole number of minutes"
            });
        }

        const service = await Service.create({
            name: normalizedName,
            description: normalizedDescription,
            category,
            basePrice,
            duration
        });

        return res.status(201).json({
            success: true,
            message: "Service created successfully",
            service
        });

    } catch (error) {
        console.error("Create Service Error:", error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Service validation failed"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create service"
        });
    }
};


const updateService = async (req, res) => {
  try {
    const allowed = ["name", "description", "category", "basePrice", "duration", "isActive"];
    const updates = {};

    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({ success: false, message: "No valid fields provided" });
    }

    const service = await Service.findById(req.params.id);

    if (!service) {
      return res.status(404).json({ success: false, message: "Service not found" });
    }

    Object.assign(service, updates);
    await service.save();

    return res.status(200).json({
      success: true,
      message: "Service updated successfully",
      service
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ success: false, message: "Invalid service details" });
    }

    console.error("Update Service Error:", error);
    return res.status(500).json({ success: false, message: "Failed to update service" });
  }
};


const getAllServicesAdmin = async (req, res) => {
  try {
    const services = await Service.find().sort({ category: 1, name: 1 });
    return res.status(200).json({ success: true, count: services.length, services });
  } catch (error) {
    console.error("Admin Get Services Error:", error);
    return res.status(500).json({ success: false, message: "Failed to retrieve services" });
  }
};

module.exports = {
    getAllServicesAdmin,
    updateService,
    getServices,
    createService
};
