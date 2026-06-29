import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import Settings from './Settings.tsx'

// ─── Stubs ────────────────────────────────────────────────────────────────────

const mockExportAll = vi.fn(() => Promise.resolve(new Blob(['{}'], { type: 'application/json' })))

vi.mock('./backup.ts', () => ({
  exportAll: () => mockExportAll(),
  previewImport: vi.fn(),
  applyImport: vi.fn(),
}))

vi.mock('../../data/exercises.ts', () => ({
  loadExercises: vi.fn(() =>
    Promise.resolve([
      {
        id: 'crunch',
        name: 'Crunch',
        safety: { tier: 'STOP', reason: 'Flexion contraindicated', confidence: 'override' },
      },
      {
        id: 'bird-dog',
        name: 'Bird Dog',
        safety: { tier: 'FREE', reason: 'Safe core activation', confidence: 'high' },
      },
    ])
  ),
  loadSafetySource: vi.fn(() => Promise.resolve({ hash: 'abc123def456', date: '2026-03-15' })),
}))

vi.mock('../../db/repository.ts', () => ({
  getSetting: vi.fn((_key: string, fallback: unknown) => Promise.resolve(fallback)),
  setSetting: vi.fn(() => Promise.resolve()),
}))

vi.mock('../../db/db.ts', () => ({
  dbAvailable: true,
}))

// Stub URL.createObjectURL / URL.revokeObjectURL
beforeEach(() => {
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn(() => 'blob:mock'),
    revokeObjectURL: vi.fn(),
  })
})

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Settings smoke tests', () => {
  it('renders override-confidence exercises in overrides list', async () => {
    render(<Settings />)

    await waitFor(() => {
      // Crunch has confidence=override → should appear
      expect(screen.getByText('Crunch')).toBeInTheDocument()
      // Bird Dog has confidence=high → should NOT appear in overrides
      expect(screen.queryByText('Bird Dog')).not.toBeInTheDocument()
    })

    // The override reason should also be visible
    expect(screen.getByText('Flexion contraindicated')).toBeInTheDocument()
  })

  it('shows safety source date', async () => {
    render(<Settings />)
    await waitFor(() => {
      expect(screen.getByText('2026-03-15')).toBeInTheDocument()
    })
  })

  it('calls exportAll when Export button is clicked', async () => {
    const mockClick = vi.fn()
    const anchorStub = { href: '', download: '', click: mockClick } as unknown as HTMLAnchorElement

    // Render first, then set up DOM stubs so React root is unaffected
    render(<Settings />)

    // Only after render do we intercept createElement('a') calls
    const origCreate = document.createElement.bind(document)
    const createSpy = vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'a') return anchorStub
      return origCreate(tag)
    })
    // Don't mock appendChild/removeChild — just let them run (anchor click is what matters)

    const exportBtn = screen.getByRole('button', { name: /экспортировать бэкап/i })
    fireEvent.click(exportBtn)

    await waitFor(() => {
      expect(mockExportAll).toHaveBeenCalled()
    })

    createSpy.mockRestore()
  })

  it('renders heading without crashing', async () => {
    render(<Settings />)
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /настройки/i })).toBeInTheDocument()
    })
  })
})
