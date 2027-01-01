import PortalWorkspace from "@/components/PortalWorkspace";
import { AuthGate } from "@/components/AuthGate";

export default function SupplierRegistrationPage() {
  return (
    <AuthGate>
      <PortalWorkspace />
    </AuthGate>
  );
}
