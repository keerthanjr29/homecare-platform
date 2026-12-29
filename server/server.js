const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
require("dotenv").config();

const app = express();

app.set("trust proxy", 1);

// Security headers
app.use(helmet());

// CORS configuration
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

// Request body limits
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// General API rate limit
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many requests. Please try again later."
    }
});

// Authentication rate limit
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.AUTH_RATE_LIMIT) || 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many authentication attempts. Please try again later."
    }
});

app.use("/api", apiLimiter);

// Import routes
const authRoutes = require("./src/routes/authRoutes");
const professionalRoutes = require("./src/routes/professionalRoutes");
const adminRoutes = require("./src/routes/adminRoutes");
const serviceRoutes = require("./src/routes/serviceRoutes");
const planRoutes = require("./src/routes/planRoutes");
const subscriptionRoutes = require("./src/routes/subscriptionRoutes");
const bookingRoutes = require("./src/routes/bookingRoutes");
const reviewRoutes = require("./src/routes/reviewRoutes");
const notificationRoutes = require("./src/routes/notificationRoutes");
const disputeRoutes = require("./src/routes/disputeRoutes");

// Subscription maintenance
const runSubscriptionMaintenance =
    require("./src/utils/subscriptionMaintenance");

// Mount routes
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/professionals", professionalRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/plans", planRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/disputes", disputeRoutes);

// Health check
app.get("/", (req, res) => {
    return res.status(200).json({
        success: true,
        message: "HomeCare API is running!"
    });
});

// Unknown route handler
app.use((req, res) => {
    return res.status(404).json({
        success: false,
        message: "API route not found"
    });
});

// Global error handler
app.use((error, req, res, next) => {
    console.error("Server Error:", error.message);

    if (error.message === "Origin not allowed by CORS") {
        return res.status(403).json({
            success: false,
            message: "Origin not allowed"
        });
    }

    if (error.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            message: "Request payload is too large"
        });
    }

    return res.status(error.status || 500).json({
        success: false,
        message: error.status && error.status < 500
            ? error.message
            : "Internal server error"
    });
});

if (require.main === module) {
    // Server lifecycle
    let server = null;
    let maintenanceInterval = null;
    let maintenanceRunning = false;
    let isShuttingDown = false;
    
    // Prevent overlapping maintenance executions
    const executeSubscriptionMaintenance = async (source) => {
        if (maintenanceRunning || isShuttingDown) {
            console.log("Subscription maintenance skipped: another run is active.");
            return;
        }
    
        maintenanceRunning = true;
    
        try {
            console.log(`Subscription maintenance started (${source}).`);
            await runSubscriptionMaintenance();
            console.log("Subscription maintenance completed.");
        } catch (error) {
            console.error(
                `Subscription maintenance failed (${source}):`,
                error.message
            );
        } finally {
            maintenanceRunning = false;
        }
    };
    
    // Graceful shutdown
    const shutdown = async (reason, exitCode = 0) => {
        if (isShuttingDown) return;

        isShuttingDown = true;
        console.log(`\n${reason}. Shutting down HomeCare API...`);

        if (maintenanceInterval) {
            clearInterval(maintenanceInterval);
            maintenanceInterval = null;
        }

        const forceExitTimer = setTimeout(() => {
            console.error("Shutdown timeout. Forcing process exit.");

            if (server && server.listening) {
                server.closeAllConnections();
            }

            process.exit(exitCode);
        }, 10000);

        forceExitTimer.unref();

        try {
            if (server && server.listening) {
                await new Promise((resolve, reject) => {
                    server.close(error => {
                        if (error) return reject(error);
                        resolve();
                    });

                    server.closeIdleConnections();
                });
            }

            await mongoose.disconnect();
            clearTimeout(forceExitTimer);

            console.log("MongoDB disconnected successfully.");
            console.log("HomeCare API shutdown complete.");

            process.exit(exitCode);
        } catch (error) {
            console.error("Error during shutdown:", error.message);
            clearTimeout(forceExitTimer);
            process.exit(1);
        }
    };

    // Handle shutdown signals
    process.on("SIGINT", () => {
        shutdown("SIGINT received", 0);
    });
    
    process.on("SIGTERM", () => {
        shutdown("SIGTERM received", 0);
    });
    
    // Handle unexpected process errors
    process.on("unhandledRejection", error => {
        console.error("Unhandled Promise Rejection:", error);
        shutdown("Unhandled promise rejection", 1);
    });
    
    process.on("uncaughtException", error => {
        console.error("Uncaught Exception:", error);
        shutdown("Uncaught exception", 1);
    });
    
    // Start server
    const startServer = async () => {
        try {
            if (!process.env.MONGODB_URI) {
                throw new Error("MONGODB_URI is missing from environment variables");
            }

            await mongoose.connect(process.env.MONGODB_URI);
            console.log("MongoDB connected successfully!");

            const PORT = process.env.PORT || 5000;

            server = app.listen(PORT);

            // Wait until the operating system confirms the port is listening.
            await new Promise((resolve, reject) => {
                const onListening = () => {
                    server.off("error", onError);
                    resolve();
                };

                const onError = error => {
                    server.off("listening", onListening);
                    reject(error);
                };

                server.once("listening", onListening);
                server.once("error", onError);
            });

            console.log(`Server running on port ${PORT}`);

            // Handle errors occurring after the server starts.
            server.on("error", error => {
                console.error("HTTP server error:", error.message);
                shutdown("HTTP server error", 1);
            });

            // Start maintenance only after the server is listening.
            await executeSubscriptionMaintenance("startup");

            maintenanceInterval = setInterval(() => {
                executeSubscriptionMaintenance("scheduled");
            }, 24 * 60 * 60 * 1000);

            maintenanceInterval.unref();

        } catch (error) {
            console.error("Server startup failed:", error.message);

            if (maintenanceInterval) {
                clearInterval(maintenanceInterval);
                maintenanceInterval = null;
            }

            await mongoose.disconnect().catch(() => {});
            process.exit(1);
        }
    };

    startServer();
}

module.exports = app;
