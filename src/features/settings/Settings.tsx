import { useState, useEffect, useRef } from 'react'
import { loadExercises, loadSafetySource } from '../../data/exercises.ts'
import type { AnnotatedExercise } from '../../data/exercises.ts'
import { TierBadge } from '../../ui/TierBadge.tsx'
import { getSetting, setSetting } from '../../db/repository.ts'
import { dbAvailable } from '../../db/db.ts'
import { exportAll, previewImport, applyImport } from './backup.ts'
import type { ImportPreview } from './backup.ts'

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = {
  page: {
    padding: '16px',
    maxWidth: '600px',
    margin: '0 auto',
    color: '#e2e8f0',
  } as React.CSSProperties,

  h1: {
    margin: '0 0 20px',
    fontSize: '22px',
    fontWeight: 700,
  } as React.CSSProperties,

  section: {
    marginBottom: '24px',
    backgroundColor: '#1e293b',
    borderRadius: '10px',
    padding: '16px',
  } as React.CSSProperties,

  sectionTitle: {
    margin: '0 0 12px',
    fontSize: '14px',
    fontWeight: 600,
    color: '#94a3b8',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
  } as React.CSSProperties,

  btn: (variant: 'primary' | 'secondary' | 'danger' = 'secondary'): React.CSSProperties => ({
    display: 'inline-block',
    padding: '9px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: 500,
    cursor: 'pointer',
    border: '1px solid',
    borderColor: variant === 'primary' ? '#38bdf8' : variant === 'danger' ? '#f87171' : '#334155',
    backgroundColor: variant === 'primary' ? '#0c4a6e' : variant === 'danger' ? '#450a0a' : '#0f172a',
    color: variant === 'primary' ? '#38bdf8' : variant === 'danger' ? '#fca5a5' : '#cbd5e1',
    marginRight: '8px',
    marginTop: '4px',
  }),

  banner: (variant: 'error' | 'warn' | 'info'): React.CSSProperties => ({
    padding: '12px 14px',
    borderRadius: '8px',
    marginBottom: '16px',
    fontSize: '14px',
    backgroundColor: variant === 'error' ? '#450a0a' : variant === 'warn' ? '#422006' : '#052e16',
    color: variant === 'error' ? '#fca5a5' : variant === 'warn' ? '#fcd34d' : '#6ee7b7',
    border: `1px solid ${variant === 'error' ? '#7f1d1d' : variant === 'warn' ? '#78350f' : '#14532d'}`,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '8px',
  }),

  label: {
    fontSize: '13px',
    color: '#94a3b8',
    marginBottom: '6px',
    display: 'block',
  } as React.CSSProperties,

  toggle: (active: boolean): React.CSSProperties => ({
    padding: '7px 14px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 500,
    cursor: 'pointer',
    border: '1px solid',
    borderColor: active ? '#38bdf8' : '#334155',
    backgroundColor: active ? '#0c4a6e' : '#0f172a',
    color: active ? '#38bdf8' : '#94a3b8',
    marginRight: '8px',
  }),

  overrideRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '8px 0',
    borderBottom: '1px solid #0f172a',
    fontSize: '13px',
  } as React.CSSProperties,

  monospace: {
    fontFamily: 'monospace',
    fontSize: '12px',
    color: '#64748b',
    wordBreak: 'break-all' as const,
  } as React.CSSProperties,

  confirmPanel: {
    marginTop: '12px',
    padding: '12px',
    borderRadius: '8px',
    backgroundColor: '#0f172a',
    border: '1px solid #334155',
  } as React.CSSProperties,

  successMsg: {
    marginTop: '10px',
    padding: '10px 12px',
    borderRadius: '8px',
    backgroundColor: '#052e16',
    color: '#6ee7b7',
    fontSize: '13px',
    border: '1px solid #14532d',
  } as React.CSSProperties,

  errMsg: {
    marginTop: '10px',
    padding: '10px 12px',
    borderRadius: '8px',
    backgroundColor: '#450a0a',
    color: '#fca5a5',
    fontSize: '13px',
    border: '1px solid #7f1d1d',
  } as React.CSSProperties,
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function Settings() {
  // --- Phase toggle ---
  const [currentPhase, setCurrentPhase] = useState<number>(1)
  useEffect(() => {
    getSetting<number>('currentPhase', 1).then(setCurrentPhase)
  }, [])

  async function handlePhaseChange(phase: number) {
    setCurrentPhase(phase)
    await setSetting('currentPhase', phase)
  }

  // --- Overrides list ---
  const [overrides, setOverrides] = useState<AnnotatedExercise[]>([])
  const [safetySource, setSafetySource] = useState<{ hash: string; date: string } | null>(null)
  useEffect(() => {
    loadExercises().then((list) => {
      setOverrides(list.filter((ex) => ex.safety.confidence === 'override'))
    })
    loadSafetySource().then(setSafetySource)
  }, [])

  // --- Backup nudge ---
  const [showNudge, setShowNudge] = useState(false)
  const [finishedCount, setFinishedCount] = useState<number>(0)
  useEffect(() => {
    async function checkNudge() {
      const count = await getSetting<number>('finishedCount', 0)
      setFinishedCount(count)
      if (count > 0 && count % 5 === 0) {
        const dismissed = await getSetting<number>('backupNudgeDismissedAt', 0)
        if (dismissed !== count) {
          setShowNudge(true)
        }
      }
    }
    checkNudge()
  }, [])

  async function dismissNudge() {
    setShowNudge(false)
    await setSetting('backupNudgeDismissedAt', finishedCount)
  }

  // --- Export ---
  const [exportStatus, setExportStatus] = useState<'idle' | 'done' | 'error'>('idle')

  async function handleExport() {
    try {
      const blob = await exportAll()
      const url = URL.createObjectURL(blob)
      const date = new Date().toISOString().slice(0, 10)
      const a = document.createElement('a')
      a.href = url
      a.download = `rehabgym-backup-${date}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setExportStatus('done')
      // If nudge was showing, dismiss it after successful export
      if (showNudge) dismissNudge()
    } catch {
      setExportStatus('error')
    }
  }

  // --- Import ---
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null)
  const [importRaw, setImportRaw] = useState<string | null>(null)
  const [importStatus, setImportStatus] = useState<'idle' | 'previewing' | 'applying' | 'done' | 'error'>('idle')
  const [importError, setImportError] = useState<string>('')

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async (ev) => {
      const raw = ev.target?.result as string
      try {
        setImportStatus('previewing')
        const preview = await previewImport(raw)
        setImportPreview(preview)
        setImportRaw(raw)
        setImportError('')
      } catch (err) {
        setImportStatus('error')
        setImportError(String(err))
        setImportPreview(null)
      }
    }
    reader.readAsText(file)
    // Reset input so same file can be re-selected
    e.target.value = ''
  }

  async function handleConfirmImport() {
    if (!importRaw) return
    try {
      setImportStatus('applying')
      await applyImport(importRaw)
      setImportStatus('done')
      setImportPreview(null)
      setImportRaw(null)
    } catch (err) {
      setImportStatus('error')
      setImportError(String(err))
    }
  }

  function handleCancelImport() {
    setImportPreview(null)
    setImportRaw(null)
    setImportStatus('idle')
    setImportError('')
  }

  return (
    <div style={s.page}>
      <h1 style={s.h1}>Настройки</h1>

      {/* IndexedDB unavailable banner */}
      {!dbAvailable && (
        <div style={s.banner('error')}>
          <span>
            ⚠️ IndexedDB недоступен (возможно, приватный режим). Тренировки не сохраняются.
          </span>
        </div>
      )}

      {/* Backup nudge */}
      {showNudge && (
        <div style={s.banner('warn')}>
          <span>Пора экспортнуть бэкап — у вас уже {finishedCount} тренировок 💾</span>
          <button
            onClick={dismissNudge}
            style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '16px', padding: '0', flexShrink: 0 }}
            aria-label="Закрыть напоминание"
          >
            ✕
          </button>
        </div>
      )}

      {/* Фаза программы */}
      <div style={s.section}>
        <p style={s.sectionTitle}>Фаза программы</p>
        <span style={s.label}>
          Текущая фаза определяет, какие упражнения показывает библиотека.
          Фаза 1 — скрывает упражнения с тегом «Осторожно».
        </span>
        <div>
          {[1, 2, 3].map((p) => (
            <button
              key={p}
              style={s.toggle(currentPhase === p)}
              onClick={() => handlePhaseChange(p)}
              aria-pressed={currentPhase === p}
            >
              Фаза {p}
            </button>
          ))}
        </div>
      </div>

      {/* Экспорт */}
      <div style={s.section}>
        <p style={s.sectionTitle}>Экспорт данных</p>
        <span style={s.label}>Скачать все тренировки, подходы и настройки в JSON-файл.</span>
        <button style={s.btn('primary')} onClick={handleExport} aria-label="Экспортировать бэкап">
          Скачать бэкап
        </button>
        {exportStatus === 'done' && (
          <div style={s.successMsg}>Файл загружен ✓</div>
        )}
        {exportStatus === 'error' && (
          <div style={s.errMsg}>Ошибка при экспорте. Попробуйте ещё раз.</div>
        )}
      </div>

      {/* Импорт */}
      <div style={s.section}>
        <p style={s.sectionTitle}>Импорт данных</p>
        <span style={s.label}>
          Загрузить бэкап. Данные будут объединены — локальные записи не удаляются.
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          style={{ display: 'none' }}
          aria-label="Файл резервной копии"
          data-testid="import-file-input"
        />
        <button
          style={s.btn('secondary')}
          onClick={() => fileInputRef.current?.click()}
          aria-label="Выбрать файл для импорта"
        >
          Выбрать файл…
        </button>

        {/* Preview + confirm panel */}
        {importStatus === 'previewing' && importPreview && (
          <div style={s.confirmPanel}>
            <p style={{ margin: '0 0 10px', fontSize: '14px', color: '#e2e8f0' }}>
              Добавится: <strong>{importPreview.workouts.added}</strong> тренировок /{' '}
              <strong>{importPreview.setLogs.added}</strong> подходов. Обновится:{' '}
              <strong>{importPreview.workouts.updated}</strong> тренировок /{' '}
              <strong>{importPreview.setLogs.updated}</strong> подходов.
              Локальные данные не удаляются.
            </p>
            <button style={s.btn('primary')} onClick={handleConfirmImport}>
              Подтвердить импорт
            </button>
            <button style={s.btn('secondary')} onClick={handleCancelImport}>
              Отмена
            </button>
          </div>
        )}

        {importStatus === 'applying' && (
          <div style={{ marginTop: '10px', color: '#94a3b8', fontSize: '13px' }}>
            Импорт…
          </div>
        )}

        {importStatus === 'done' && (
          <div style={s.successMsg}>Импорт завершён ✓</div>
        )}

        {importStatus === 'error' && (
          <div style={s.errMsg}>Ошибка: {importError}</div>
        )}
      </div>

      {/* Overrides (read-only) */}
      <div style={s.section}>
        <p style={s.sectionTitle}>Переопределения правил безопасности</p>
        <span style={s.label}>
          Упражнения с ручными правками (confidence = override). Редактировать:{' '}
          <code style={s.monospace}>data/safety-overrides.json</code> (build-time).
        </span>
        {overrides.length === 0 ? (
          <p style={{ fontSize: '13px', color: '#64748b', margin: '8px 0 0' }}>
            Нет переопределений.
          </p>
        ) : (
          <div>
            {overrides.map((ex) => (
              <div key={ex.id} style={s.overrideRow}>
                <TierBadge tier={ex.safety.tier} />
                <span style={{ flex: 1, color: '#e2e8f0' }}>{ex.name}</span>
                <span style={{ fontSize: '12px', color: '#64748b', maxWidth: '200px', textAlign: 'right' as const }}>
                  {ex.safety.reason}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Safety data date/hash */}
        {safetySource && (
          <div style={{ marginTop: '14px', fontSize: '12px', color: '#64748b' }}>
            <span>Данные размечены: </span>
            <strong style={{ color: '#94a3b8' }}>{safetySource.date}</strong>
            <span style={{ marginLeft: '8px' }}>
              hash: <span style={s.monospace}>{safetySource.hash.slice(0, 12)}…</span>
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
