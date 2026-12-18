import * as path from 'path';
import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/auth/ui.fixture';
import { config } from '../../config/env.config';
import { generateUniqueName } from '../../utils/run-id';

type QuestionType = 'True/False' | 'Multiple choice';

async function fillTinyMceEditor(
    page: Page,
    iframeSelector: string,
    text: string
): Promise<void> {
    const editor = page.frameLocator(iframeSelector).locator('body');
    await editor.fill(text);
    await page.getByRole('textbox', { name: 'Question name' }).click();
    await expect(editor).toHaveText(text);
}

async function openNewQuestionForm(page: Page, questionType: QuestionType): Promise<void> {
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    const addMenu = page.getByRole('menu', { name: 'Add' });
    await expect(addMenu).toBeVisible();
    await page.waitForLoadState('networkidle');

    const newQuestionMenuItem = addMenu.getByRole('menuitem', {
        name: /a new question/
    });
    await expect(newQuestionMenuItem).toBeVisible();
    await newQuestionMenuItem.click();

    const typeRadio = page.getByRole('radio', {
        name: questionType === 'True/False' ? /True\/False/ : /Multiple choice/
    });
    await expect(typeRadio).toBeVisible();
    await typeRadio.check();

    const addButton = page.getByRole('button', {
        name: 'Add',
        exact: true
    }).last();
    await expect(addButton).toBeEnabled();
    await addButton.click();

    await expect(
        page.getByRole('heading', {
            name: `Adding a ${questionType} question`
        })
    ).toBeVisible();
}

test('TC 8: Teacher creates a quiz with True/False and Multiple-choice questions', async ({
    page,
    loginPage
}) => {
    test.setTimeout(120_000);

    const quizName = generateUniqueName('EduBridge Quiz');
    const trueFalseName = generateUniqueName('TC8 True False Question');
    const multipleChoiceName = generateUniqueName('TC8 Multiple Choice Question');
    const trueFalseText = 'Playwright is a browser automation framework.';
    const multipleChoiceText = 'Which tool is used for browser automation?';
    const multipleChoiceAnswers = ['Playwright', 'Photoshop', 'Excel', 'PowerPoint'];

    console.log('TC8: Logging in as the configured Teacher');
    await loginPage.open();
    await loginPage.isLoaded();
    await loginPage.login(config.users.teacher, config.password);
    await expect(page).toHaveURL(/\/my\/?$/);

    console.log('TC8: Opening My Courses and selecting a Teacher-accessible course');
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
        throw new Error('The selected My Courses link did not expose a course URL');
    }

    await page.goto(new URL(courseHref, config.baseUrl).toString(), {
        waitUntil: 'domcontentloaded'
    });

    const courseHeading = page.getByRole('heading', { level: 1 });
    await expect(courseHeading).toBeVisible();
    const courseName = (await courseHeading.innerText()).trim();
    console.log(`TC8: Opened course "${courseName}"`);

    console.log('TC8: Enabling Edit Mode and opening the General section activity picker');
    const editMode = page.getByRole('switch', { name: 'Edit mode' });
    if (!(await editMode.isChecked())) {
        await editMode.check({ force: true });
    }
    await expect(editMode).toBeChecked();

    const addContentButton = page.getByRole('button', {
        name: "Insert content in section 'General'"
    });
    await expect(addContentButton).toBeVisible();
    await addContentButton.click();
    await page.getByRole('button', { name: 'Activity or resource' }).click();

    const activityChooser = page.getByRole('dialog', {
        name: 'Add an activity or resource'
    });
    await expect(activityChooser).toBeVisible();
    await activityChooser.getByRole('link', { name: 'Quiz', exact: true }).click();
    const addActivityButton = activityChooser.getByRole('button', {
        name: 'Add',
        exact: true
    });
    if (await addActivityButton.isVisible()) {
        await expect(addActivityButton).toBeEnabled();
        await addActivityButton.click();
    }

    const quizNameField = page.getByRole('textbox', {
        name: 'Name',
        exact: true
    });
    await expect(quizNameField).toBeVisible();

    console.log(`TC8: Creating quiz "${quizName}" with Moodle's default settings`);
    await quizNameField.fill(quizName);
    await page.getByRole('button', { name: 'Save and return to course', exact: true }).click();

    const createdQuizLink = page
        .getByRole('link', { name: quizName, exact: true })
        .last();
    await expect(createdQuizLink).toBeVisible();
    await createdQuizLink.click();
    await expect(page.getByRole('heading', { name: quizName, exact: true })).toBeVisible();

    console.log('TC8: Opening the quiz Questions tab to edit its contents');
    await page.getByRole('menuitem', { name: 'Questions', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Questions', exact: true })).toBeVisible();

    const quizModuleId = new URL(page.url()).searchParams.get('cmid');
    if (!quizModuleId) {
        throw new Error(`The quiz editor URL did not include a course module ID: ${page.url()}`);
    }
    const quizEditorUrl = (url: URL) =>
        url.pathname === '/mod/quiz/edit.php' &&
        url.searchParams.get('cmid') === quizModuleId;

    console.log(`TC8: Adding True/False question "${trueFalseName}"`);
    await openNewQuestionForm(page, 'True/False');
    await page.getByRole('textbox', { name: 'Question name' }).fill(trueFalseName);

    await fillTinyMceEditor(page, '#id_questiontext_ifr', trueFalseText);

    const correctAnswer = page.getByRole('combobox', { name: 'Correct answer' });
    await correctAnswer.selectOption({ label: 'True' });
    await expect(correctAnswer.locator('option:checked')).toHaveText('True');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(page).toHaveURL(quizEditorUrl);

    console.log(`TC8: Adding Multiple-choice question "${multipleChoiceName}"`);
    await openNewQuestionForm(page, 'Multiple choice');
    await page.getByRole('textbox', { name: 'Question name' }).fill(multipleChoiceName);

    await fillTinyMceEditor(page, '#id_questiontext_ifr', multipleChoiceText);

    for (const [index, answer] of multipleChoiceAnswers.entries()) {
        await fillTinyMceEditor(page, `#id_answer_${index}_ifr`, answer);
    }

    const answerGroup = page.getByRole('group', { name: 'Answers' });
    await expect(
        page.getByRole('combobox', { name: 'One or multiple answers?' })
            .locator('option:checked')
    ).toHaveText('One answer only');

    const answerGrades = answerGroup.getByRole('combobox', { name: 'Grade' });
    await answerGrades.nth(0).selectOption({ label: '100%' });
    await expect(answerGrades.nth(0).locator('option:checked')).toHaveText('100%');
    for (let index = 1; index < multipleChoiceAnswers.length; index += 1) {
        await expect(answerGrades.nth(index).locator('option:checked')).toHaveText('None');
    }

    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(page).toHaveURL(quizEditorUrl);

    const trueFalseQuestionLink = page.getByRole('link', {
        name: new RegExp(`^True/False ${trueFalseName}`)
    });
    const multipleChoiceQuestionLink = page.getByRole('link', {
        name: new RegExp(`^Multiple choice ${multipleChoiceName}`)
    });

    console.log('TC8: Verifying the quiz contains exactly the two requested questions');
    await expect(page.getByText('Questions: 2 | This quiz is open', { exact: true })).toBeVisible();
    await expect(
        page.locator('a[href*="/question/bank/editquestion/question.php"]')
    ).toHaveCount(2);
    await expect(trueFalseQuestionLink).toBeVisible();
    await expect(multipleChoiceQuestionLink).toBeVisible();

    console.log('TC8: Verifying the saved True/False answer is True');
    await trueFalseQuestionLink.click();
    await expect(page.getByRole('textbox', { name: 'Question name' })).toHaveValue(
        trueFalseName
    );
    await expect(
        page.frameLocator('#id_questiontext_ifr').locator('body')
    ).toHaveText(trueFalseText);
    const savedCorrectAnswer = page.getByRole('combobox', { name: 'Correct answer' });
    await expect(savedCorrectAnswer.locator('option:checked')).toHaveText('True');
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page).toHaveURL(quizEditorUrl);

    console.log('TC8: Verifying the saved Multiple-choice options and 100% grade');
    await multipleChoiceQuestionLink.click();
    await expect(page.getByRole('textbox', { name: 'Question name' })).toHaveValue(
        multipleChoiceName
    );
    await expect(
        page.frameLocator('#id_questiontext_ifr').locator('body')
    ).toHaveText(multipleChoiceText);
    for (const [index, answer] of multipleChoiceAnswers.entries()) {
        await expect(
            page.frameLocator(`#id_answer_${index}_ifr`).locator('body')
        ).toHaveText(answer);
    }

    const savedAnswerGrades = page
        .getByRole('group', { name: 'Answers' })
        .getByRole('combobox', { name: 'Grade' });
    await expect(savedAnswerGrades.nth(0).locator('option:checked')).toHaveText('100%');
    for (let index = 1; index < multipleChoiceAnswers.length; index += 1) {
        await expect(savedAnswerGrades.nth(index).locator('option:checked')).toHaveText(
            'None'
        );
    }

    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page).toHaveURL(quizEditorUrl);
    await expect(page.getByText('Questions: 2 | This quiz is open', { exact: true })).toBeVisible();

    const closeCourseIndex = page.getByRole('button', {
        name: 'Close course index'
    });
    if (await closeCourseIndex.isVisible()) {
        await closeCourseIndex.click();
    }

    const screenshotPath = path.join(
        'screenshots',
        `TC8-${quizName.replace(/\s+/g, '-')}.png`
    );
    await page.screenshot({ path: screenshotPath, fullPage: true });
    console.log(`TC8: Final quiz screenshot saved to ${screenshotPath}`);
    console.log('TC8 completed successfully');
});
