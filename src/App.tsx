import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { LoaderCircle } from 'lucide-react'
import { AppShell } from './components/layout/AppShell'
import Home from './pages/Home'
import WorkPermitList from './pages/WorkPermitList'
import PermitForm from './pages/PermitForm'
import PermitDetail from './pages/PermitDetail'
import MyWorkArea from './pages/MyWorkArea'

// Heavier, less-used screens load on demand (charts, setup, print).
const Insights = lazy(() => import('./pages/Insights'))
const Setup = lazy(() => import('./pages/Setup'))
const PrintPermit = lazy(() => import('./pages/PrintPermit'))

function Lazy({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-3 py-32 text-[1rem] text-muted">
          <LoaderCircle className="animate-spin text-navy" /> Loading…
        </div>
      }
    >
      {children}
    </Suspense>
  )
}

/** Remount the form whenever the URL changes (Create ↔ Edit, or editing another permit) so no state leaks between them. */
function PermitFormRoute() {
  const { pathname, search } = useLocation()
  return <PermitForm key={pathname + search} />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/work-permits/:id/print"
          element={
            <Lazy>
              <PrintPermit />
            </Lazy>
          }
        />
        <Route element={<AppShell />}>
          <Route index element={<Home />} />
          <Route path="work-permits" element={<WorkPermitList />} />
          <Route path="work-permits/new" element={<PermitFormRoute />} />
          <Route path="work-permits/:id" element={<PermitDetail />} />
          <Route path="work-permits/:id/edit" element={<PermitFormRoute />} />
          <Route
            path="insights"
            element={
              <Lazy>
                <Insights />
              </Lazy>
            }
          />
          <Route
            path="setup"
            element={
              <Lazy>
                <Setup />
              </Lazy>
            }
          />
          <Route path="my-work-area" element={<MyWorkArea />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
