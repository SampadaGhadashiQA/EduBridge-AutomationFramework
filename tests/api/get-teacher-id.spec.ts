import { test, expect } from '../../fixtures/auth/api.fixture';

test('Admin should retrieve Teacher user ID', async ({
  adminMoodleApi
}) => {

  const response = await adminMoodleApi.call(
    'core_user_get_users',
    {
      'criteria[0][key]': 'username',
      'criteria[0][value]': 'teacher'
    }
  );

  console.log('Teacher Details:', JSON.stringify(response, null, 2));

  const result = response as {
    users: Array<{
      id: number;
      username: string;
      firstname: string;
      lastname: string;
    }>;
  };

  expect(result.users.length).toBeGreaterThan(0);
  expect(result.users[0].username).toBe('teacher');

  console.log('Teacher User ID:', result.users[0].id);
});