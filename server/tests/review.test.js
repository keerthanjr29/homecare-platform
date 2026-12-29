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

describe("HomeCare Review API Tests", () => {
    test("Customer can view their own reviews", async () => {
        const response = await request(BASE_URL)
            .get("/api/reviews/my")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(Array.isArray(response.body.reviews)).toBe(true);
    });

    test("Professional cannot access customer reviews", async () => {
        const response = await request(BASE_URL)
            .get("/api/reviews/my")
            .set("Authorization", `Bearer ${professionalToken}`);

        expect(response.status).toBe(403);
    });

    test("Admin cannot access customer review history", async () => {
        const response = await request(BASE_URL)
            .get("/api/reviews/my")
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.status).toBe(403);
    });

    test("Invalid booking ID is rejected", async () => {
        const response = await request(BASE_URL)
            .post("/api/reviews/invalid-id")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({ rating: 5, comment: "Good service" });

        expect(response.status).toBe(400);
    });

    test("Invalid rating is rejected", async () => {
        const response = await request(BASE_URL)
            .post("/api/reviews/507f1f77bcf86cd799439011")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({ rating: 6, comment: "Good service" });

        expect(response.status).toBe(400);
    });

    test("Nonexistent booking is rejected", async () => {
        const response = await request(BASE_URL)
            .post("/api/reviews/507f1f77bcf86cd799439011")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({ rating: 5, comment: "Good service" });

        expect([400, 404]).toContain(response.status);
    });

    test("Customer cannot review an incomplete booking", async () => {
        const response = await request(BASE_URL)
            .get("/api/bookings/my-bookings")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(200);

        const booking = response.body.bookings.find(
            item => item.status !== "completed"
        );

        if (!booking) return;

        const reviewResponse = await request(BASE_URL)
            .post(`/api/reviews/${booking._id}`)
            .set("Authorization", `Bearer ${customerToken}`)
            .send({ rating: 5, comment: "Testing incomplete booking" });

        expect(reviewResponse.status).toBe(400);
    });

    test("Customer cannot review a booking twice", async () => {
        const response = await request(BASE_URL)
            .get("/api/bookings/my-bookings")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.status).toBe(200);

        const booking = response.body.bookings.find(
            item => item.status === "completed"
        );

        if (!booking) return;

        const reviewResponse = await request(BASE_URL)
            .post(`/api/reviews/${booking._id}`)
            .set("Authorization", `Bearer ${customerToken}`)
            .send({ rating: 5, comment: "Duplicate review test" });

        expect(reviewResponse.status).toBe(409);
    });
});
