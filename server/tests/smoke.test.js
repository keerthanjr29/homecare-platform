const BASE_URL = process.env.BASE_URL || "http://localhost:5000";

jest.setTimeout(20000);

describe("HomeCare API smoke tests", () => {
    test("Health endpoint should return 200", async () => {
        const response = await fetch(BASE_URL);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
    });

    test("Services endpoint should return active services", async () => {
        const response = await fetch(`${BASE_URL}/api/services`);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(Array.isArray(data.services)).toBe(true);
        expect(data.services.length).toBeGreaterThan(0);
    });

    test("Plans endpoint should return available plans", async () => {
        const response = await fetch(`${BASE_URL}/api/plans`);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(Array.isArray(data.plans)).toBe(true);
        expect(data.plans.length).toBeGreaterThan(0);
    });
});
