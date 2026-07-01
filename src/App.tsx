import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { PreviewGallery } from './features/preview/PreviewGallery'

// Routing skeleton. Feature surfaces (quests/focus/days/shop/family/auth) land in
// later issues; for now the app boots straight into the design-system preview gallery.
const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/preview" replace /> },
  { path: '/preview', element: <PreviewGallery /> },
])

export default function App() {
  return <RouterProvider router={router} />
}
