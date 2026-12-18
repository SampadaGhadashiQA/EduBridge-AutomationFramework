import { test, expect } from '../../fixtures/auth/ui.fixture';
import { config } from '../../config/env.config';
import { LoginPage } from '../../pages/loginPage';

test('TC 7: Teacher enrols a student who can then access the course', async ({
    browser
}) => {
    test.setTimeout(90_000);

    const teacherContext = await browser.newContext({
        baseURL: config.baseUrl
    });
    const studentContext = await browser.newContext({
        baseURL: config.baseUrl
    });

    try {
        expect(teacherContext).not.toBe(studentContext);
        expect(config.users.teacher).not.toBe(config.users.student);

        const teacherPage = await teacherContext.newPage();
        const studentPage = await studentContext.newPage();
        const teacherLoginPage = new LoginPage(teacherPage);
        const studentLoginPage = new LoginPage(studentPage);

        console.log('TC7: Logging in as Teacher in the first browser context');
        await teacherLoginPage.open();
        await teacherLoginPage.isLoaded();
        await teacherLoginPage.login(config.users.teacher, config.password);
        await expect(teacherPage).toHaveURL(/\/my\/?$/);
        await expect(
            teacherPage.getByRole('button', { name: 'User menu' })
        ).toBeVisible();

        console.log('TC7: Opening My Courses and selecting a Teacher course');
        await teacherPage.goto('/my/courses.php', {
            waitUntil: 'domcontentloaded'
        });

        const teacherCourseLink = teacherPage
            .getByRole('region', { name: 'Course overview' })
            .locator('a[href*="/course/view.php?id="]')
            .first();
        await expect(teacherCourseLink).toBeVisible({ timeout: 15_000 });

        const courseName = (await teacherCourseLink.innerText()).trim();
        const courseHref = await teacherCourseLink.getAttribute('href');
        if (!courseHref) {
            throw new Error('The selected Teacher course link has no URL');
        }

        await teacherCourseLink.click();
        const courseHeading = teacherPage.getByRole('heading', { level: 1 });
        await expect(courseHeading).toHaveText(courseName);
        const courseUrl = new URL(teacherPage.url());
        const courseId = courseUrl.searchParams.get('id');
        if (!courseId) {
            throw new Error(`Could not read the course ID from ${courseUrl}`);
        }
        console.log(`TC7: Teacher opened "${courseName}"`);

        console.log('TC7: Opening Participants');
        await teacherPage
            .getByRole('menuitem', { name: 'Participants', exact: true })
            .click();
        await expect(teacherPage).toHaveURL(
            new RegExp(`/user/index\\.php\\?id=${courseId}`)
        );

        const studentParticipant = teacherPage
            .getByRole('row')
            .filter({ hasText: config.users.student });
        if ((await studentParticipant.count()) === 0) {
            const enrolUsersButton = teacherPage
                .getByRole('button', { name: 'Enrol users', exact: true })
                .first();
            await expect(enrolUsersButton).toBeVisible();
            await enrolUsersButton.click();

            const enrolDialog = teacherPage.getByRole('dialog', {
                name: 'Enrol users'
            });
            await expect(enrolDialog).toBeVisible();
            console.log('TC7: Enrolment dialog is visible');

            const studentSearch = enrolDialog.getByRole('combobox', {
                name: 'Select users'
            });
            await studentSearch.fill(config.users.student);

            const studentSuggestion = enrolDialog
                .getByRole('listbox', { name: 'Suggestions' })
                .getByRole('option')
                .filter({ hasText: config.users.student });
            await expect(studentSuggestion).toHaveCount(1, {
                timeout: 15_000
            });
            await expect(studentSuggestion).toBeVisible();
            await studentSuggestion.click();

            const selectedStudent = enrolDialog
                .getByRole('listbox', { name: 'Selected items:' })
                .getByRole('option');
            await expect(selectedStudent).toHaveCount(1);
            await expect(selectedStudent).toContainText(config.users.student);
            console.log(
                `TC7: Selected the configured student "${config.users.student}"`
            );

            await enrolDialog
                .getByRole('button', { name: 'Enrol users', exact: true })
                .click();
            await expect(enrolDialog).toBeHidden();
            console.log('TC7: Confirmed student enrolment through the UI');
        } else {
            console.log(
                `TC7: "${config.users.student}" is already enrolled; continuing with verification`
            );
        }

        await expect(studentParticipant).toBeVisible({ timeout: 15_000 });
        await expect(studentParticipant).toContainText(config.users.student);
        console.log(
            `TC7: Verified "${config.users.student}" appears in Participants`
        );

        console.log('TC7: Logging in as Student in the second browser context');
        await studentLoginPage.open();
        await studentLoginPage.isLoaded();
        await studentLoginPage.login(config.users.student, config.password);
        await expect(studentPage).toHaveURL(/\/my\/?$/);
        await expect(
            studentPage.getByRole('button', { name: 'User menu' })
        ).toBeVisible();

        const teacherAuthState = await teacherContext.storageState();
        const studentAuthState = await studentContext.storageState();
        const statesHaveDifferentCookies = teacherAuthState.cookies.some(
            (teacherCookie) =>
                studentAuthState.cookies.some(
                    (studentCookie) =>
                        studentCookie.name === teacherCookie.name &&
                        studentCookie.value !== teacherCookie.value
                )
        );
        expect(statesHaveDifferentCookies).toBe(true);

        console.log('TC7: Opening My Courses in the Student context');
        await studentPage.goto('/my/courses.php', {
            waitUntil: 'domcontentloaded'
        });

        const studentCourseLink = studentPage
            .getByRole('region', { name: 'Course overview' })
            .getByRole('link', { name: courseName, exact: true });
        await expect(studentCourseLink).toBeVisible({ timeout: 20_000 });
        console.log(`TC7: Verified "${courseName}" appears in Student My Courses`);

        await studentCourseLink.click();
        await expect(
            studentPage.getByRole('heading', {
                name: courseName,
                exact: true
            })
        ).toBeVisible();
        await expect(studentPage).toHaveURL(
            (url) =>
                url.origin === courseUrl.origin &&
                url.pathname === courseUrl.pathname &&
                url.search === courseUrl.search
        );
        console.log(`TC7: Student opened "${courseName}" successfully`);
    } finally {
        await Promise.all([
            teacherContext.close(),
            studentContext.close()
        ]);
    }
});
