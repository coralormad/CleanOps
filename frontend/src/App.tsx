import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './hooks/AuthProvider'
import { Login } from './pages/Login'
import { ProtectedRoute } from './routes/ProtectedRoute'
import { AdminLayout } from './layout/AdminLayout'
import { DashboardPage } from './pages/admin/DashboardPage'
import { EnVivoPage } from './pages/admin/EnVivoPage'
import { EmpleadasPage } from './pages/admin/EmpleadasPage'
import { FichajesPage } from './pages/admin/FichajesPage'
import { SolicitudesPage } from './pages/admin/SolicitudesPage'
import { InformesPage } from './pages/admin/InformesPage'
import { ReposicionPage } from './pages/admin/ReposicionPage'
import { PreciosPage } from './pages/admin/PreciosPage'
import { ConfiguracionPage } from './pages/admin/ConfiguracionPage'
import { EmployeeLayout } from './layout/EmployeeLayout'
import { FicharPage } from './pages/employee/FicharPage'
import { HorarioPage } from './pages/employee/HorarioPage'
import { HistorialPage } from './pages/employee/HistorialPage'
import { ReposicionEmpleadaPage } from './pages/employee/ReposicionPage'
import { InspeccionPage } from './pages/employee/InspeccionPage'
import { ClientePage } from './pages/cliente/ClientePage'
import { JustificantesPage } from './pages/employee/JustificantesPage'
import { AyudaPage } from './pages/AyudaPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/cliente"
            element={
              <ProtectedRoute rolesPermitidos={['cliente']}>
                <ClientePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/"
            element={
              <ProtectedRoute rolesPermitidos={['empleada']}>
                <EmployeeLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/fichar" replace />} />
            <Route path="fichar" element={<FicharPage />} />
            <Route path="horario" element={<HorarioPage />} />
            <Route path="historial" element={<HistorialPage />} />
            <Route path="justificantes" element={<JustificantesPage />} />
            <Route path="reposicion" element={<ReposicionEmpleadaPage />} />
            <Route path="inspeccion" element={<InspeccionPage />} />
            <Route path="ayuda" element={<AyudaPage rol="empleada" />} />
          </Route>

          <Route
            path="/admin"
            element={
              <ProtectedRoute rolesPermitidos={['supervisor', 'gerencia']}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="en-vivo" element={<EnVivoPage />} />
            <Route path="empleadas" element={<EmpleadasPage />} />
            <Route path="fichajes" element={<FichajesPage />} />
            <Route path="solicitudes" element={<SolicitudesPage />} />
            <Route path="informes" element={<InformesPage />} />
            <Route path="reposicion" element={<ReposicionPage />} />
            <Route path="precios" element={<PreciosPage />} />
            <Route path="configuracion" element={<ConfiguracionPage />} />
            <Route path="ayuda" element={<AyudaPage rol="admin" />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}