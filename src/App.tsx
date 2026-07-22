import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { FamilyProvider } from './contexts/FamilyContext'
import { AppSettingsProvider } from './contexts/AppSettingsContext'
import { Shell } from './features/shell/Shell'
import { QuestsPage } from './features/quests/QuestsPage'
import { FocusPage } from './features/focus/FocusPage'
import { DaysPage } from './features/days/DaysPage'
import { ShopPage } from './features/shop/ShopPage'
import { FamilyHqPage } from './features/family-hq/FamilyHqPage'
import { CreaturePage } from './features/creature/CreaturePage'
import { PreviewGallery } from './features/preview/PreviewGallery'
import { SpriteGalleryPage } from './features/preview/SpriteGalleryPage'

const router = createBrowserRouter(
  [
    {
      element: <Shell />,
      children: [
        { index: true, element: <Navigate to="/quests" replace /> },
        { path: 'quests', element: <QuestsPage /> },
        { path: 'focus', element: <FocusPage /> },
        { path: 'days', element: <DaysPage /> },
        { path: 'creature', element: <CreaturePage /> },
        { path: 'shop', element: <ShopPage /> },
        { path: 'family', element: <FamilyHqPage /> },
        // Design-system preview gallery — dev/QA tool, stays out of the nav.
        { path: 'preview', element: <PreviewGallery /> },
        // Sprite-sheet art iteration gallery — dev tool, stays out of the nav.
        { path: 'sprites', element: <SpriteGalleryPage /> },
      ],
    },
  ],
  { future: { v7_relativeSplatPath: true } },
)

export default function App() {
  return (
    <AuthProvider>
      <FamilyProvider>
        <AppSettingsProvider>
          <RouterProvider router={router} future={{ v7_startTransition: true }} />
        </AppSettingsProvider>
      </FamilyProvider>
    </AuthProvider>
  )
}
