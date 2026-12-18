import { Page, Locator, expect } from '@playwright/test';

export abstract class BasePage {
    readonly page: Page;

    constructor(page: Page) {
        this.page = page;
    }

    // Navigate to a page
    async navigate(url: string): Promise<void> {
        await this.page.goto(url, {
            waitUntil: 'domcontentloaded',
            timeout: 60000
        });
    }

    // Click an element
    async click(locator: Locator): Promise<void> {
        await locator.click();
    }

    // Fill input fields
    async fill(locator: Locator, value: string): Promise<void> {
        await locator.fill(value);
    }

    // Scroll to an element
    async scroll(locator: Locator): Promise<void> {
        await locator.scrollIntoViewIfNeeded();
    }

    // Take screenshot
    async takeScreenshot(fileName: string): Promise<void> {
        await this.page.screenshot({
            path: `dist/${fileName}.png`,
            fullPage: true
        });
    }

    // Verify page title
    async verifyPageTitle(expectedTitle: string): Promise<void> {
        await expect(this.page).toHaveTitle(expectedTitle);
    }

    // Get current URL
    async getCurrentUrl(): Promise<string> {
        return this.page.url();
    }

    // Reload page
    async reloadPage(): Promise<void> {
        await this.page.reload();
    }

    // Each child page must implement its own loading verification
    abstract isLoaded(): Promise<void>;
}