'use client';
import { Button } from '@/components/ui/button';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="error-page">
      <h1>We couldn’t load this page.</h1>
      <p>Your changes have not been submitted. Check your connection and backend configuration.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
