"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api-client";
import { resolveSafeReturnPath } from "@/lib/safe-return-path";

function LoginForm() {
  const router = useRouter();
  const {isHindi: hi} = useLanguage();
  const [from] = useState(() => {
    const origin = typeof window === "undefined" ? "http://legalai.invalid" : window.location.origin;
    const requestedPath = typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("from");
    return resolveSafeReturnPath(requestedPath, origin);
  });

  const { user, isAuthenticated, login, isLoading, error: authError, clearError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated, immediately navigate to target
  useEffect(() => {
    if (!isLoading && (user || isAuthenticated)) {
      router.push(from);
      if (typeof router.refresh === "function") {
        router.refresh();
      }
    }
  }, [user, isAuthenticated, isLoading, from, router]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearError();
    setFormError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFormError((hi ? "ईमेल लिखें।" : "Email address is required."));
      return;
    }

    if (!password) {
      setFormError((hi ? "पासवर्ड लिखें।" : "Password is required."));
      return;
    }

    try {
      setIsSubmitting(true);
      await login({ email: trimmedEmail, password });
      router.push(from);
      if (typeof router.refresh === "function") {
        router.refresh();
      }
    } catch (err: unknown) {
      const errMessage =
        err instanceof ApiError
          ? err.detail
          : err instanceof Error
            ? err.message
            : "Failed to sign in. Please verify your credentials.";
      setFormError(errMessage);
      setIsSubmitting(false);
    }
  };

  const activeError = formError || authError;

  return (
    <div className="auth-card-container">
      <div className="auth-surface-card">
        <div className="auth-header">

          <h1>{hi ? "LegalAI में साइन इन करें" : "Sign in to LegalAI"}</h1>
          <p>{hi ? "अपने दस्तावेज़ और चैट खोलें।" : "Pick up where you left off."}</p>
        </div>

        {activeError && (
          <div className="auth-error-banner" role="alert">
            <span className="error-icon" aria-hidden="true">⚠</span>
            <span>{activeError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="email">{hi ? "ईमेल" : "Work Email"}</label>
            <input
              id="email"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting || isLoading}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">{hi ? "पासवर्ड" : "Password"}</label>
            <input
              id="password"
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isSubmitting || isLoading}
              required
            />
          </div>

          <button
            type="submit"
            className="auth-submit-button"
            disabled={isSubmitting || isLoading}
          >
            {isSubmitting ? (hi ? "साइन इन हो रहा है…" : "Signing in...") : (hi ? "साइन इन करें" : "Sign in to workspace")}
          </button>
        </form>

        <div className="auth-footer-prompt">
          <span>{hi ? "नए उपयोगकर्ता हैं?" : "New to LegalAI?"}</span>
          <Link href="/register" className="auth-alt-link">{hi ? "खाता बनाएँ" : "Create account"}</Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthShell>
      <LoginForm />
    </AuthShell>
  );
}
