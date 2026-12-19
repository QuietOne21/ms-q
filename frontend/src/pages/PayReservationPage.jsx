import { Navigate, useLocation } from 'react-router-dom';
import PaymentStep from '../components/PaymentStep.jsx';
import usePageTitle from '../usePageTitle.js';

export default function PayReservationPage() {
  usePageTitle('Complete payment');
  const { state } = useLocation();

  if (!state?.reservation) return <Navigate to="/my-reservations" replace />;

  return (
    <>
      <h1 className="page-title">Complete payment</h1>
      <PaymentStep restaurant={state.restaurant} reservation={state.reservation} />
    </>
  );
}