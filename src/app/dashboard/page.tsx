import Link from "next/link";
import { redirect } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";

export const dynamic = "force-dynamic";

interface ModuleItem {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  backDesc: string;
  href?: string;
  status: "active" | "progress";
}

const MODULES: ModuleItem[] = [
  {
    id: "supplier-registration",
    code: "01",
    title: "Supplier Registration Form",
    subtitle: "Vendor Onboarding",
    backDesc:
      "Register new suppliers, capture business & contact details, and manage active onboarding records.",
    href: "/modules/supplier-registration",
    status: "active",
  },
  {
    id: "module-2",
    code: "02",
    title: "Under Progress",
    subtitle: "Module 02",
    backDesc:
      "This module is currently under development and will be available for operations soon.",
    status: "progress",
  },
  {
    id: "module-3",
    code: "03",
    title: "Under Progress",
    subtitle: "Module 03",
    backDesc:
      "This module is currently under development and will be available for operations soon.",
    status: "progress",
  },
];

export default async function DashboardPage() {
  const authed = await isAuthenticated();
  if (!authed) {
    redirect("/");
  }

  return (
    <div className="menu-scene">
      <div className="ambient-grid" aria-hidden="true" />
      <div className="ambient-orb orb-1" aria-hidden="true" />
      <div className="ambient-orb orb-2" aria-hidden="true" />

      {/* Floating Glass Navbar */}
      <div className="glass-nav-wrap">
        <header className="glass-nav">
          <Link href="/dashboard" className="glass-brand">
            <img src="/logo.jpg" alt="YFT System Logo" className="glass-logo" />
            <div className="glass-brand-text">
              <span className="glass-brand-title">YFT SYSTEM</span>
              <span className="glass-brand-sub">Supplier Management</span>
            </div>
          </Link>

          <div className="glass-center-pill">
            <span className="nav-status-dot" />
            <span>System Menu</span>
          </div>

          <div className="glass-actions">
            <LogoutButton />
          </div>
        </header>
      </div>

      {/* Main Content */}
      <main className="flip-main">
        <div className="flip-heading">
          <h1>Select a Module</h1>
          <p>Hover over any card to view details and launch</p>
        </div>

        <section className="flip-grid" aria-label="System modules">
          {MODULES.map((mod) => {
            const isActive = mod.status === "active";

            return (
              <div
                key={mod.id}
                className={`flip-card${isActive ? " is-active" : " is-progress"}`}
                tabIndex={0}
              >
                <div className="flip-card-inner">
                  {/* FRONT */}
                  <div className="flip-face flip-front">
                    <div className="flip-front-top">
                      <span className="flip-code">{mod.code}</span>
                      {isActive ? (
                        <span className="module-badge badge-live">
                          <span className="live-dot-green" />
                          Active
                        </span>
                      ) : (
                        <span className="module-badge badge-progress">
                          <span className="live-dot-amber" />
                          In Progress
                        </span>
                      )}
                    </div>

                    <div
                      className={`flip-icon-wrap${isActive ? " is-form-3d" : " is-construction-3d"}`}
                      aria-hidden="true"
                    >
                      {isActive ? (
                        <div className="f3d-scene">
                          <div className="f3d-shadow" />
                          <div className="f3d-board">
                            <div className="f3d-clip" />
                            <div className="f3d-paper">
                              <span className="f3d-line l1" />
                              <span className="f3d-line l2" />
                              <span className="f3d-line l3" />
                              <span className="f3d-sign" />
                            </div>
                          </div>
                          <div className="f3d-badge">
                            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M3.5 8.5l3 3 6-6.5" />
                            </svg>
                          </div>
                        </div>
                      ) : (
                        <div className="c3d-scene">
                          <div className="c3d-shadow" />
                          <div className="c3d-object">
                            <div className="c3d-beacons">
                              <span className="c3d-beacon b-left" />
                              <span className="c3d-beacon b-right" />
                            </div>
                            <div className="c3d-board">
                              <div className="c3d-stripes" />
                              <div className="c3d-gloss" />
                            </div>
                            <div className="c3d-legs">
                              <span className="c3d-leg" />
                              <span className="c3d-leg" />
                            </div>
                          </div>
                          <div className="c3d-cone">
                            <span className="c3d-cone-stripe" />
                            <span className="c3d-cone-base" />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flip-front-body">
                      <h2 className="flip-title">{mod.title}</h2>
                      <p className="flip-subtitle">{mod.subtitle}</p>
                    </div>

                    <div className="flip-hint">
                      <span>Hover to flip</span>
                      <svg
                        viewBox="0 0 24 24"
                        width="14"
                        height="14"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                        <polyline points="21 3 21 9 15 9" />
                      </svg>
                    </div>
                  </div>

                  {/* BACK */}
                  <div className="flip-face flip-back">
                    <div className="flip-back-top">
                      <span className="flip-back-code">MODULE {mod.code}</span>
                      <span className="flip-back-dot" />
                    </div>

                    <div className="flip-back-body">
                      <h3 className="flip-back-title">{mod.title}</h3>
                      <p className="flip-back-desc">{mod.backDesc}</p>

                      {!isActive && (
                        <div className="progress-track" aria-hidden="true">
                          <span className="progress-shimmer" />
                        </div>
                      )}
                    </div>

                    <div className="flip-back-footer">
                      {isActive && mod.href ? (
                        <Link href={mod.href} className="flip-open-btn">
                          <span>OPEN MODULE</span>
                          <svg
                            viewBox="0 0 24 24"
                            width="15"
                            height="15"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                          >
                            <path d="M5 12h14M13 5l7 7-7 7" />
                          </svg>
                        </Link>
                      ) : (
                        <span className="flip-soon-pill">COMING SOON</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
