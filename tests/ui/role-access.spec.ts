import { test, expect } from '../../fixtures/auth/ui.fixture';
import { config } from '../../config/env.config';

// Restricted pages that a student should not access
const restrictedPages = [
    {
        name: 'Course Editing',
        url: '/course/edit.php?id=2',
        expectedMessage: /you do not currently have permissions/i
    },
    {
        name: 'Site Administration',
        url: '/admin/search.php',
        expectedMessage: /access denied/i
    }
];

test.describe('Moodle Role-Based Access Tests', () => {

    for (const restrictedPage of restrictedPages) {

        test(`Student should not access ${restrictedPage.name}`, async ({page,loginPage }) => {

            // Step 1: Login as student
            await loginPage.open();
            await loginPage.login(config.users.student,config.password );

            // Step 2: Verify student dashboard
            await expect(page).toHaveURL(/\/my\/?$/);

            // Step 3: Navigate directly to restricted page
            await page.goto(restrictedPage.url);

            // Step 4: Verify permission error
            await expect(
                page.getByText(restrictedPage.expectedMessage)).toBeVisible();

            // Step 5: Verify course editing page is not displayed
            await expect(
                page.getByRole('heading', {
                    name: /edit course settings/i
                })
            ).not.toBeVisible();

        });
    }
});