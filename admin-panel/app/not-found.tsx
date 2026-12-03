import Link from 'next/link';
export default function Missing() {
  return (
    <div className="error-page">
      <h1>Page not found</h1>
      <p>This workspace page doesn’t exist.</p>
      <Link className="button primary" href="/dashboard">
        Return to dashboard
      </Link>
    </div>
  );
}
