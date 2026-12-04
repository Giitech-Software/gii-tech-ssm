export default function AppLoadingScreen() {
  return (
    <main className="app-loading-screen" aria-live="polite" aria-busy="true">
      <div className="app-loading-ribbon app-loading-ribbon-one" aria-hidden="true" />
      <div className="app-loading-ribbon app-loading-ribbon-two" aria-hidden="true" />
      <div className="app-loading-ribbon app-loading-ribbon-three" aria-hidden="true" />
      <div className="app-loading-ribbon app-loading-ribbon-four" aria-hidden="true" />
      <section className="app-loading-content">
        <img className="app-loading-logo" src="/web-app-manifest-512x512.png" alt="ASTEM SSM logo" />
        <p className="app-loading-welcome">Welcome to</p>
        <h1 className="app-loading-title">The Smart</h1>
        <h2 className="app-loading-title app-loading-title-accent">School Manager</h2>
        <div className="app-loading-progress" role="progressbar" aria-label="Loading ASTEM-SSM" aria-valuemin={0} aria-valuemax={100}>
          <span className="app-loading-progress-value" />
        </div>
        <p className="app-loading-powered">Powered by</p>
        <p className="app-loading-brand">ASTEM Software Lab</p>
      </section>
      <p className="sr-only">Loading your role dashboard</p>
    </main>
  );
}
