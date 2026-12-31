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
    title: "Supplier Approval",
    subtitle: "Accept / Reject Queue",
    backDesc:
      "Review submitted registration forms and attached documents, then accept or reject entries with remarks.",
    href: "/modules/supplier-registration?view=approval",
    status: "active",
  },
  {
    id: "module-3",
    code: "03",
    title: "Master Lists",
    subtitle: "Suppliers, Items, Stores & BOM",
    backDesc:
      "Manage approved suppliers, raw materials/finished goods catalog, store locations, and bill of materials.",
    href: "/modules/supplier-registration?view=master",
    status: "active",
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

                    <div className="flip-icon-wrap" aria-hidden="true">
                      {isActive ? (
                        <svg
                          viewBox="0 0 24 24"
                          width="28"
                          height="28"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                          <line x1="16" y1="13" x2="8" y2="13" />
                          <line x1="16" y1="17" x2="8" y2="17" />
                          <line x1="10" y1="9" x2="8" y2="9" />
                        </svg>
                      ) : (
                        <svg
                          className="live-spin"
                          viewBox="0 0 24 24"
                          width="28"
                          height="28"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        >
                          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                        </svg>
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
