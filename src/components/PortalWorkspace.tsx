"use client";

import Link from "next/link";
import { useState } from "react";
import LogoutButton from "@/components/LogoutButton";
import ShareFormButton from "@/components/ShareFormButton";
import SupplierRegistrationDisplay from "@/components/SupplierRegistrationDisplay";
import SuppliersTableSection from "@/components/SuppliersTableSection";

export default function PortalWorkspace() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="portal-shell">
      <div className="ambient-grid" aria-hidden="true" />

      {/* Modern Glass Header (Single Logo + Share Form) */}
      <header className="portal-header">
        <div className="portal-header-left">
          <button
            type="button"
            className="portal-menu-btn"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label="Toggle navigation"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>

          <Link href="/dashboard" className="portal-brand">
            <img src="/logo.jpg" alt="YFT Logo" className="portal-brand-logo" />
            <div>
              <div className="portal-brand-title">YATHARTHA YANTRA UDYOG</div>
              <div className="portal-brand-sub">Automotive Supplier Lifecycle</div>
            </div>
          </Link>
        </div>

        <div className="portal-header-right">
          <ShareFormButton />
          <div className="portal-admin-chip">
            <span className="portal-avatar" aria-hidden="true">A</span>
            <div className="portal-admin-info">
              <span className="portal-admin-name">Portal Administrator</span>
              <span className="portal-admin-role">ADMIN</span>
            </div>
          </div>
          <LogoutButton />
        </div>
      </header>

      {/* Edge-to-edge Workspace */}
      <div className="portal-body">
        <aside className={`portal-sidebar${sidebarOpen ? " is-open" : ""}`}>
          <div className="portal-sidebar-top">
            <div className="portal-nav-section">
              <span className="portal-nav-heading">Navigation</span>
              <nav className="portal-nav" aria-label="Supplier Lifecycle Modules">
                <Link href="/dashboard" className="portal-nav-item">
                  <span className="portal-nav-icon">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="3" width="7" height="7" rx="1.5" />
                      <rect x="14" y="3" width="7" height="7" rx="1.5" />
                      <rect x="3" y="14" width="7" height="7" rx="1.5" />
                      <rect x="14" y="14" width="7" height="7" rx="1.5" />
                    </svg>
                  </span>
                  <span className="portal-nav-label">Dashboard</span>
                </Link>

                <button type="button" className="portal-nav-item is-active">
                  <span className="portal-nav-icon">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="16" y1="13" x2="8" y2="13" />
                      <line x1="16" y1="17" x2="8" y2="17" />
                    </svg>
                  </span>
                  <span className="portal-nav-label">Supplier Registration</span>
                  <span className="portal-live-dot" title="Active" />
                </button>
              </nav>
            </div>
          </div>

          <div className="portal-sidebar-footer">
            <Link href="/dashboard" className="portal-back-menu">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
              Back to Module Menu
            </Link>
          </div>
        </aside>

        {/* Backdrop for mobile sidebar */}
        {sidebarOpen && (
          <div
            className="portal-backdrop"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Full-Width Stretched Native Display Form + Bottom Sheet Table */}
        <main className="portal-main">
          <SupplierRegistrationDisplay />
          <SuppliersTableSection />
        </main>
      </div>
    </div>
  );
}
