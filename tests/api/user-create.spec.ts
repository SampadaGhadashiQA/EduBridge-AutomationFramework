import { test, expect } from '@playwright/test';
import {
    MoodleApiClient,
    MoodleApiError
} from '../../api/moodle-api-client';
import { config } from '../../config/env.config';
import { generateUniqueName } from '../../utils/run-id';

interface CreatedUser {
    id: number;
    username: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function getCreatedUser(response: unknown, expectedUsername: string): CreatedUser {
    expect(Array.isArray(response)).toBe(true);
    if (!Array.isArray(response)) {
        throw new Error('Moodle user creation response must be an array');
    }

    expect(response).toHaveLength(1);
    const user = response[0];
    expect(isRecord(user)).toBe(true);
    if (!isRecord(user)) {
        throw new Error('Moodle user creation response did not contain a user object');
    }

    if (typeof user.id !== 'number' || !Number.isFinite(user.id)) {
        throw new Error('Moodle user creation response did not contain a numeric user ID');
    }
    expect(user.id).toBeGreaterThan(0);
    expect(user.username).toBe(expectedUsername);

    return { id: user.id, username: expectedUsername };
}

async function getUsersByUsername(
    api: MoodleApiClient,
    username: string
): Promise<Record<string, unknown>[]> {
    const response = await api.call('core_user_get_users', {
        'criteria[0][key]': 'username',
        'criteria[0][value]': username
    });

    if (!isRecord(response) || !Array.isArray(response.users)) {
        throw new Error('Moodle user lookup response must contain a users array');
    }
    return response.users.map((user, index) => {
        if (!isRecord(user)) {
            throw new Error(`Moodle user lookup users[${index}] must be an object`);
        }
        return user;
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

function userParameters(user: {
    username: string;
    password: string;
    firstname: string;
    lastname: string;
    email: string;
}) {
    return {
        'users[0][username]': user.username,
        'users[0][password]': user.password,
        'users[0][firstname]': user.firstname,
        'users[0][lastname]': user.lastname,
        'users[0][email]': user.email
    };
}

function generateRunId(): string {
    return generateUniqueName('run').replace(/^run-/, '');
}

function getUserTestData(runId: string) {
    const username = `eb_student_${runId}`;
    return {
        username,
        email: `${username}@example.com`,
        firstname: 'EduBridge',
        lastname: `API_${runId}`
    };
}

test.describe('Moodle user creation API', () => {
    test('TC-API-14: Create User with Unique Run ID', async ({ request }) => {
        const api = new MoodleApiClient(request, config.apiUrl, config.adminToken);
        const runId = generateRunId();
        const user = getUserTestData(runId);
        // Confirmed on the live sandbox: policy is enabled, with length 8 and
        // at least one digit, lowercase, uppercase, and non-alphanumeric character.
        const password = `Aa1!${runId}`;

        const createResponse = await api.call(
            'core_user_create_users',
            userParameters({ ...user, password })
        );
        const createdUser = getCreatedUser(createResponse, user.username);

        const matchingUsers = await getUsersByUsername(api, user.username);
        expect(matchingUsers).toHaveLength(1);
        const retrievedUser = matchingUsers[0];

        expect(retrievedUser.id).toBe(createdUser.id);
        expect(retrievedUser.username).toBe(user.username);
        expect(retrievedUser.firstname).toBe(user.firstname);
        expect(retrievedUser.lastname).toBe(user.lastname);
        expect(retrievedUser.email).toBe(user.email);

        console.log(`TC-API-14: Created and verified user "${user.username}"`);
    });

    test('TC-API-15: Reject User with Password Violating Site Policy', async ({
        request
    }) => {
        const api = new MoodleApiClient(request, config.apiUrl, config.adminToken);
        const runId = generateRunId();
        const user = getUserTestData(runId);
        const invalidPassword = `INVALID1!${runId.toUpperCase()}`;

        expect(invalidPassword.length).toBeGreaterThanOrEqual(8);
        expect(invalidPassword).not.toMatch(/[a-z]/);

        const error = await captureMoodleApiError(() =>
            api.call(
                'core_user_create_users',
                userParameters({ ...user, password: invalidPassword })
            )
        );
        const errorBody = getErrorResponseBody(error);

        expect(error.httpStatus).toBe(200);
        expect(typeof errorBody.errorcode).toBe('string');
        expect(error.errorcode).toBe(errorBody.errorcode);
        expect(typeof errorBody.message).toBe('string');
        expect(error.message).toBe(errorBody.message);
        expect(error.message.trim().length).toBeGreaterThan(0);
        expect(error.message.toLowerCase()).toContain('password');
        console.log(`TC-API-15: Moodle rejected the password (${error.errorcode})`);

        const matchingUsers = await getUsersByUsername(api, user.username);
        expect(matchingUsers).toHaveLength(0);
    });
});
