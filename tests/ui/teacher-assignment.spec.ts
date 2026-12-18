import * as path from 'path';
import { test, expect } from '../../fixtures/auth/ui.fixture';
import { config } from '../../config/env.config';
import { generateUniqueName } from '../../utils/run-id';

test('TC 6: Teacher creates an assignment with online text submission', async ({
    page,
    loginPage
}) => {
    test.setTimeout(60_000);

    console.log('TC6: Logging in as the configured Teacher');
    await loginPage.open();
    await loginPage.isLoaded();
    await loginPage.login(config.users.teacher, config.password);
    await expect(page).toHaveURL(/\/my\/?$/);

    console.log('TC6: Opening My Courses and selecting an accessible course');
    await page.goto(`${config.baseUrl}/my/courses.php`, {
        waitUntil: 'domcontentloaded'
    });
    console.log(`TC6: My Courses loaded at ${page.url()}`);

    const courseLink = page
        .getByRole('region', { name: 'Course overview' })
        .locator('a[href*="/course/view.php?id="]')
        .first();
    await expect(courseLink).toBeVisible({ timeout: 15_000 });

    const courseHref = await courseLink.getAttribute('href');
    if (!courseHref) {
        throw new Error('The selected My Courses link did not expose a course URL');
    }

    const courseUrlToOpen = new URL(courseHref, config.baseUrl);
    console.log(`TC6: Opening course from My Courses: ${courseUrlToOpen}`);
    await page.goto(courseUrlToOpen.toString(), {
        waitUntil: 'domcontentloaded'
    });

    const courseHeading = page.getByRole('heading', { level: 1 });
    await expect(courseHeading).toBeVisible();
    const courseName = (await courseHeading.innerText()).trim();
    const courseUrl = new URL(page.url());

    console.log(`TC6: Opened course "${courseName}"`);

    console.log('TC6: Ensuring course editing is enabled');
    const editMode = page.getByRole('switch', { name: 'Edit mode' });
    if (!(await editMode.isChecked())) {
        await editMode.check({ force: true });
    }
    await expect(editMode).toBeChecked();

    await page
        .getByRole('button', { name: "Insert content in section 'General'" })
        .click();
    await page.getByRole('button', { name: 'Activity or resource' }).click();

    const activityChooser = page.getByRole('dialog', {
        name: 'Add an activity or resource'
    });
    await expect(activityChooser).toBeVisible();

    const assignmentOption = activityChooser.getByRole('link', {
        name: 'Assignment',
        exact: true
    });
    await assignmentOption.focus();
    await page.keyboard.press('Enter');

    const assignmentNameInput = page.getByRole('textbox', {
        name: 'Assignment name'
    });
    await expect(assignmentNameInput).toBeVisible();
    await expect(assignmentNameInput).toHaveValue('');

    console.log('TC6: Submitting the form empty to verify mandatory-name validation');
    await page
        .getByRole('button', { name: 'Save and return to course' })
        .click();
    await expect(
        page.getByText('You must supply a value here.', { exact: true })
    ).toBeVisible();
    await expect(assignmentNameInput).toHaveAttribute('aria-invalid', 'true');
    await expect(page).toHaveURL(/\/course\/modedit\.php\?/);
    await expect(assignmentNameInput).toHaveValue('');

    console.log(
        'TC6: Mandatory validation is visible and the form remains open; no empty assignment was saved'
    );

    const assignmentName = generateUniqueName('EduBridge Assignment');
    await assignmentNameInput.fill(assignmentName);

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 7);
    expect(dueDate.getTime()).toBeGreaterThan(Date.now());

    const dueDateGroup = page.getByRole('group', { name: 'Due date' });
    const dueDateEnabled = dueDateGroup.getByRole('checkbox', {
        name: 'Enable'
    });
    if (!(await dueDateEnabled.isChecked())) {
        await dueDateEnabled.check();
    }

    await dueDateGroup.getByRole('combobox', { name: 'Day' }).selectOption(
        String(dueDate.getDate())
    );
    await dueDateGroup.getByRole('combobox', { name: 'Month' }).selectOption(
        String(dueDate.getMonth() + 1)
    );
    await dueDateGroup.getByRole('combobox', { name: 'Year' }).selectOption(
        String(dueDate.getFullYear())
    );

    const onlineText = page.getByRole('checkbox', { name: 'Online text' });
    if (!(await onlineText.isChecked())) {
        await onlineText.check();
    }

    await expect(assignmentNameInput).toHaveValue(assignmentName);
    await expect(dueDateEnabled).toBeChecked();
    await expect(
        dueDateGroup.getByRole('combobox', { name: 'Day' })
    ).toHaveValue(String(dueDate.getDate()));
    await expect(
        dueDateGroup.getByRole('combobox', { name: 'Month' })
    ).toHaveValue(String(dueDate.getMonth() + 1));
    await expect(
        dueDateGroup.getByRole('combobox', { name: 'Year' })
    ).toHaveValue(String(dueDate.getFullYear()));
    await expect(onlineText).toBeChecked();

    console.log(
        `TC6: Verified name "${assignmentName}", due date ${dueDate.toLocaleDateString()}, and Online text enabled`
    );

    console.log('TC6: Saving the Assignment');
    await page
        .getByRole('button', { name: 'Save and return to course' })
        .click();
    await expect(page).toHaveURL(
        (url) =>
            url.origin === courseUrl.origin &&
            url.pathname === courseUrl.pathname &&
            url.search === courseUrl.search
    );

    const createdAssignment = page
        .getByRole('link', { name: assignmentName })
        .last();
    await expect(createdAssignment).toBeVisible();
    await expect(createdAssignment).toContainText(assignmentName);
    console.log(`TC6: Verified "${assignmentName}" appears in "${courseName}"`);

    const expectedDateText = `${dueDate.getDate()} ${dueDate.toLocaleString(
        'en-US',
        { month: 'long' }
    )} ${dueDate.getFullYear()}`;
    const screenshotPath = path.join(
        'screenshots',
        `TC6-${assignmentName.replace(/\s+/g, '-')}.png`
    );
    await page.screenshot({ path: screenshotPath, fullPage: true });
    console.log(`TC6: Screenshot captured at ${screenshotPath}`);

    await createdAssignment.click();
    await expect(
        page.getByRole('heading', { name: assignmentName, exact: true })
    ).toBeVisible();
    await expect(page.getByText(new RegExp(expectedDateText))).toBeVisible();
    console.log(`TC6: Verified the saved assignment displays due date ${expectedDateText}`);

    await page.getByRole('menuitem', { name: 'Settings', exact: true }).click();
    await expect(assignmentNameInput).toHaveValue(assignmentName);

    const savedDueDateGroup = page.getByRole('group', { name: 'Due date' });
    await expect(
        savedDueDateGroup.getByRole('combobox', { name: 'Day' })
    ).toHaveValue(String(dueDate.getDate()));
    await expect(
        savedDueDateGroup.getByRole('combobox', { name: 'Month' })
    ).toHaveValue(String(dueDate.getMonth() + 1));
    await expect(
        savedDueDateGroup.getByRole('combobox', { name: 'Year' })
    ).toHaveValue(String(dueDate.getFullYear()));
    await expect(
        page.getByRole('checkbox', { name: 'Online text' })
    ).toBeChecked();
    console.log('TC6: Verified the saved due date and Online text setting');

    console.log('TC6 completed successfully');
});
