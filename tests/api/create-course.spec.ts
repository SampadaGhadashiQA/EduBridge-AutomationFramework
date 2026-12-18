import { test, expect } from '../../fixtures/auth/api.fixture';
import { generateUniqueName } from '../../utils/run-id';

test.describe('Moodle Course Creation API', () => {

  test('Admin creates course and automatically enrols Teacher', async ({
    adminMoodleApi,
    enrolTeacher
  }) => {

    // Step 1: Generate unique course details
    const fullName = generateUniqueName('EduBridge Course');
    const shortName = generateUniqueName('EB');

    // Step 2: Create course using API
    const createResponse = await adminMoodleApi.call(
      'core_course_create_courses',
      {
        'courses[0][fullname]': fullName,
        'courses[0][shortname]': shortName,
        'courses[0][categoryid]': '1',
        'courses[0][summary]': 'Course created through EduBridge automation API',
        'courses[0][visible]': '1'
      }
    );

    console.log('Create Response:', createResponse);

    expect(Array.isArray(createResponse)).toBeTruthy();

    const createdCourse = (createResponse as Array<{
      id: number;
      shortname: string;
    }>)[0];

    expect(createdCourse.id).toBeGreaterThan(0);
    expect(createdCourse.shortname).toBe(shortName);

    // Step 3: Automatically enrol Teacher
    await enrolTeacher(createdCourse.id);

    // Step 4: Verify created course
    const courseResponse = await adminMoodleApi.call(
      'core_course_get_courses_by_field',
      {
        field: 'id',
        value: String(createdCourse.id)
      }
    );

    const result = courseResponse as {
      courses: Array<{
        id: number;
        fullname: string;
        shortname: string;
        categoryid: number;
      }>;
    };

    expect(result.courses.length).toBe(1);

    const course = result.courses[0];

    expect(course.fullname).toBe(fullName);
    expect(course.shortname).toBe(shortName);
    expect(course.categoryid).toBe(1);

    console.log('Course created and Teacher enrolment API executed successfully.');
  });

});