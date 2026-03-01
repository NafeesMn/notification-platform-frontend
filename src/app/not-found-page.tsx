import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function NotFoundPage() {
  return (
    <main className="container flex min-h-[60vh] items-center justify-center py-16">
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>Page not found</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            The requested page does not exist. Return to campaign operations.
          </p>
          <Button asChild>
            <Link to="/campaigns">Back to campaigns</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  )
}

