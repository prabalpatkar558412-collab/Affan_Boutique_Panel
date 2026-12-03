import { Database, KeyRound, ShieldCheck, Smartphone } from 'lucide-react';
import { connectionStatus } from '@/lib/connection';
import { ConnectionCheck } from '@/components/connection-check';
export default async function Setup() {
  const status = await connectionStatus();
  const connected = status.verified;
  return (
    <>
      <div className="page-title">
        <div>
          <p className="eyebrow">YOUR STORE, CONNECTED</p>
          <h1>Connection & Setup</h1>
          <p>A secure foundation for the next chapter of Affan Boutique.</p>
        </div>
        <Database size={30} />
      </div>
      <section className="panel setup-intro">
        <ConnectionCheck initial={status} />
        <span className={`badge ${connected ? 'published' : 'draft'}`}>
          {connected ? 'Environment configured' : 'Configuration required'}
        </span>
        <h2>
          {connected
            ? 'Your backend configuration is present.'
            : 'Let’s bring your boutique online.'}
        </h2>
        <p>
          The supplied repository has local demonstration data and reserved backend folders. This
          application never substitutes sample sales, customers or successful transactions for real
          business data.
        </p>
      </section>
      <div className="setup-grid">
        {[
          {
            icon: Database,
            title: '1. Prepare the shared database',
            text: 'Use your existing Supabase project for both apps. Inspect its existing tables first. Review migrations 001 and 002; apply 001 only if the reserved backend has no schema. Never apply an initial migration over an existing incompatible schema.',
          },
          {
            icon: KeyRound,
            title: '2. Configure the environment',
            text: 'Copy .env.example to .env.local. Set SUPABASE_URL, SUPABASE_ANON_KEY and APP_URL. The admin uses the anonymous key with a verified user session and RLS. No service-role key is needed.',
          },
          {
            icon: ShieldCheck,
            title: '3. Create your first administrator',
            text: 'Create an Auth user through Supabase, then insert its UUID into public.admin_users with the super_admin role using the SQL editor. Customer accounts have no admin access by default.',
          },
          {
            icon: Smartphone,
            title: '4. Connect the customer application',
            text: 'The existing mobile application still uses local adapters. Shared catalogue, checkout, customer authentication and dynamic home/splash configuration need integration before admin changes can appear on devices. See INTEGRATION.md for the exact current boundary.',
          },
        ].map((s) => (
          <section className="panel setup-step" key={s.title}>
            <s.icon size={25} />
            <h2>{s.title}</h2>
            <p>{s.text}</p>
          </section>
        ))}
      </div>
      <section className="panel setup-intro">
        <h2>Independent deployment</h2>
        <p>
          Select <code>admin-panel</code> as the Vercel root directory, configure the three
          environment variables and run the production build. Configure the Auth Site URL and
          allowed reset redirect to your deployment’s <code>/auth/confirm</code> URL.
        </p>
        <pre>
          npm ci{'\n'}npm run dev{'\n'}npm run typecheck{'\n'}npm run lint{'\n'}npm test{'\n'}npm
          run build
        </pre>
      </section>
    </>
  );
}
