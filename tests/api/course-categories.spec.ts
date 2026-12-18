import { test, expect } from '../../fixtures/auth/api.fixture';

test.describe('Moodle Course Categories API', () => {

    test('Admin should retrieve available course categories', async ({
        adminMoodleApi
    }) => {

        const response = await adminMoodleApi.call(
            'core_course_get_categories'
        );

        console.log('Course Categories:', response);

        expect(Array.isArray(response)).toBeTruthy();
        expect((response as unknown[]).length).toBeGreaterThan(0);

    });

});