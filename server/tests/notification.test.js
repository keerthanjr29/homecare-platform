jest.setTimeout(20000);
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

describe("HomeCare Notification API Tests", () => {

    test("Customer can view their notifications", async () => {
        const response = await request(BASE_URL)
            .get("/api/notifications/my")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(Array.isArray(response.body.notifications)).toBe(true);
        expect(response.body).toHaveProperty("unreadCount");
    });

    test("Professional can view their own notifications", async () => {
        const response = await request(BASE_URL)
            .get("/api/notifications/my")
            .set("Authorization", `Bearer ${professionalToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
    });

    test("Admin can view their own notifications", async () => {
        const response = await request(BASE_URL)
            .get("/api/notifications/my")
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
    });

    test("Notifications require authentication", async () => {
        const response = await request(BASE_URL)
            .get("/api/notifications/my");

        expect(response.status).toBe(401);
    });

    test("Invalid page number is rejected", async () => {
        const response = await request(BASE_URL)
            .get("/api/notifications/my?page=0")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(400);
    });

    test("Invalid notification limit is rejected", async () => {
        const response = await request(BASE_URL)
            .get("/api/notifications/my?limit=101")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(400);
    });

    test("Pagination returns the requested page and limit", async () => {
        const response = await request(BASE_URL)
            .get("/api/notifications/my?page=1&limit=2")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(200);
        expect(response.body.page).toBe(1);
        expect(response.body.limit).toBe(2);
        expect(response.body.count).toBeLessThanOrEqual(2);
    });

    test("Invalid notification ID is rejected", async () => {
        const response = await request(BASE_URL)
            .patch("/api/notifications/invalid-id/read")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(400);
    });

    test("Nonexistent notification ID returns 404", async () => {
        const response = await request(BASE_URL)
            .patch("/api/notifications/507f1f77bcf86cd799439011/read")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(404);
    });

});

