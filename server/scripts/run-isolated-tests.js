const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const { spawn } = require("child_process");

async function main() {
    let replicaSet;
    let httpServer;

    try {
        console.log("\nStarting temporary MongoDB replica set...");

        replicaSet = await MongoMemoryReplSet.create({
            replSet: { count: 1 }
        });

        process.env.MONGODB_URI = replicaSet.getUri();
        process.env.JWT_SECRET = "homecare-isolated-test-secret";
        process.env.AUTH_RATE_LIMIT = "1000";
        process.env.CLIENT_URL = "http://localhost:5173";

        await mongoose.connect(process.env.MONGODB_URI);

        console.log("Temporary database connected.");

        const User = require("../src/models/User");
        const Professional = require("../src/models/Professional");
        const Service = require("../src/models/Service");
        const Plan = require("../src/models/Plan");
        const Subscription = require("../src/models/Subscription");
        const Booking = require("../src/models/Booking");
        const Review = require("../src/models/Review");

        const password = "HomeCareTest@2026";
        const hashedPassword = await bcrypt.hash(password, 10);

        const customer = await User.create({
            name: "Test Customer",
            email: "customer@test.homecare",
            password: hashedPassword,
            phone: "9000000001",
            role: "customer"
        });

        const professionalUser = await User.create({
            name: "Test Professional",
            email: "professional@test.homecare",
            password: hashedPassword,
            phone: "9000000002",
            role: "professional"
        });

        await User.create({
            name: "Test Admin",
            email: "admin@test.homecare",
            password: hashedPassword,
            phone: "9000000003",
            role: "admin"
        });

        const professional = await Professional.create({
            user: professionalUser._id,
            serviceCategories: ["cleaning", "plumbing"],
            experience: 3,
            address: "Test Address",
            city: "Bengaluru",
            documents: [{
                documentType: "other",
                documentNumber: "TEST-DOC-001"
            }],
            verificationStatus: "approved",
            isAvailable: true
        });

        const service = await Service.create({
            name: "Test Home Cleaning",
            description: "Temporary service for automated testing.",
            category: "cleaning",
            basePrice: 999,
            duration: 120,
            isActive: true
        });

        const plans = await Plan.create([
            {
                name: "basic",
                description: "Temporary basic test plan.",
                price: 1499,
                durationDays: 30,
                features: ["Test feature"],
                serviceAllowances: { cleaning: 2 }
            },
            {
                name: "standard",
                description: "Temporary standard test plan.",
                price: 4999,
                durationDays: 90,
                features: ["Test feature"],
                serviceAllowances: { cleaning: 5 }
            },
            {
                name: "premium",
                description: "Temporary premium test plan.",
                price: 14999,
                durationDays: 365,
                features: ["Test feature"],
                serviceAllowances: { cleaning: 10 }
            }
        ]);

        const startDate = new Date();
        const endDate = new Date(startDate);
        endDate.setDate(endDate.getDate() + 30);

        const subscription = await Subscription.create({
            customer: customer._id,
            plan: plans[0]._id,
            planName: "basic",
            amountPaid: 1499,
            durationDays: 30,
            startDate,
            endDate,
            status: "active",
            serviceAllowances: { cleaning: 2 }
        });

        const completedBooking = await Booking.create({
            customer: customer._id,
            service: service._id,
            servicePrice: 999,
            serviceDuration: 120,
            subscription: subscription._id,
            professional: professional._id,
            scheduledAt: new Date(Date.now() - 86400000),
            address: "Test Customer Address",
            benefitKey: "cleaning",
            status: "completed"
        });

        await Booking.create({
            customer: customer._id,
            service: service._id,
            servicePrice: 999,
            serviceDuration: 120,
            subscription: subscription._id,
            professional: professional._id,
            scheduledAt: new Date(Date.now() + 86400000),
            address: "Test Customer Address",
            benefitKey: "cleaning",
            status: "pending"
        });

        await Review.create({
            booking: completedBooking._id,
            customer: customer._id,
            professional: professional._id,
            rating: 5,
            comment: "Temporary automated test review."
        });

        console.log("Temporary test accounts and fixtures created.");

        const app = require("../server");

        httpServer = await new Promise((resolve, reject) => {
            const server = app.listen(0, "127.0.0.1", () => resolve(server));
            server.once("error", reject);
        });

        const address = httpServer.address();
        const baseUrl = `http://127.0.0.1:${address.port}`;

        console.log(`Test API running at ${baseUrl}`);
        console.log("\nRunning all Jest suites...\n");

        const env = {
            ...process.env,
            BASE_URL: baseUrl,
            CUSTOMER_EMAIL: "customer@test.homecare",
            CUSTOMER_PASSWORD: password,
            PROFESSIONAL_EMAIL: "professional@test.homecare",
            PROFESSIONAL_PASSWORD: password,
            ADMIN_EMAIL: "admin@test.homecare",
            ADMIN_PASSWORD: password
        };

        const jestPath = require.resolve("jest/bin/jest");

        const exitCode = await new Promise((resolve, reject) => {
            const child = spawn(
                process.execPath,
                [jestPath, "--runInBand"],
                {
                    cwd: process.cwd(),
                    env,
                    stdio: "inherit"
                }
            );

            child.once("error", reject);
            child.once("exit", code => resolve(code ?? 1));
        });

        if (exitCode !== 0) {
            process.exitCode = exitCode;
        } else {
            console.log("\nAll Jest suites completed successfully.");
        }
    } catch (error) {
        console.error("\nIsolated test runner failed:", error);
        process.exitCode = 1;
    } finally {
        if (httpServer) {
            await new Promise(resolve => httpServer.close(resolve));
        }

        await mongoose.disconnect().catch(() => {});

        if (replicaSet) {
            await replicaSet.stop().catch(() => {});
        }

        console.log("\nTemporary test environment shut down.");
    }
}

main();
