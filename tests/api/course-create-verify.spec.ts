import { test, expect } from '@playwright/test';
import { MoodleApiClient } from '../../api/moodle-api-client';
import { config } from '../../config/env.config';
import { generateUniqueName } from '../../utils/run-id';

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

test('TC-API-10: Create course and verify all submitted fields', async ({
    request
}) => {
    const api = new MoodleApiClient(request, config.apiUrl, config.adminToken);
    const fullname = generateUniqueName('EduBridge API Course');
    const shortname = generateUniqueName('EBAPI');
    const submittedCourse = {
        fullname,
        shortname,
        categoryid: 1,
        summary: 'Course created through Moodle Web Services API automation.',
        summaryformat: 1,
        visible: 1
    };

    console.log(`TC-API-10: Creating course "${fullname}"`);
    const createResponse = await api.call('core_course_create_courses', {
        'courses[0][fullname]': submittedCourse.fullname,
        'courses[0][shortname]': submittedCourse.shortname,
        'courses[0][categoryid]': String(submittedCourse.categoryid),
        'courses[0][summary]': submittedCourse.summary,
        'courses[0][summaryformat]': String(submittedCourse.summaryformat),
        'courses[0][visible]': String(submittedCourse.visible)
    });

    expect(Array.isArray(createResponse)).toBe(true);
    if (!Array.isArray(createResponse)) {
        throw new Error('Moodle course creation response must be an array');
    }
    expect(createResponse).toHaveLength(1);

    const createdCourse = createResponse[0];
    expect(isRecord(createdCourse)).toBe(true);
    if (!isRecord(createdCourse)) {
        throw new Error('Moodle course creation response did not contain a course object');
    }

    expect(typeof createdCourse.id).toBe('number');
    expect(Number.isFinite(createdCourse.id)).toBe(true);
    expect(createdCourse.id).toBeGreaterThan(0);
    expect(createdCourse.shortname).toBe(submittedCourse.shortname);

    const courseId = createdCourse.id;
    console.log(`TC-API-10: Course created with ID ${courseId}; retrieving by short name`);

    const lookupResponse = await api.call('core_course_get_courses_by_field', {
        field: 'shortname',
        value: submittedCourse.shortname
    });

    expect(isRecord(lookupResponse)).toBe(true);
    if (!isRecord(lookupResponse)) {
        throw new Error('Moodle course lookup response must be an object');
    }
    expect(Array.isArray(lookupResponse.courses)).toBe(true);
    if (!Array.isArray(lookupResponse.courses)) {
        throw new Error('Moodle course lookup response must contain a courses array');
    }
    expect(lookupResponse.courses).toHaveLength(1);

    const retrievedCourse = lookupResponse.courses[0];
    expect(isRecord(retrievedCourse)).toBe(true);
    if (!isRecord(retrievedCourse)) {
        throw new Error('Moodle course lookup response did not contain a course object');
    }

    expect(retrievedCourse.id).toBe(courseId);
    expect(retrievedCourse.fullname).toBe(submittedCourse.fullname);
    expect(retrievedCourse.shortname).toBe(submittedCourse.shortname);
    expect(retrievedCourse.categoryid).toBe(submittedCourse.categoryid);
    expect(retrievedCourse.summary).toBe(submittedCourse.summary);
    expect(retrievedCourse.summaryformat).toBe(submittedCourse.summaryformat);
    expect(retrievedCourse.visible).toBe(submittedCourse.visible);

    console.log(`TC-API-10: Verified all submitted fields for course ID ${courseId}`);
});
