const request = require("supertest");

const BASE_URL = process.env.BASE_URL || "http://localhost:5000";

let customerToken;
let professionalToken;
let adminToken;

async function login(email, password) {
    const response = await request(BASE_URL)
        .post("/api/auth/login")
        .send({ email, password });

    expect(response.status).toBe(200);
    return response.body.token;
}

beforeAll(async () => {
    customerToken = await login(
        process.env.CUSTOMER_EMAIL,
        process.env.CUSTOMER_PASSWORD
    );

    professionalToken = await login(
        process.env.PROFESSIONAL_EMAIL,
        process.env.PROFESSIONAL_PASSWORD
    );

    adminToken = await login(
        process.env.ADMIN_EMAIL,
        process.env.ADMIN_PASSWORD
    );
});

describe("HomeCare Dispute and Refund API Tests", () => {

    test("Customer can view their disputes", async () => {
        const response = await request(BASE_URL)
            .get("/api/disputes/my")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(Array.isArray(response.body.disputes)).toBe(true);
    });

    test("Professional can view assigned disputes", async () => {
        const response = await request(BASE_URL)
            .get("/api/disputes/professional")
            .set("Authorization", `Bearer ${professionalToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
    });

    test("Admin can view all disputes", async () => {
        const response = await request(BASE_URL)
            .get("/api/disputes/admin/all")
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(Array.isArray(response.body.disputes)).toBe(true);
    });

    test("Admin can view refund records", async () => {
        const response = await request(BASE_URL)
            .get("/api/disputes/admin/refunds")
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(Array.isArray(response.body.refunds)).toBe(true);
    });

    test("Invalid dispute status filter is rejected", async () => {
        const response = await request(BASE_URL)
            .get("/api/disputes/admin/all?status=invalid")
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.status).toBe(400);
    });

    test("Customer cannot access admin disputes", async () => {
        const response = await request(BASE_URL)
            .get("/api/disputes/admin/all")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(403);
    });

    test("Professional cannot access admin refunds", async () => {
        const response = await request(BASE_URL)
            .get("/api/disputes/admin/refunds")
            .set("Authorization", `Bearer ${professionalToken}`);

        expect(response.status).toBe(403);
    });

    test("Admin cannot access customer dispute history", async () => {
        const response = await request(BASE_URL)
            .get("/api/disputes/my")
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.status).toBe(403);
    });

    test("Dispute routes require authentication", async () => {
        const response = await request(BASE_URL)
            .get("/api/disputes/my");

        expect(response.status).toBe(401);
    });

    test("Invalid booking ID is rejected when creating a dispute", async () => {
        const response = await request(BASE_URL)
            .post("/api/disputes/invalid-id")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                reason: "poor_service",
                description: "Testing invalid booking ID"
            });

        expect(response.status).toBe(400);
    });

    test("Invalid dispute ID is rejected when responding", async () => {
        const response = await request(BASE_URL)
            .patch("/api/disputes/invalid-id/respond")
            .set("Authorization", `Bearer ${professionalToken}`)
            .send({
                response: "Testing invalid dispute ID"
            });

        expect(response.status).toBe(400);
    });

    test("Invalid dispute ID is rejected when resolving", async () => {
        const response = await request(BASE_URL)
            .patch("/api/disputes/admin/invalid-id/resolve")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                decision: "resolved",
                refundAmount: 0
            });

        expect(response.status).toBe(400);
    });

    test("Invalid admin decision is rejected", async () => {
        const response = await request(BASE_URL)
            .patch("/api/disputes/admin/507f1f77bcf86cd799439011/resolve")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                decision: "pending",
                refundAmount: 0
            });

        expect(response.status).toBe(400);
    });

});
