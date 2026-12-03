import { permissions, roles } from '@/lib/domain';
import { ShieldCheck, Check, Minus } from 'lucide-react';
export function Roles() {
  return (
    <>
      <div className="page-title">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>Roles & Permissions</h1>
          <p>Clear responsibilities. Enforced on the server and database.</p>
        </div>
        <ShieldCheck size={30} />
      </div>
      <div className="info-banner">
        Assign roles through Admin Users. Role definitions are reviewed in code and database
        policies; customer profiles cannot grant administrative access.
      </div>
      <section className="panel table-scroll">
        <table>
          <thead>
            <tr>
              <th>Resource</th>
              {roles.map((r) => (
                <th key={r}>{r.replaceAll('_', ' ')}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(permissions).map(([key, rs]) => (
              <tr key={key}>
                <td>{key.replaceAll('_', ' ')}</td>
                {roles.map((r) => (
                  <td key={r}>
                    {r === 'super_admin' || rs.includes(r) ? (
                      <Check size={17} aria-label="Allowed" />
                    ) : (
                      <Minus size={15} aria-label="Restricted" />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
