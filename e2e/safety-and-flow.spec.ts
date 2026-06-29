/**
 * E2E specs for RehabGym PWA
 *
 * Tests cover three safety-critical and functional scenarios:
 *   1. STOP-block: exercise with safety=STOP cannot be added (button disabled)
 *   2. Core log flow: add FREE exercise → Workout builder → Start → log set → Finish → appears in История
 *   3. Export/import: export produces a file; import shows preview confirm panel
 *
 * The app uses HashRouter, so all routes are accessed as /#/path.
 * baseURL in playwright.config.ts = http://localhost:4173/rehab-ai-project/
 *
 * Key observations about the DOM:
 * - ExerciseDetail always renders the add button with aria-label="Добавить в тренировку"
 *   and changes visible text to "Нельзя добавить (Стоп)" + disabled attr when STOP.
 *   So locators must use the aria-label for getByRole or use getByText/locator.
 * - Export uses document.createElement('a').click() which triggers Playwright download events.
 *
 * Run: npx playwright test  (requires `npm run build` first)
 */

import { test, expect } from '@playwright/test'

// Exercise IDs from public/data/exercises.annotated.json
const STOP_EXERCISE_ID = '0001'   // "3/4 sit-up" — safety.tier = STOP
const FREE_EXERCISE_ID = '1368'   // "ankle circles" — safety.tier = FREE

// Helper: wait for the app root to be hydrated
async function waitForApp(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => {
    const root = document.getElementById('root')
    return root && root.children.length > 0
  }, { timeout: 10_000 })
}

// ──────────────────────────────────────────────────────────────────────────────
// 1. STOP-block (key safety E2E)
// ──────────────────────────────────────────────────────────────────────────────

test('STOP exercise: Добавить button is disabled and shows stop label', async ({ page }) => {
  // Navigate to the STOP exercise detail page via hash routing
  await page.goto(`#/exercise/${STOP_EXERCISE_ID}`)
  await waitForApp(page)

  // The button always has aria-label="Добавить в тренировку" but shows different text
  // when disabled. Wait for the exercise to finish loading (loading spinner gone).
  const addButton = page.getByRole('button', { name: 'Добавить в тренировку' })
  await expect(addButton).toBeVisible({ timeout: 10_000 })

  // Button must be disabled — cannot add a STOP exercise
  await expect(addButton).toBeDisabled()

  // Visible text should say "Нельзя добавить (Стоп)"
  await expect(addButton).toHaveText(/нельзя добавить/i)

  // The disabled-reason alert should explain why
  const alert = page.getByRole('alert')
  await expect(alert).toBeVisible()
  // alert text comes from exercise.safety.reason — check it's non-empty
  const alertText = await alert.textContent()
  expect(alertText?.trim().length).toBeGreaterThan(0)
})

test('STOP exercise: clicking disabled button has no effect', async ({ page }) => {
  await page.goto(`#/exercise/${STOP_EXERCISE_ID}`)
  await waitForApp(page)

  const addButton = page.getByRole('button', { name: 'Добавить в тренировку' })
  await expect(addButton).toBeVisible({ timeout: 10_000 })
  await expect(addButton).toBeDisabled()

  // Force-click the disabled button — should stay on exercise page, NOT navigate to /workout
  await addButton.click({ force: true })
  await page.waitForTimeout(500)
  expect(page.url()).not.toContain('#/workout')
})

// ──────────────────────────────────────────────────────────────────────────────
// 2. Core log flow
// ──────────────────────────────────────────────────────────────────────────────

test('Core log flow: add FREE exercise → start session → log set → finish → appears in История', async ({ page }) => {
  // Step 1: Navigate to a FREE exercise detail page
  await page.goto(`#/exercise/${FREE_EXERCISE_ID}`)
  await waitForApp(page)

  // Wait for exercise to load — the add button is enabled for FREE exercises
  const addButton = page.getByRole('button', { name: 'Добавить в тренировку' })
  await expect(addButton).toBeVisible({ timeout: 10_000 })
  await expect(addButton).toBeEnabled()

  // Step 2: Add exercise to workout draft
  // After 800ms flash it navigates to #/workout
  await addButton.click()
  await page.waitForFunction(() => window.location.hash.includes('/workout'), { timeout: 5_000 })

  // Step 3: WorkoutBuilder — start button with exercise count is present
  const startButton = page.getByRole('button', { name: /начать тренировку/i })
  await expect(startButton).toBeVisible({ timeout: 5_000 })

  // Step 4: Start session
  await startButton.click()
  await page.waitForFunction(() => window.location.hash.includes('/session'), { timeout: 5_000 })

  // Step 5: ActiveSession — log a set
  await page.waitForTimeout(300)

  // Reps input (first number input on the page)
  const repsInput = page.locator('input[type="number"]').first()
  await expect(repsInput).toBeVisible({ timeout: 5_000 })
  await repsInput.fill('12')

  // Weight input (second number input)
  const weightInput = page.locator('input[type="number"]').nth(1)
  await weightInput.fill('5')

  // Click "+ подход" to log the set
  const logSetButton = page.getByRole('button', { name: '+ подход' })
  await logSetButton.click()

  // Set should appear in the logged sets list
  await expect(page.getByText('Подход 1:')).toBeVisible({ timeout: 3_000 })

  // Step 6: Finish session
  const finishButton = page.getByRole('button', { name: /завершить тренировку/i })
  await finishButton.click()
  await page.waitForFunction(() => window.location.hash.includes('/wrapup'), { timeout: 5_000 })

  // Step 7: WrapUp — save with default values
  const saveButton = page.getByRole('button', { name: /сохранить/i })
  await expect(saveButton).toBeVisible({ timeout: 5_000 })
  await saveButton.click()

  // Should navigate to /#/history
  await page.waitForFunction(() => window.location.hash.includes('/history'), { timeout: 5_000 })

  // Step 8: История — workout appears in session list table
  const table = page.locator('table').first()
  await expect(table).toBeVisible({ timeout: 5_000 })

  // At least one data row should be present (today's workout)
  const rows = table.locator('tbody tr')
  await expect(rows).toHaveCount(1, { timeout: 3_000 })
})

// ──────────────────────────────────────────────────────────────────────────────
// 3. Export / Import
// ──────────────────────────────────────────────────────────────────────────────

test('Export: clicking Скачать бэкап produces a JSON blob and shows success message', async ({ page }) => {
  await page.goto('#/settings')
  await waitForApp(page)

  // Wait for the Settings page heading
  await expect(page.getByRole('heading', { name: /настройки/i })).toBeVisible({ timeout: 10_000 })

  // Intercept URL.createObjectURL BEFORE clicking the button.
  // The export uses document.createElement('a').click() on a blob URL,
  // which does NOT trigger Playwright's native 'download' event in headless mode.
  // We monkey-patch createObjectURL to capture the blob text for assertions.
  await page.evaluate(() => {
    const origCreate = URL.createObjectURL.bind(URL)
    ;(URL as unknown as { createObjectURL: (blob: Blob) => string }).createObjectURL = (blob: Blob) => {
      blob.text().then((text: string) => {
        ;(window as unknown as Record<string, unknown>).__lastExportBlob = text
      })
      return origCreate(blob)
    }
  })

  // Click the export button (accessible name is the aria-label "Экспортировать бэкап")
  await page.getByRole('button', { name: 'Экспортировать бэкап' }).click()

  // Success message "Файл загружен ✓" should appear (set by exportStatus === 'done')
  await expect(page.getByText(/файл загружен/i)).toBeVisible({ timeout: 5_000 })

  // Verify the blob content was a valid JSON with the expected top-level keys
  const exportedText = await page.evaluate(
    () => (window as unknown as Record<string, unknown>).__lastExportBlob as string | undefined
  )
  expect(exportedText).toBeTruthy()
  const parsed = JSON.parse(exportedText as string) as Record<string, unknown>
  expect(parsed).toHaveProperty('workouts')
  expect(parsed).toHaveProperty('setLogs')
  expect(parsed).toHaveProperty('settings')
})

test('Import: selecting a valid backup JSON file shows preview confirm panel', async ({ page }) => {
  // Build a minimal valid backup JSON in memory (same format as exportAll produces)
  const backupJson = JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    workouts: [],
    setLogs: [],
    settings: [],
  })

  // Write it to a temp file that Playwright can upload
  const { writeFileSync } = await import('fs')
  const { tmpdir } = await import('os')
  const { join } = await import('path')
  const tmpPath = join(tmpdir(), 'rehabgym-test-backup.json')
  writeFileSync(tmpPath, backupJson)

  await page.goto('#/settings')
  await waitForApp(page)
  await expect(page.getByRole('heading', { name: /настройки/i })).toBeVisible({ timeout: 10_000 })

  // Upload the backup file via the hidden file input
  const fileInput = page.locator('[data-testid="import-file-input"]')
  await fileInput.setInputFiles(tmpPath)

  // The preview/confirm panel should appear — "Подтвердить импорт" button becomes visible
  const confirmButton = page.getByRole('button', { name: /подтвердить импорт/i })
  await expect(confirmButton).toBeVisible({ timeout: 5_000 })

  // Cancel button should also be visible
  const cancelButton = page.getByRole('button', { name: /отмена/i })
  await expect(cancelButton).toBeVisible()
})
