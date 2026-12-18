import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './basePage';


export class LoginPage extends BasePage {
    readonly usernameInput: Locator;
    readonly passwordInput: Locator;
    readonly loginButton: Locator;

   // readonly errorHeading: Locator;
    readonly errorMessage: Locator;

    constructor(page: Page) {
        super(page);

        this.usernameInput =page.getByRole('textbox', { name: 'Username' });
        this.passwordInput = page.getByRole('textbox', { name: 'Password' });
        this.loginButton = page.locator('#loginbtn');

      //  this.errorHeading = page.getByText('Unable to log in');
        this.errorMessage = page.locator('#loginerrormessage');
        
    }

    async open(): Promise<void> {
        await this.navigate('/login/index.php');
    }

    async isLoaded(): Promise<void> {
        await expect(this.usernameInput).toBeVisible();
        await expect(this.passwordInput).toBeVisible();
        await expect(this.loginButton).toBeVisible();
    }

    async login(username: string, password: string): Promise<void> {
        await this.fill(this.usernameInput, username);
        await this.fill(this.passwordInput, password);
        await this.click(this.loginButton);
    }

   
}