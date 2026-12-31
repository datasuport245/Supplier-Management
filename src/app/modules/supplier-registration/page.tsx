import { redirect } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import PortalWorkspace, { type WorkspaceView } from "@/components/PortalWorkspace";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ view?: string }>;
}

export default async function SupplierRegistrationPage({ searchParams }: PageProps) {
  const authed = await isAuthenticated();
  if (!authed) {
    redirect("/");
  }

  const params = await searchParams;
  const rawView = String(params?.view || "").toLowerCase();
  const initialView: WorkspaceView =
    rawView === "approval" ? "approval" : rawView === "master" ? "master" : "registration";

  return <PortalWorkspace initialView={initialView} />;
}
