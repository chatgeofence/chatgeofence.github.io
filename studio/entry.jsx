import React, { useEffect, useState, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { db } from './cloud'
import { Brand } from './Pages'
import './style.css'
import './studio.css'
import Landing from './Landing'
const Workspace = lazy(() => import('./main.jsx'))
function Root() {
  const [user, auth] = useState()
  const [page, navigate] = useState(() => location.hash.slice(1))
  useEffect(() => {
    const onNav = () => navigate(location.hash.slice(1))
    window.addEventListener('hashchange', onNav)
    const { data } = db.auth.onAuthStateChange((event, session) =>
      auth(session?.user || null),
    )
    const query = new URLSearchParams(location.search)
    const code = query.get('code')
    const fragment = new URLSearchParams(location.hash.slice(1))
    const failed = [query, fragment].some(
      (params) => params.has('error_description') || params.has('error_code'),
    )
    if (code || failed) {
      history.replaceState(null, '', location.pathname)
      const finish = (p) => {
        history.replaceState(null, '', location.pathname + '#' + p)
        navigate(p)
      }
      if (code && !failed)
        db.auth
          .exchangeCodeForSession(code)
          .then(({ data, error }) =>
            finish(
              error
                ? 'auth-error'
                : data.redirectType === 'recovery'
                  ? 'recovery'
                  : 'dashboard',
            ),
          )
          .catch(() => finish('auth-error'))
      else finish('auth-error')
    }
    return () => {
      window.removeEventListener('hashchange', onNav)
      data.subscription.unsubscribe()
    }
  }, [])
  const home =
    !page || page === 'home' || page === 'early-access' || page === 'feedback'
  useEffect(() => {
    document.title = home
      ? 'Geofence.chat · Interactive maps for real places'
      : page.startsWith('templates')
        ? 'Templates · Geofence.chat'
        : 'Geofence.chat · Studio'
    if (
      !['early-access', 'feedback'].includes(page) &&
      !page.startsWith('templates/')
    )
      window.scrollTo(0, 0)
  }, [home, page])
  if (home) return <Landing user={user} page={page} />
  const waiting = (
    <div className="loading">
      <Brand />
    </div>
  )
  if (user === undefined && !page.startsWith('play/')) return waiting
  return (
    <Suspense fallback={waiting}>
      <Workspace page={page} user={user} />
    </Suspense>
  )
}
createRoot(document.getElementById('root')).render(<Root />)
