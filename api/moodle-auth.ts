import { APIRequestContext } from '@playwright/test';
import { config } from '../config/env.config';

interface MoodleTokenResponse {
  token?: string;
  error?: string;
  errorcode?: string;
}

export async function generateStudentToken(
  request: APIRequestContext
): Promise<string> {

  const response = await request.post(config.tokenUrl, {
    form: {
      username: config.users.student,
      password: config.password,
      service: 'moodle_mobile_app',
    },
  });

  const data = await response.json() as MoodleTokenResponse;

  if (!response.ok() || !data.token) {
    throw new Error(
      `Moodle authentication failed: ${data.error ?? data.errorcode ?? 'Token not received'}`
    );
  }

  return data.token;
}