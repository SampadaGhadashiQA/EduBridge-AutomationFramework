import { test, expect } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { config } from '../../config/env.config';

const mobileService = 'moodle_mobile_app';
let studentTokenInMemory: string | undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

async function postStudentToken(
    request: APIRequestContext,
    password: string
) {
    return request.post(config.tokenUrl, {
        form: {
            username: config.users.student,
            password,
            service: mobileService
        }
    });
}

test.describe.serial('Moodle token management API', () => {
    test('TC-API-01: Generate Student Token', async ({ request }) => {
        console.log('TC-API-01: Requesting a Student token from Moodle');
        const response = await postStudentToken(request, config.password);
        expect(
            response.ok(),
            `Moodle token endpoint returned HTTP ${response.status()}`
        ).toBe(true);

        const body: unknown = await response.json();
        if (!isRecord(body)) {
            throw new Error('Moodle returned an unexpected token response');
        }

        const serviceError = `${String(body.error ?? '')} ${String(body.errorcode ?? '')}`;
        if (
            /(?:service|moodle_mobile_app).{0,50}(?:unavailable|not available|not enabled)|(?:unavailable|not available|not enabled).{0,50}(?:service|moodle_mobile_app)/i.test(
                serviceError
            )
        ) {
            throw new Error(
                'The Moodle mobile service is unavailable; provisioning must enable moodle_mobile_app.'
            );
        }

        const token = body.token;
        if (typeof token !== 'string' || token.trim().length === 0) {
            throw new Error(
                'Moodle did not return a Student token; verify the configured credentials and that moodle_mobile_app is enabled.'
            );
        }

        studentTokenInMemory = token;
        console.log('TC-API-01: Student token received and retained in test memory (value suppressed)');
    });

    test('TC-API-02: Invalid Student Password', async ({ request }) => {
        console.log('TC-API-02: Verifying Moodle rejects an invalid Student password');
        const response = await postStudentToken(
            request,
            `${config.password}__invalid__TC_API_02`
        );
        expect(
            response.ok(),
            `Moodle token endpoint returned HTTP ${response.status()}`
        ).toBe(true);

        const body: unknown = await response.json();
        if (!isRecord(body)) {
            throw new Error('Moodle returned an unexpected authentication response');
        }

        expect(body.error).toBe('Invalid login, please try again');
        expect(body.errorcode).toBe('invalidlogin');
        expect(
            typeof body.token === 'string' && body.token.trim().length > 0
        ).toBe(false);
        expect(
            typeof studentTokenInMemory === 'string' &&
                studentTokenInMemory.trim().length > 0
        ).toBe(true);
        console.log('TC-API-02: Moodle returned the expected authentication error and no token');
    });

    test('TC-API-03: Admin Token Available from Provisioning', async ({ request }) => {
        const moodleResponse = await request.get(config.baseUrl);
        expect(
            moodleResponse.ok(),
            `Moodle base URL returned HTTP ${moodleResponse.status()}`
        ).toBe(true);

        expect(typeof config.adminToken).toBe('string');
        expect(config.adminToken.trim().length).toBeGreaterThan(0);
        console.log('TC-API-03: Provisioned Admin token is configured (value suppressed)');
    });
});
