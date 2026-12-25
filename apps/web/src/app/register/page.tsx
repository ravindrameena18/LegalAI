"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api-client";

export default function RegisterPage() {
  const router = useRouter();
  const {isHindi: hi} = useLanguage();
  const { user, isAuthenticated, register, isLoading, error: authError, clearError } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("LAWYER");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Real-time password validation helpers
  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\/]/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  // If already authenticated, redirect to dashboard
  useEffect(() => {
    if (!isLoading && (user || isAuthenticated)) {
      router.push("/dashboard");
      if (typeof router.refresh === "function") {
        router.refresh();
      }
    }
  }, [user, isAuthenticated, isLoading, router]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearError();
    setFormError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setFormError((hi ? "कम से कम दो अक्षरों का नाम लिखें।" : "Full name must be at least 2 characters."));
      return;
    }

    if (!trimmedEmail) {
      setFormError((hi ? "सही ईमेल लिखें।" : "Valid work email is required."));
      return;
    }

    if (!hasMinLength || !hasUppercase || !hasLowercase || !hasNumber || !hasSpecial) {
      setFormError(
        (hi ? "पासवर्ड में कम से कम 8 अक्षर, अंग्रेज़ी के बड़े और छोटे अक्षर, अंक और चिह्न रखें।" : "Password must be at least 8 characters and include uppercase, lowercase, number, and special character."),
      );
      return;
    }

    if (password !== confirmPassword) {
      setFormError((hi ? "पासवर्ड अलग हैं।" : "Passwords do not match."));
      return;
    }

    try {
      setIsSubmitting(true);
      await register({
        name: trimmedName,
        email: trimmedEmail,
        role,
        password,
        confirmPassword,
      });
      router.push("/dashboard");
      if (typeof router.refresh === "function") {
        router.refresh();
      }
    } catch (err: unknown) {
      const errMessage =
        err instanceof ApiError
          ? err.detail
          : err instanceof Error
            ? err.message
            : "Failed to register. Please check your details.";
      setFormError(errMessage);
      setIsSubmitting(false);
    }
  };

  const activeError = formError || authError;

  return (
    <AuthShell>
      <div className="auth-card-container">
        <div className="auth-surface-card">
          <div className="auth-header">

            <h1>{hi ? "अपना LegalAI खाता बनाएँ" : "Create your LegalAI account"}</h1>
            <p>{hi ? "खाते का प्रकार चुनें।" : "Choose a role to get started."}</p>
          </div>

          {activeError && (
            <div className="auth-error-banner" role="alert">
              <span className="error-icon" aria-hidden="true">⚠</span>
              <span>{activeError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="form-group">
              <label htmlFor="name">{hi ? "पूरा नाम" : "Full Name"}</label>
              <input
                id="name"
                type="text"
                name="name"
                autoComplete="name"
                placeholder={hi ? "अपना नाम लिखें" : "Jane Doe, Esq."}
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isSubmitting || isLoading}
                required
              />
            </div>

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
              <label htmlFor="role">{hi ? "खाते का प्रकार" : "Workspace Role"}</label>
              <div className="role-selector">
                <button
                  type="button"
                  className={`role-option ${role === "LAWYER" ? "active" : ""}`}
                  aria-pressed={role === "LAWYER"} onClick={() => setRole("LAWYER")}
                  disabled={isSubmitting || isLoading}
                >
                  <strong>{hi ? "वकील" : "Lawyer / Counsel"}</strong>
                  <small>{hi ? "विश्लेषण और शोध" : "Analysis and research"}</small>
                </button>
                <button
                  type="button"
                  className={`role-option ${role === "CLIENT" ? "active" : ""}`}
                  aria-pressed={role === "CLIENT"} onClick={() => setRole("CLIENT")}
                  disabled={isSubmitting || isLoading}
                >
                  <strong>{hi ? "क्लाइंट / समीक्षक" : "Client / Reviewer"}</strong>
                  <small>{hi ? "समीक्षा और रिपोर्ट" : "Document review and reports"}</small>
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">{hi ? "पासवर्ड" : "Password"}</label>
              <input
                id="password"
                type="password"
                name="password"
                autoComplete="new-password"
                placeholder={hi ? "कम से कम 8 अक्षर" : "Minimum 8 characters"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isSubmitting || isLoading}
                required
              />
            </div>

            <div className="password-rules">
              <span className={`rule-item ${hasMinLength ? "valid" : ""}`}>
                {hasMinLength ? "✓" : "○"} {hi ? "8+ अक्षर" : "8+ chars"}
              </span>
              <span className={`rule-item ${hasUppercase ? "valid" : ""}`}>
                {hasUppercase ? "✓" : "○"} {hi ? "बड़ा अक्षर" : "Uppercase"}
              </span>
              <span className={`rule-item ${hasLowercase ? "valid" : ""}`}>
                {hasLowercase ? "✓" : "○"} {hi ? "छोटा अक्षर" : "Lowercase"}
              </span>
              <span className={`rule-item ${hasNumber ? "valid" : ""}`}>
                {hasNumber ? "✓" : "○"} {hi ? "अंक" : "Number"}
              </span>
              <span className={`rule-item ${hasSpecial ? "valid" : ""}`}>
                {hasSpecial ? "✓" : "○"} {hi ? "चिह्न" : "Symbol"}
              </span>
            </div>

            <div className="form-group">
              <label htmlFor="confirmPassword">{hi ? "पासवर्ड दोबारा लिखें" : "Confirm Password"}</label>
              <input
                id="confirmPassword"
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                placeholder={hi ? "फिर से पासवर्ड लिखें" : "Re-enter password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isSubmitting || isLoading}
                required
              />
              {confirmPassword.length > 0 && (
                <span className={`match-hint ${passwordsMatch ? "valid" : "invalid"}`}>
                  {passwordsMatch ? "Passwords match" : "Passwords do not match"}
                </span>
              )}
            </div>

            <button
              type="submit"
              className="auth-submit-button"
              disabled={isSubmitting || isLoading}
            >
              {isSubmitting ? (hi ? "कृपया रुकें…" : "Creating account...") : (hi ? "खाता बनाएँ" : "Create workspace account")}
            </button>
          </form>

          <div className="auth-footer-prompt">
            <span>{hi ? "पहले से खाता है?" : "Already have an account?"}</span>
            <Link href="/login" className="auth-alt-link">{hi ? "साइन इन करें" : "Sign in"}</Link>
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
