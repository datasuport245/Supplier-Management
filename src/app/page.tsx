import LoginForm from "@/components/LoginForm";
import { RedirectIfAuthed } from "@/components/AuthGate";

export default function LoginPage() {
  return (
    <RedirectIfAuthed>
      <LoginForm />
    </RedirectIfAuthed>
  );
}
