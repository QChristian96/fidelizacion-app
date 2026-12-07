import { Route, Routes } from 'react-router'

import { AdminReviewPage } from '../features/admin/AdminReviewPage'
import { AccountPage } from '../features/auth/AccountPage'
import { LoginPage } from '../features/auth/LoginPage'
import { RegisterPage } from '../features/auth/RegisterPage'
import { BusinessPanelPage } from '../features/business/BusinessPanelPage'
import { RegisterBusinessPage } from '../features/business/RegisterBusinessPage'
import { AboutPage } from '../features/about/AboutPage'
import { HomePage } from '../features/home/HomePage'
import { CustomerActivityPage } from '../features/join/CustomerActivityPage'
import { CustomerCardsPage } from '../features/join/CustomerCardsPage'
import { JoinPage } from '../features/join/JoinPage'
import { NotFoundPage } from '../features/not-found/NotFoundPage'
import { EmployeeAccessPage } from '../features/employee/EmployeeAccessPage'
import { AppLayout } from './AppLayout'

export function App() {
  return (
    <Routes>
      <Route path="empleado" element={<EmployeeAccessPage />} />
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="proyecto" element={<AboutPage />} />
        <Route path="ingresar" element={<LoginPage />} />
        <Route path="registro" element={<RegisterPage />} />
        <Route path="cuenta" element={<AccountPage />} />
        <Route path="negocios/nuevo" element={<RegisterBusinessPage />} />
        <Route path="panel" element={<BusinessPanelPage />} />
        <Route path="panel/:businessId" element={<BusinessPanelPage />} />
        <Route path="admin" element={<AdminReviewPage />} />
        <Route path="actividad" element={<CustomerActivityPage />} />
        <Route path="tarjetas" element={<CustomerCardsPage />} />
        <Route path="tarjetas/:businessId" element={<CustomerCardsPage />} />
        <Route path="unirse" element={<JoinPage />} />
        <Route path="unirse/:businessId" element={<JoinPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
