import { Link, useRouteError } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function RouteErrorBoundary() {
  const error = useRouteError()
  const message =
    error instanceof Error ? error.message : 'Unexpected route error occurred'

  return (
    <main className="container flex min-h-[60vh] items-center justify-center py-16">
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Something went wrong</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">{message}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/campaigns">Go to campaigns</Link>
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                window.location.reload()
              }}
            >
              Reload
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}

