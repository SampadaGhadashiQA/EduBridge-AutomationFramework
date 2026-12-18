import { test, expect } from '@playwright/test';
import {
    MoodleApiClient,
    MoodleApiError
} from '../../api/moodle-api-client';
import { config } from '../../config/env.config';
import { generateUniqueName } from '../../utils/run-id';

// Moodle 5.3 core schema defines course.fullname as char(1333).
const courseFullnameMaxLength = 1333;

interface CreatedCourse {
    id: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function getCreatedCourse(response: unknown, expectedShortname: string): CreatedCourse {
    expect(Array.isArray(response)).toBe(true);
    if (!Array.isArray(response)) {
        throw new Error('Moodle course creation response must be an array');
    }

    expect(response).toHaveLength(1);
    const course = response[0];
    expect(isRecord(course)).toBe(true);
    if (!isRecord(course)) {
        throw new Error('Moodle course creation response did not contain a course object');
    }

    if (typeof course.id !== 'number' || !Number.isFinite(course.id)) {
        throw new Error('Moodle course creation response did not contain a numeric course ID');
    }
    expect(course.id).toBeGreaterThan(0);
    expect(course.shortname).toBe(expectedShortname);

    return { id: course.id };
}

async function getCourseByShortname(
    api: MoodleApiClient,
    shortname: string
): Promise<Record<string, unknown>> {
    const response = await api.call('core_course_get_courses_by_field', {
        field: 'shortname',
        value: shortname
    });

    expect(isRecord(response)).toBe(true);
    if (!isRecord(response) || !Array.isArray(response.courses)) {
        throw new Error('Moodle course lookup response must contain a courses array');
    }

    expect(response.courses).toHaveLength(1);
    const course = response.courses[0];
    expect(isRecord(course)).toBe(true);
    if (!isRecord(course)) {
        throw new Error('Moodle course lookup did not return a course object');
    }
    return course;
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

function courseParameters(course: {
    fullname: string;
    shortname: string;
    summary: string;
}) {
    return {
        'courses[0][fullname]': course.fullname,
        'courses[0][shortname]': course.shortname,
        'courses[0][categoryid]': '1',
        'courses[0][summary]': course.summary,
        'courses[0][summaryformat]': '1',
        'courses[0][visible]': '1'
    };
}

test.describe('Moodle course validation API', () => {
    test('TC-API-11: Duplicate Course Short Name', async ({ request }) => {
        const api = new MoodleApiClient(request, config.apiUrl, config.adminToken);
        const shortname = generateUniqueName('EBAPI-DUP');
        const original = {
            fullname: generateUniqueName('EduBridge Original Course'),
            shortname,
            summary: 'Original course for duplicate short-name validation.'
        };
        const duplicate = {
            fullname: generateUniqueName('EduBridge Duplicate Course'),
            shortname,
            summary: 'Second course using an existing short name.'
        };

        const createResponse = await api.call(
            'core_course_create_courses',
            courseParameters(original)
        );
        const createdCourse = getCreatedCourse(createResponse, shortname);

        const duplicateError = await captureMoodleApiError(() =>
            api.call('core_course_create_courses', courseParameters(duplicate))
        );
        const errorBody = getErrorResponseBody(duplicateError);

        expect(duplicateError.httpStatus).toBe(200);
        expect(duplicateError.errorcode).toBe('shortnametaken');
        expect(typeof errorBody.errorcode).toBe('string');
        expect(errorBody.errorcode).toBe(duplicateError.errorcode);
        expect(typeof errorBody.message).toBe('string');
        expect(errorBody.message).toBe(duplicateError.message);
        expect(duplicateError.message).toBe(
            `Short name is already used for another course (${shortname})`
        );
        console.log(
            `TC-API-11: Moodle rejected duplicate short name (${duplicateError.errorcode}): ${duplicateError.message}`
        );

        const retrievedCourse = await getCourseByShortname(api, shortname);
        expect(retrievedCourse.id).toBe(createdCourse.id);
        expect(retrievedCourse.fullname).toBe(original.fullname);
        expect(retrievedCourse.shortname).toBe(original.shortname);
        expect(retrievedCourse.categoryid).toBe(1);
        expect(retrievedCourse.summary).toBe(original.summary);
        expect(retrievedCourse.summaryformat).toBe(1);
        expect(retrievedCourse.visible).toBe(1);
    });

    test('TC-API-12: Course Full Name at Maximum Length', async ({ request }) => {
        const api = new MoodleApiClient(request, config.apiUrl, config.adminToken);
        const prefix = generateUniqueName('EduBridge Max Length');
        const fullname =
            prefix + 'X'.repeat(courseFullnameMaxLength - prefix.length);
        const course = {
            fullname,
            shortname: generateUniqueName('EBAPI-MAX'),
            summary: 'Course at Moodle 5.3 maximum fullname length.'
        };

        expect(fullname).toHaveLength(courseFullnameMaxLength);
        const createResponse = await api.call(
            'core_course_create_courses',
            courseParameters(course)
        );
        const createdCourse = getCreatedCourse(createResponse, course.shortname);
        const retrievedCourse = await getCourseByShortname(api, course.shortname);

        expect(retrievedCourse.id).toBe(createdCourse.id);
        expect(retrievedCourse.fullname).toBe(fullname);
        expect(retrievedCourse.fullname).toHaveLength(courseFullnameMaxLength);
        expect(retrievedCourse.shortname).toBe(course.shortname);

        console.log(
            `TC-API-12: Moodle accepted and returned a ${courseFullnameMaxLength}-character course fullname`
        );
    });
});
