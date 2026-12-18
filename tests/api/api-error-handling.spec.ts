import { test, expect } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { MoodleApiClient, MoodleApiError } from '../../api/moodle-api-client';
import { generateStudentToken } from '../../api/moodle-auth';
import { config } from '../../config/env.config';

const knownMoodleFunctions = [
    'core_course_create_courses',
    'core_course_get_courses_by_field',
    'core_course_get_categories',
    'enrol_manual_enrol_users',
    'core_user_get_users',
    'core_enrol_get_enrolled_users'
];

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function parseSiteInfoFunctions(response: unknown): string[] {
    if (!isRecord(response) || !Array.isArray(response.functions)) {
        throw new Error('Moodle site-info response did not contain a functions array');
    }

    return response.functions.map((entry, index) => {
        if (!isRecord(entry) || typeof entry.name !== 'string' || !entry.name.trim()) {
            throw new Error(
                `Moodle site-info functions[${index}].name must be a non-empty string`
            );
        }
        return entry.name;
    });
}

async function captureMoodleApiError(
    action: () => Promise<unknown>
): Promise<MoodleApiError> {
    try {
        await action();
    } catch (error) {
        if (error instanceof MoodleApiError) {
            return error;
        }
        throw new Error(
            `Expected MoodleApiError, received ${error instanceof Error ? error.name : typeof error}`
        );
    }

    throw new Error('Expected MoodleApiError, but the Moodle API call succeeded');
}

function getErrorResponseBody(error: MoodleApiError): Record<string, unknown> {
    if (!isRecord(error.responseBody)) {
        throw new Error('MoodleApiError did not retain an object response body');
    }
    return error.responseBody;
}

test.describe('Moodle API error handling', () => {
    test('TC-API-08: Invalid Token Error', async ({ request }) => {
        const invalidToken = 'invalid-token-for-api-error-test';
        const client = new MoodleApiClient(request, config.apiUrl, invalidToken);
        const error = await captureMoodleApiError(() =>
            client.call('core_webservice_get_site_info')
        );
        const responseBody = getErrorResponseBody(error);

        expect(error.httpStatus).toBe(200);
        expect(error.errorcode).toBe('invalidtoken');
        expect(error.message.trim().length).toBeGreaterThan(0);
        expect(responseBody.errorcode).toBe('invalidtoken');
        expect(responseBody.message).toBe(error.message);
    });

    test('TC-API-09: Function Not Available in Service', async ({ request }) => {
        const studentToken = await generateStudentToken(request);
        const client = new MoodleApiClient(request, config.apiUrl, studentToken);
        const siteInfo = await client.call('core_webservice_get_site_info');
        const allowedFunctions = new Set(parseSiteInfoFunctions(siteInfo));
        const unavailableFunction = knownMoodleFunctions.find(
            (functionName) => !allowedFunctions.has(functionName)
        );

        expect(
            unavailableFunction,
            'The Student token unexpectedly has every candidate function enabled; select a valid function excluded from its service.'
        ).toBeDefined();
        if (!unavailableFunction) {
            throw new Error('No known Moodle function is excluded from the Student service');
        }

        const error = await captureMoodleApiError(() =>
            client.call(unavailableFunction)
        );
        const responseBody = getErrorResponseBody(error);

        expect(error.httpStatus).toBe(200);
        expect(typeof responseBody.errorcode).toBe('string');
        expect(error.errorcode).toBe(responseBody.errorcode);
        expect(error.message).toBe(responseBody.message);
        expect(error.errorcode).toBe('accessexception');
    });
});
