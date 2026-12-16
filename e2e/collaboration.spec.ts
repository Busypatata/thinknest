import { test, expect, type Browser, type Page } from '@playwright/test';

const PASSWORD = 'Demo!Pass123';
async function login(browser: Browser, identifier: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/login');
  await page.getByLabel('Email or username').fill(identifier);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL('**/dashboard');
  return page;
}

test('two people collaborate on an idea and the owner publishes a version', async ({ browser }) => {
  const title = `E2E idea ${Date.now()}`;
  const owner = await login(browser, 'meera');
  const guest = await login(browser, 'kabir');

  // Owner creates an idea
  await owner.goto('/ideas/new');
  await owner.getByLabel('Title').fill(title);
  await owner.getByLabel('Short description').fill('A throwaway idea created by the end-to-end test.');
  await owner.getByLabel('Problem statement').fill('People forget to water plants while travelling.');
  await owner.getByLabel('Proposed solution').fill('A neighbour rota with reminders and photo check-ins.');
  await owner.getByLabel('Target audience').fill('Apartment residents who travel often.');
  await owner.getByLabel('Objectives').fill('Keep plants alive with zero extra cost.');
  await owner.getByLabel('Category').selectOption('Environment');
  await owner.getByRole('button', { name: /create idea|publish idea|save/i }).last().click();
  await owner.waitForURL(/\/(workspace|ideas)\/[0-9a-f-]{36}/);
  const path = new URL(owner.url()).pathname.replace('/workspace/', '/ideas/');

  // Guest joins and participates
  await guest.goto(path);
  await guest.getByRole('button', { name: 'Join collaboration' }).click();
  await expect(guest.getByRole('button', { name: 'Leave' })).toBeVisible();
  await guest.getByRole('tab', { name: /Discussion/ }).click();
  await guest.getByLabel('Add a comment').fill('Could the rota rotate weekly?');
  await guest.getByRole('button', { name: 'Post comment' }).click();
  await expect(guest.getByText('Could the rota rotate weekly?')).toBeVisible();
  await guest.getByRole('tab', { name: /Features/ }).click();
  await guest.getByRole('button', { name: 'Propose feature' }).click();
  await guest.getByLabel('Feature title').fill('Weekly rota');
  await guest.getByLabel('Description').fill('Rotate who waters each week.');
  await guest.getByRole('button', { name: 'Propose feature' }).last().click();
  await expect(guest.getByText('Weekly rota')).toBeVisible();
  await guest.getByRole('button', { name: /Vote for Weekly rota/ }).click();
  await expect(guest.getByRole('button', { name: /Remove vote from Weekly rota/ })).toContainText('1');

  // Owner sees it live, approves, and publishes
  await owner.goto(path + '?tab=features');
  await owner.getByLabel('Status of Weekly rota').selectOption('APPROVED');
  await owner.getByRole('button', { name: 'Publish version' }).click();
  await owner.getByLabel('Version title').fill('First collaborative draft');
  await owner.getByLabel('What changed?').fill('Added the weekly rota feature.');
  await owner.getByRole('button', { name: 'Publish version' }).last().click();
  await expect(owner.locator('header').getByText('v0.2')).toBeVisible();
  await owner.getByRole('tab', { name: /Version history/ }).click();
  await expect(owner.getByText('First collaborative draft')).toBeVisible();
});

test('an idea that does not exist or is not visible shows Not found', async ({ browser }) => {
  const page = await login(browser, 'kabir');
  await page.goto('/ideas/00000000-0000-4000-8000-000000000000');
  await expect(page.getByText('Idea not found')).toBeVisible();
});
