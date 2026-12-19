import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import HomePage from './pages/Homepage.jsx';
import RestaurantPage from './pages/RestaurantPage.jsx';
import BookingPage from './pages/BookingPage.jsx';
import MyReservationsPage from './pages/MyReservationPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import PayReservationPage from './pages/PayReservationPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>

        <Route path="/" element={<HomePage />} />
        <Route path="/restaurants/:id" element={<RestaurantPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/restaurants/:id/book" element={<BookingPage />} />
          <Route path="/my-reservations" element={<MyReservationsPage />} />
        </Route>

        <Route path="/pay-reservation" element={<PayReservationPage />} />

        <Route element={<ProtectedRoute role="res_admin" />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}