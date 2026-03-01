import { Navigate, createBrowserRouter } from 'react-router-dom'

import { AppLayout } from '@/app/app-layout'
import { NotFoundPage } from '@/app/not-found-page'
import { RouteErrorBoundary } from '@/app/route-error-boundary'
import { CampaignCreatePage } from '@/features/campaign-create/campaign-create-page'
import { CampaignDetailPage } from '@/features/campaign-detail/campaign-detail-page'
import { CampaignListPage } from '@/features/campaigns/campaign-list-page'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        index: true,
        element: <Navigate to="/campaigns" replace />,
      },
      {
        path: 'campaigns',
        element: <CampaignListPage />,
      },
      {
        path: 'campaigns/new',
        element: <CampaignCreatePage />,
      },
      {
        path: 'campaigns/:id',
        element: <CampaignDetailPage />,
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
])

