import { Suspense, lazy } from 'react';

const BroadcastScreen = lazy(() => import('./components/BroadcastScreen.jsx'));
const AdminConsole = lazy(() => import('./components/AdminConsole.jsx'));

export default function App() {
  const path = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '/';
  const isAdmin = path.startsWith('/admin');

  return (
    <Suspense
      fallback={
        <div className="grid min-h-[100dvh] place-items-center bg-[#050612] text-xs font-bold tracking-widest text-cyan-300">
          ЗАВАНТАЖЕННЯ СТУДІЇ 3D…
        </div>
      }
    >
      {isAdmin ? <AdminConsole /> : <BroadcastScreen />}
    </Suspense>
  );
}
