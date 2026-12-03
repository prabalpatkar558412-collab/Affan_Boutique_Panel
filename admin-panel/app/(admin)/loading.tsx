export default function Loading() {
  return (
    <div aria-label="Loading page" className="loading-skeleton">
      <div className="skeleton title-skeleton" />
      <div className="stat-grid">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="skeleton stat-skeleton" />
        ))}
      </div>
      <div className="skeleton chart-skeleton" />
    </div>
  );
}
