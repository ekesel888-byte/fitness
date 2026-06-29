import { Routes, Route, NavLink } from 'react-router-dom'
import ExerciseList from './features/library/ExerciseList.tsx'
import ExerciseDetail from './features/library/ExerciseDetail.tsx'
import WorkoutBuilder from './features/workout/WorkoutBuilder.tsx'
import ActiveSession from './features/workout/ActiveSession.tsx'
import SessionWrapUp from './features/workout/SessionWrapUp.tsx'
import History from './features/history/History.tsx'
import Settings from './features/settings/Settings.tsx'
import { WorkoutProvider } from './features/workout/workoutStore.tsx'

const navStyle: React.CSSProperties = {
  position: 'fixed',
  bottom: 0,
  left: 0,
  right: 0,
  display: 'flex',
  justifyContent: 'space-around',
  backgroundColor: '#0f172a',
  borderTop: '1px solid #1e293b',
  padding: '10px 0 env(safe-area-inset-bottom)',
}

const linkStyle: React.CSSProperties = {
  color: '#94a3b8',
  textDecoration: 'none',
  fontSize: '12px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '2px',
  padding: '4px 16px',
}

const activeLinkStyle: React.CSSProperties = {
  ...linkStyle,
  color: '#38bdf8',
}

export default function App() {
  return (
    <WorkoutProvider>
      <div style={{ backgroundColor: '#0f172a', minHeight: '100vh', color: '#e2e8f0', paddingBottom: '60px' }}>
        <Routes>
          <Route path="/" element={<ExerciseList />} />
          <Route path="/exercise/:id" element={<ExerciseDetail />} />
          <Route path="/workout" element={<WorkoutBuilder />} />
          <Route path="/session" element={<ActiveSession />} />
          <Route path="/wrapup" element={<SessionWrapUp />} />
          <Route path="/history" element={<History />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>

        <nav style={navStyle}>
          <NavLink
            to="/"
            end
            style={({ isActive }) => isActive ? activeLinkStyle : linkStyle}
          >
            <span>📚</span>
            <span>Библиотека</span>
          </NavLink>
          <NavLink
            to="/workout"
            style={({ isActive }) => isActive ? activeLinkStyle : linkStyle}
          >
            <span>🏋️</span>
            <span>Тренировка</span>
          </NavLink>
          <NavLink
            to="/history"
            style={({ isActive }) => isActive ? activeLinkStyle : linkStyle}
          >
            <span>📊</span>
            <span>История</span>
          </NavLink>
          <NavLink
            to="/settings"
            style={({ isActive }) => isActive ? activeLinkStyle : linkStyle}
          >
            <span>⚙️</span>
            <span>Настройки</span>
          </NavLink>
        </nav>
      </div>
    </WorkoutProvider>
  )
}
