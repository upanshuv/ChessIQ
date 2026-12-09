import { NavLink, Route, Routes } from 'react-router-dom'
import Play from './pages/Play'
import Placeholder from './pages/Placeholder'

const SECTIONS = [
  { path: '/', label: 'Dashboard', stage: 3, note: 'Ratings, statistics and recommendations. Needs accounts and saved games.' },
  { path: '/play', label: 'Play' },
  { path: '/learn', label: 'Learn', stage: 2, note: 'Interactive opening lessons.' },
  { path: '/puzzles', label: 'Puzzles', stage: 2, note: 'Tactical training and Puzzle Elo.' },
  { path: '/analyze', label: 'Analyze', stage: 5, note: 'Stockfish review of completed games.' },
  { path: '/friends', label: 'Friends', stage: 4, note: 'Friend requests, profiles and private leaderboards.' },
  { path: '/profile', label: 'Profile', stage: 3, note: 'Your public profile and achievements.' },
  { path: '/settings', label: 'Settings', stage: 3, note: 'Account and privacy settings.' },
]

export default function App() {
  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <div className="brand">Chess Coach</div>
        {SECTIONS.map(s => (
          <NavLink key={s.path} to={s.path} end={s.path === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            {s.label}
          </NavLink>
        ))}
        <div className="credit">
          Engine: <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noreferrer">Stockfish</a> (GPL-3.0)
        </div>
      </nav>
      <main className="main">
        <Routes>
          <Route path="/play" element={<Play />} />
          {SECTIONS.filter(s => s.stage).map(s => (
            <Route key={s.path} path={s.path} element={<Placeholder title={s.label} stage={s.stage!} note={s.note!} />} />
          ))}
        </Routes>
      </main>
    </div>
  )
}
