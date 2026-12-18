import { test, expect } from '../../fixtures/auth/ui.fixture';
import { config } from '../../config/env.config';

const invalidLoginData = [
    {
        scenario: 'Valid username with invalid password',
        username: config.users.admin,
        password: 'WrongPassword123'
    },
    {
        scenario: 'Invalid username with valid password',
        username: 'unknownuser123',
        password: config.password
    },
    {
        scenario: 'Invalid username with Invalid password',
        username: 'unknownuser123',
        password: 'WrongPassword123'
    },
    {
        scenario: 'Empty username andpassword',
        username: '',
        password: ''
    }
];

test.describe('Negative Login Tests', () => {

    for (const data of invalidLoginData) {

        test(`should display error for ${data.scenario}`, async ({ loginPage }) => {

            await loginPage.open();
            await loginPage.isLoaded();

            await loginPage.login(data.username, data.password);

          //  await expect(loginPage.errorHeading).toBeVisible();

            await expect(loginPage.errorMessage).toBeVisible();
        });
    }
});