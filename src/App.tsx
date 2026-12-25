import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { AppProviders } from './contexts/AppProviders'
import { isSupabaseConfigured } from './lib/supabase'
import { Shell } from './features/shell/Shell'
import { RequireAuth } from './features/auth/RequireAuth'
import { LoginPage } from './features/auth/LoginPage'
import { QuestsPage } from './features/quests/QuestsPage'
import { FocusPage } from './features/focus/FocusPage'
import { DaysPage } from './features/days/DaysPage'
import { GoalsPage } from './features/goals/GoalsPage'
import { ShopPage } from './features/shop/ShopPage'
import { FamilyHqPage } from './features/family-hq/FamilyHqPage'
import { CreaturePage } from './features/creature/CreaturePage'
import { CafePage } from './features/cafe/CafePage'
import { ReadPage } from './features/read/ReadPage'
import { SpellGameLayout, SpellHome } from './features/spell/SpellHome'
import { SpellPage } from './features/spell/SpellPage'
import { TrickyWordsPage } from './features/spell/TrickyWordsPage'
import { WordMachinePage } from './features/spell/WordMachinePage'
import { SoundsPage } from './features/read/SoundsPage'
import { PreviewGallery } from './features/preview/PreviewGallery'
import { SpriteGalleryPage } from './features/preview/SpriteGalleryPage'

const router = createBrowserRouter(
  [
    { path: 'login', element: <LoginPage /> },
    {
      element: <RequireAuth />,
      children: [
        {
          element: <Shell />,
          children: [
            { index: true, element: <Navigate to="/quests" replace /> },
            { path: 'quests', element: <QuestsPage /> },
            { path: 'focus', element: <FocusPage /> },
            { path: 'days', element: <DaysPage /> },
            { path: 'creature', element: <CreaturePage /> },
            { path: 'cafe', element: <CafePage /> },
            { path: 'read', element: <ReadPage /> },
            { path: 'spell', element: <SpellHome /> },
            {
              path: 'spell',
              element: <SpellGameLayout />,
              children: [
                { path: 'rocket', element: <SpellPage /> },
                { path: 'machine', element: <WordMachinePage /> },
                { path: 'tricky', element: <TrickyWordsPage /> },
              ],
            },
            { path: 'goals', element: <GoalsPage /> },
            { path: 'shop', element: <ShopPage /> },
            { path: 'family', element: <FamilyHqPage /> },
            // Design-system preview gallery — dev/QA tool, stays out of the nav.
            { path: 'preview', element: <PreviewGallery /> },
            // Sprite-sheet art iteration gallery — dev tool, stays out of the nav.
            { path: 'sprites', element: <SpriteGalleryPage /> },
            // Phonics audition — dev tool, stays out of the nav.
            { path: 'sounds', element: <SoundsPage /> },
          ],
        },
      ],
    },
  ],
  { future: { v7_relativeSplatPath: true } },
)

export default function App() {
  // BAK-337: client seam is importable; feature contexts swap in BAK-338+.
  if (import.meta.env.DEV && isSupabaseConfigured()) {
    console.info('[supabase] configured')
  }
  return (
    <AppProviders>
      <RouterProvider router={router} future={{ v7_startTransition: true }} />
    </AppProviders>
  )
}
