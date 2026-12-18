import { test as base, expect } from '@playwright/test';
import { MoodleApiClient } from '../../api/moodle-api-client';
import { generateStudentToken } from '../../api/moodle-auth';
import { config } from '../../config/env.config';

type ApiFixtures = {
  studentToken: string;
  moodleApi: MoodleApiClient;
  adminMoodleApi: MoodleApiClient;
  enrolTeacher: (courseId: number) => Promise<void>;
};

export const test = base.extend<ApiFixtures>({

  // Student API token
  studentToken: async ({ request }, use) => {
    const token = await generateStudentToken(request);
    await use(token);
  },

  // Student API client
  moodleApi: async ({ request, studentToken }, use) => {
    const apiClient = new MoodleApiClient(
      request,
      config.apiUrl,
      studentToken
    );

    await use(apiClient);
  },

  // Admin API client
  adminMoodleApi: async ({ request }, use) => {
    const apiClient = new MoodleApiClient(
      request,
      config.apiUrl,
      config.adminToken
    );

    await use(apiClient);
  },

  // Automatically enrol Teacher into a course
  enrolTeacher: async ({ adminMoodleApi }, use) => {

    await use(async (courseId: number) => {

      const response = await adminMoodleApi.call(
        'enrol_manual_enrol_users',
        {
          'enrolments[0][roleid]': '3',
          'enrolments[0][userid]': '3',
          'enrolments[0][courseid]': String(courseId)
        }
      );

      console.log(
        `Teacher (ID: 3) enrolled successfully in Course ID: ${courseId}`,
        response
      );
    });
  }

});

export { expect };