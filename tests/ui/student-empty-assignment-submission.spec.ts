import * as path from 'path';
import { test, expect } from '../../fixtures/auth/ui.fixture';
import { config } from '../../config/env.config';

test('TC 10: Moodle blocks an empty online-text submission', async ({
    page,
    loginPage
}) => {
    test.setTimeout(120_000);

    console.log('TC10: Logging in as the configured Student');
    await loginPage.open();
    await loginPage.isLoaded();
    await loginPage.login(config.users.student, config.password);
    await expect(page).toHaveURL(/\/my\/?$/);
    await expect(page.getByRole('button', { name: 'User menu' })).toBeVisible();

    console.log('TC10: Opening My Courses and selecting the assessment course');
    await page.goto(`${config.baseUrl}/my/courses.php`, {
        waitUntil: 'domcontentloaded'
    });

    const courseLink = page
        .getByRole('region', { name: 'Course overview' })
        .locator('a[href*="/course/view.php?id="]')
        .first();
    await expect(courseLink).toBeVisible({ timeout: 20_000 });

    const courseHref = await courseLink.getAttribute('href');
    if (!courseHref) {
        throw new Error('The selected Student course link did not expose a course URL');
    }

    const courseName = (await courseLink.innerText()).trim();
    await page.goto(new URL(courseHref, config.baseUrl).toString(), {
        waitUntil: 'domcontentloaded'
    });
    await expect(page.getByRole('heading', { name: courseName, exact: true })).toBeVisible();
    console.log(`TC10: Opened enrolled course "${courseName}"`);

    const assignmentLink = page
        .getByRole('link', { name: /^EduBridge Assignment-/ })
        .last();
    await expect(assignmentLink).toBeVisible({ timeout: 20_000 });

    const assignmentName = (await assignmentLink.innerText()).trim();
    console.log(`TC10: Opening fresh TC6 assignment "${assignmentName}"`);
    await assignmentLink.click();
    await expect(
        page.getByRole('heading', { name: assignmentName, exact: true })
    ).toBeVisible();

    const statusTable = page.getByRole('table', { name: 'Submission status' });
    await expect(statusTable).toBeVisible();
    const submissionStatusCell = statusTable
        .getByRole('row')
        .filter({ hasText: 'Submission status' })
        .getByRole('cell');
    await expect(submissionStatusCell).toBeVisible();

    const initialStatus = (await submissionStatusCell.innerText()).trim();
    const onlineTextRow = statusTable
        .getByRole('row')
        .filter({ hasText: 'Online text' });
    const initialOnlineText = (await onlineTextRow.count()) > 0
        ? (await onlineTextRow.getByRole('cell').innerText()).trim()
        : null;

    if (!['No submissions have been made yet', 'Draft', 'Draft (not submitted)'].includes(initialStatus)) {
        throw new Error(
            `Refusing to edit "${assignmentName}" with existing status "${initialStatus}"`
        );
    }
    if (initialOnlineText) {
        throw new Error(
            `Refusing to alter the existing online-text submission for "${assignmentName}"`
        );
    }
    console.log(`TC10: Captured initial submission status "${initialStatus}"`);

    const addOrEditSubmissionButton = page.getByRole('button', {
        name: /^(Add|Edit) submission$/
    });
    await expect(addOrEditSubmissionButton).toBeVisible();
    await addOrEditSubmissionButton.click();
    await expect(page).toHaveURL(/\/mod\/assign\/view\.php\?.*action=editsubmission/);

    console.log('TC10: Confirming the Online text editor is empty');
    const onlineTextEditor = page
        .frameLocator('#id_onlinetext_editor_ifr')
        .locator('body');
    await expect(onlineTextEditor).toBeVisible();
    await expect(onlineTextEditor).toBeEmpty();

    console.log('TC10: Attempting to save without entering any text');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();

    const validationAlert = page.getByRole('alert');
    await expect(validationAlert).toContainText('Nothing was submitted');
    await expect(page.getByRole('group', { name: 'Add submission' })).toBeVisible();
    await expect(onlineTextEditor).toBeEmpty();
    console.log('TC10: Moodle blocked the blank submission with "Nothing was submitted"');

    const screenshotPath = path.join(
        'screenshots',
        `TC10-${assignmentName.replace(/\s+/g, '-')}-empty-validation.png`
    );
    await page.screenshot({ path: screenshotPath, fullPage: true });
    console.log(`TC10: Validation screenshot captured at ${screenshotPath}`);

    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(
        page.getByRole('heading', { name: assignmentName, exact: true })
    ).toBeVisible();
    await expect(submissionStatusCell).toHaveText(initialStatus);

    const finalOnlineTextRow = statusTable
        .getByRole('row')
        .filter({ hasText: 'Online text' });
    if (initialOnlineText === null) {
        await expect(finalOnlineTextRow).toHaveCount(0);
    } else {
        await expect(finalOnlineTextRow.getByRole('cell')).toHaveText(initialOnlineText);
    }

    console.log(`TC10: Verified status remains "${initialStatus}" and no empty text was saved`);
    console.log('TC10 completed successfully');
});
