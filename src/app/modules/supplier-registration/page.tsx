import { redirect } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import PortalWorkspace from "@/components/PortalWorkspace";

export const dynamic = "force-dynamic";

export default async function SupplierRegistrationPage() {
  const authed = await isAuthenticated();
  if (!authed) {
    redirect("/");
  }

  return <PortalWorkspace />;
}
