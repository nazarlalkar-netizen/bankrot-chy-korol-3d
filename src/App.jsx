import { Suspense, lazy } from 'react';

const BroadcastScreen = lazy(() => import('./components/BroadcastScreen.jsx'));
const AdminConsole = lazy(() => import('./components/AdminConsole.jsx'));

export default function App() {
  const path = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '/';
  const isAdmin = path.startsWith('/admin');

  return (
    <Suspense
      fallback={
        <div className="font-display grid min-h-[100dvh] place-items-center bg-[#05070f] text-xs font-extrabold tracking-widest text-amber-300">
          ЗАВАНТАЖЕННЯ СТУДІЇ 3D…
        </div>
      }
    >
      {isAdmin ? <AdminConsole /> : <BroadcastScreen />}
    </Suspense>
  );
}
