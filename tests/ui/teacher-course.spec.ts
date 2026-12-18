import { test, expect } from '@playwright/test';
import { MoodleApiClient } from '../../api/moodle-api-client';
import { config } from '../../config/env.config';
import { generateUniqueName } from '../../utils/run-id';

type CreatedCourse = {
    id: number;
    fullname: string;
    shortname: string;
};

test('TC 5: Teacher should view API-created course with correct details', async ({
    page,
    request
}) => {

    // STEP 1: Admin API Client
    const adminApi = new MoodleApiClient(
        request,
        config.apiUrl,
        config.adminToken
    );

    // STEP 2: Generate Unique Course Details
    const fullName = generateUniqueName('EduBridge Course');
    const shortName = generateUniqueName('EB');

    // STEP 3: Create Course Through API
    const createdCourseResponse = await adminApi.call(
        'core_course_create_courses',
        {
            'courses[0][fullname]': fullName,
            'courses[0][shortname]': shortName,
            'courses[0][categoryid]': '1',
            'courses[0][visible]': '1'
        }
    );

    const courses = createdCourseResponse as CreatedCourse[];

    if (!Array.isArray(courses) || !courses[0]?.id) {
        throw new Error(
            `Course creation failed: ${JSON.stringify(createdCourseResponse)}`
        );
    }

    const courseId = Number(courses[0].id);

    console.log('Created Course:', {
        courseId,
        fullName,
        shortName,
        categoryId: 1
    });

    // STEP 4: Enrol Teacher Through API
    await adminApi.call('enrol_manual_enrol_users', {
        'enrolments[0][roleid]': '3',
        'enrolments[0][userid]': '3',
        'enrolments[0][courseid]': String(courseId)
    });

    console.log('Teacher enrolled in course:', courseId);

    // STEP 5: Teacher Login
    await page.goto(`${config.baseUrl}/login/index.php`);
   

    await page.locator('#username').fill(config.users.teacher);
    await page.locator('#password').fill(config.password);

    await page.getByRole('button', {
        name: 'Log in',
        exact: true
    }).click();

    // STEP 6: Open My Courses
    await page.goto(`${config.baseUrl}/my/courses.php`);

    // STEP 7: Verify Course Card
    const courseCard = page.locator(
        `[data-region="course-content"][data-course-id="${courseId}"]`
    );

    await expect(courseCard).toBeVisible({
        timeout: 20000
    });

    // STEP 8: Verify Course Name
    const courseName = courseCard.locator('a.coursename');

    await expect(courseName).toContainText(fullName);

    console.log('Course Name verified:', fullName);

    // STEP 9: Verify Category on Course Card
    const category = courseCard.locator('.categoryname');

    await expect(category).toHaveText('Miscellaneous');

    console.log('Category verified: Miscellaneous');

    // STEP 10: Open Course
    await courseName.click();

    await expect(
        page.locator('#page-header h1')
    ).toHaveText(fullName);

    // STEP 11: Open Course Edit Settings
    await page.goto(
        `${config.baseUrl}/course/edit.php?id=${courseId}`
    );

    // STEP 12: Verify Full Name
    const fullNameField = page.locator('#id_fullname');

    await expect(fullNameField).toHaveValue(fullName);

    console.log('Full Name verified:', fullName);

    // STEP 13: Verify Short Name
    const shortNameField = page.locator('#id_shortname');

    await expect(shortNameField).toHaveValue(shortName);

    console.log('Short Name verified:', shortName);

    // STEP 14: Verify Category ID
    const categorySelect = page.locator('#id_category');

    await expect(categorySelect).toHaveValue('1');

    console.log('Category ID verified: 1');

    // STEP 15: Verify Visible Category Name
    const categoryName = page.locator(
        '#fitem_id_category .form-autocomplete-selection'
    );

    await expect(categoryName).toContainText('Miscellaneous');

    console.log('Category Name verified: Miscellaneous');

    // STEP 16: Screenshot
    await page.screenshot({
        path: `screenshots/TC5-course-${courseId}.png`,
        fullPage: true
    });

    console.log('TC5 completed successfully');
});