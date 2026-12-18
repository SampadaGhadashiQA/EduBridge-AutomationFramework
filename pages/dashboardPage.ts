import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './basePage';
import { config } from '../config/env.config';

export class DashboardPage extends BasePage {
    readonly profileMenu: Locator;
    readonly logoutLink: Locator;

    constructor(page: Page) {
        super(page);

       
         this.profileMenu = page.getByRole('button',{ name:'User menu' });
         this.logoutLink = page.getByRole('menuitem', { name: 'Log out' });
    };

    async isLoaded(): Promise<void> {
        await expect(this.profileMenu).toBeVisible();
    };

    async logout(): Promise<void> {
        // Validate successful login
        await expect(this.page).toHaveURL(/my\/?\/?$/);
        await this.profileMenu.click({ force: true });
        
         // Wait for Moodle dropdown to open
        const dropdown = this.page.locator('.dropdown-menu.show');

        await expect(dropdown).toBeVisible({ timeout: 10000 });

        await this.logoutLink.click();
        await expect(this.page).toHaveURL(`${config.baseUrl}/`);

       

    };
}