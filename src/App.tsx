import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { FamilyProvider } from './contexts/FamilyContext'
import { AppSettingsProvider } from './contexts/AppSettingsContext'
import { PreviewGallery } from './features/preview/PreviewGallery'

// Routing skeleton. Feature surfaces (quests/focus/days/shop/family) land in the shell
// PR; for now the app boots into the design-system preview gallery.
const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/preview" replace /> },
  { path: '/preview', element: <PreviewGallery /> },
])

export default function App() {
  return (
    <AuthProvider>
      <FamilyProvider>
        <AppSettingsProvider>
          <RouterProvider router={router} />
        </AppSettingsProvider>
      </FamilyProvider>
    </AuthProvider>
  )
}
