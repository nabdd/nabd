import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Landing from '@/pages/Landing'
import DonorProfile from '@/pages/DonorProfile'
import { RequireAuth } from '@/lib/auth'

const Join = lazy(() => import('@/pages/Join'))
const JoinSuccess = lazy(() => import('@/pages/JoinSuccess'))
const Login = lazy(() => import('@/pages/Login'))
const WhatsAppDemo = lazy(() => import('@/pages/WhatsAppDemo'))
const AppLayout = lazy(() => import('@/pages/app/AppLayout'))
const Requests = lazy(() => import('@/pages/app/Requests'))
const NewRequest = lazy(() => import('@/pages/app/NewRequest'))
const RequestTracking = lazy(() => import('@/pages/app/RequestTracking'))
const Donors = lazy(() => import('@/pages/app/Donors'))
const DonorDetail = lazy(() => import('@/pages/app/DonorDetail'))
const Drives = lazy(() => import('@/pages/app/Drives'))
const NewDrive = lazy(() => import('@/pages/app/Drives').then((m) => ({ default: m.NewDrive })))
const DriveDetail = lazy(() => import('@/pages/app/DriveDetail'))
const Templates = lazy(() => import('@/pages/app/Templates'))
const Reports = lazy(() => import('@/pages/app/Reports'))
const Settings = lazy(() => import('@/pages/app/Settings'))
const Admin = lazy(() => import('@/pages/Admin'))

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function Fallback() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-bg" role="status" aria-label="Loading">
      <div className="skeleton h-3 w-40" />
    </div>
  )
}

export default function App() {
  return (
    <>
      <ScrollTop />
      <Suspense fallback={<Fallback />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/join" element={<Join />} />
          <Route path="/join/success" element={<JoinSuccess />} />
          <Route path="/login" element={<Login />} />
          <Route path="/donor" element={<DonorProfile />} />
          <Route path="/whatsapp" element={<WhatsAppDemo />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/app" element={<RequireAuth><AppLayout /></RequireAuth>}>
            <Route index element={<Requests />} />
            <Route path="requests/new" element={<NewRequest />} />
            <Route path="requests/:id" element={<RequestTracking />} />
            <Route path="donors" element={<Donors />} />
            <Route path="donors/:id" element={<DonorDetail />} />
            <Route path="drives" element={<Drives />} />
            <Route path="drives/new" element={<NewDrive />} />
            <Route path="drives/:id" element={<DriveDetail />} />
            <Route path="templates" element={<Templates />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/app" replace />} />
          </Route>
          <Route path="*" element={<Landing />} />
        </Routes>
      </Suspense>
    </>
  )
}
