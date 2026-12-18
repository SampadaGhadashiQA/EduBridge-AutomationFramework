import * as path from 'path';
import { test, expect } from '../../fixtures/auth/ui.fixture';
import { config } from '../../config/env.config';

test('TC 9: Student submits the TC6 online-text assignment', async ({
    page,
    loginPage
}) => {
    test.setTimeout(120_000);

    const submissionText =
        'This is my submission for the EduBridge assignment. I have completed the required task and verified my work.';

    console.log('TC9: Logging in as the configured Student');
    await loginPage.open();
    await loginPage.isLoaded();
    await loginPage.login(config.users.student, config.password);
    await expect(page).toHaveURL(/\/my\/?$/);
    await expect(page.getByRole('button', { name: 'User menu' })).toBeVisible();

    console.log('TC9: Opening My Courses and selecting the assessment course');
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
    console.log(`TC9: Opened enrolled course "${courseName}"`);

    const assignmentLink = page
        .getByRole('link', { name: /^EduBridge Assignment-/ })
        .last();
    await expect(assignmentLink).toBeVisible({
        timeout: 20_000
    });

    const assignmentName = (await assignmentLink.innerText()).trim();
    console.log(`TC9: Opening TC6 assignment "${assignmentName}"`);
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

    const addOrEditSubmissionButton = page.getByRole('button', {
        name: /^(Add|Edit) submission$/
    });
    await expect(addOrEditSubmissionButton).toBeVisible();
    await addOrEditSubmissionButton.click();
    await expect(page).toHaveURL(/\/mod\/assign\/view\.php\?.*action=editsubmission/);

    console.log('TC9: Entering the online-text submission');
    const onlineTextEditor = page
        .frameLocator('#id_onlinetext_editor_ifr')
        .locator('body');
    await expect(onlineTextEditor).toBeVisible();
    await onlineTextEditor.click();
    await onlineTextEditor.press('Control+A');
    await onlineTextEditor.pressSequentially(submissionText);
    await expect(onlineTextEditor).toHaveText(submissionText);

    console.log('TC9: Saving the online-text submission');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();

    await expect(page.getByRole('heading', { name: assignmentName, exact: true })).toBeVisible();
    await expect(submissionStatusCell).toHaveText('Submitted for grading');
    await expect(page.getByText(submissionText, { exact: true })).toBeVisible();
    console.log('TC9: Verified submission text and status "Submitted for grading"');

    const closeCourseIndex = page.getByRole('button', {
        name: 'Close course index'
    });
    if (await closeCourseIndex.isVisible()) {
        await closeCourseIndex.click();
    }

    const screenshotPath = path.join(
        'screenshots',
        `TC9-${assignmentName.replace(/\s+/g, '-')}.png`
    );
    await page.screenshot({ path: screenshotPath, fullPage: true });
    console.log(`TC9: Screenshot captured at ${screenshotPath}`);
    console.log('TC9 completed successfully');
});
