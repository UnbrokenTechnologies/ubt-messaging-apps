import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  InputOTPSeparator,
} from "@/components/ui/input-otp";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { E2EE_DISCLOSURE } from "@/lib/validation";
import { toast } from "sonner";
import { Loader2, ShieldCheck, ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({
    meta: [
      { title: "Sign in — Kestrel" },
      {
        name: "description",
        content: "Sign in to Kestrel with a one-time email code. No passwords stored, no passwords to leak.",
      },
      { property: "og:title", content: "Sign in — Kestrel" },
      {
        property: "og:description",
        content: "Sign in to Kestrel with a one-time email code.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function AuthPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true },
    });
    setBusy(false);
    if (error) {
      toast.error("Couldn't send the code", { description: error.message });
      return;
    }
    setStep("code");
    toast.success("Check your inbox", {
      description: "We sent a 6-digit sign-in code. It also creates your account on first use.",
    });
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length < 6) {
      toast.error("Enter the full 6-digit code");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code,
      type: "email",
    });
    setBusy(false);
    if (error) {
      toast.error("That code didn't work", { description: error.message });
      return;
    }
    navigate({ to: "/inbox" });
  };

  return (
    <div className="aurora flex min-h-screen flex-col bg-background">
      <div className="vault-grain flex flex-1 items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center justify-center gap-2.5">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <ShieldCheck className="size-5" />
            </div>
            <span className="font-display text-xl font-semibold tracking-tight">Kestrel</span>
          </div>

          <Card className="border-border/80 shadow-lg">
            {step === "email" ? (
              <form onSubmit={sendCode}>
                <CardHeader>
                  <CardTitle className="font-display">Sign in or create an account</CardTitle>
                  <CardDescription>
                    We'll email you a one-time code. New here? The same code creates your account.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email address</Label>
                    <Input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </CardContent>
                <CardFooter className="flex-col gap-3">
                  <Button type="submit" className="w-full" disabled={busy}>
                    {busy ? <Loader2 className="size-4 animate-spin" /> : "Email me a code"}
                  </Button>
                  <p className="text-center text-xs leading-relaxed text-muted-foreground">
                    By continuing you accept the forthcoming Terms and Privacy Policy. {E2EE_DISCLOSURE}
                  </p>
                </CardFooter>
              </form>
            ) : (
              <form onSubmit={verifyCode}>
                <CardHeader>
                  <CardTitle className="font-display">Enter your code</CardTitle>
                  <CardDescription>Sent to {email}</CardDescription>
                </CardHeader>
                <CardContent className="flex justify-center">
                  <InputOTP
                    maxLength={6}
                    value={code}
                    onChange={setCode}
                    autoComplete="one-time-code"
                  >
                    <InputOTPGroup>
                      <InputOTPSlot index={0} />
                      <InputOTPSlot index={1} />
                      <InputOTPSlot index={2} />
                    </InputOTPGroup>
                    <InputOTPSeparator />
                    <InputOTPGroup>
                      <InputOTPSlot index={3} />
                      <InputOTPSlot index={4} />
                      <InputOTPSlot index={5} />
                    </InputOTPGroup>
                  </InputOTP>
                </CardContent>
                <CardFooter className="flex-col gap-3">
                  <Button type="submit" className="w-full" disabled={busy || code.length < 6}>
                    {busy ? <Loader2 className="size-4 animate-spin" /> : "Verify and continue"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                    onClick={() => {
                      setStep("email");
                      setCode("");
                    }}
                  >
                    <ArrowLeft className="size-4" /> Use a different email
                  </Button>
                </CardFooter>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
