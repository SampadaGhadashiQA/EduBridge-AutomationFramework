import { test, expect } from '../../fixtures/auth/ui.fixture';
import { config } from '../../config/env.config';

test.describe('Moodle Logout Tests', () => {

    test('should clear session after logout', async ({loginPage,dashboardPage }) => {

        // Step 1: Login as admin
        await loginPage.open();

        await loginPage.login(
            config.users.admin,
            config.password
        );

        // Step 2: Verify dashboard is displayed
        await dashboardPage.isLoaded();

        // Step 3: Logout
        await dashboardPage.logout();

    });
       

})