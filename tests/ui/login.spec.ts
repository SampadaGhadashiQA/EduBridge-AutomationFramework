import { test, expect } from '../../fixtures/auth/ui.fixture';
import { config } from '../../config/env.config';

test.describe('Moodle Login Tests', async () => {

    test('should login successfully with admin credentials', async ({ loginPage, page }) => {

        await loginPage.open();
        await loginPage.isLoaded();

        await loginPage.login(
            config.users.admin,
            config.password
        );

        await expect(page).toHaveURL(/my/);
    });

    
});