import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, test, vi, beforeEach } from "vitest";

const mockPush = vi.fn();
const mockReplace = vi.fn();
let mockFromParam: string | null = "/documents";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Mock auth context
const mockLogin = vi.fn();
const mockRegister = vi.fn();
const mockLogout = vi.fn();
const mockClearError = vi.fn();

import type { User } from "@/lib/api-client";

let mockAuthState = {
  user: null as User | null,
  isLoading: false,
  isAuthenticated: false,
  error: null as string | null,
  login: mockLogin,
  register: mockRegister,
  logout: mockLogout,
  refresh: vi.fn(),
  clearError: mockClearError,
};

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => mockAuthState,
}));

import LoginPage from "@/app/login/page";
import RegisterPage from "@/app/register/page";
import { AppShell } from "./app-shell";

describe("Authentication Frontend Components", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFromParam = "/documents";
    window.history.replaceState({}, "", `/login?from=${encodeURIComponent(mockFromParam)}`);
    mockAuthState = {
      user: null,
      isLoading: false,
      isAuthenticated: false,
      error: null,
      login: mockLogin,
      register: mockRegister,
      logout: mockLogout,
      refresh: vi.fn(),
      clearError: mockClearError,
    };
  });

  test("renders login form and submits credentials", async () => {
    mockLogin.mockResolvedValueOnce(undefined);

    render(<LoginPage />);

    expect(screen.getByRole("heading", { name: /sign in to legalai/i })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: /main navigation/i })).toBeNull();
    expect(screen.getByLabelText(/work email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/work email/i), {
      target: { value: "attorney@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "StrongPass123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /sign in to workspace/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: "attorney@example.com",
        password: "StrongPass123!",
      });
      expect(mockPush).toHaveBeenCalledWith("/documents");
    });
  });

  test("validates required fields on login form submission", async () => {
    render(<LoginPage />);

    fireEvent.click(screen.getByRole("button", { name: /sign in to workspace/i }));

    expect(await screen.findByText(/email address is required/i)).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  test("does not redirect login to an external from parameter", async () => {
    mockFromParam = "//attacker.example/path";
    window.history.replaceState({}, "", `/login?from=${encodeURIComponent(mockFromParam)}`);
    mockLogin.mockResolvedValueOnce(undefined);

    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText(/work email/i), {
      target: { value: "attorney@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /sign in to workspace/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith("/dashboard");
      expect(mockPush).not.toHaveBeenCalledWith("//attacker.example/path");
    });
  });

  test("renders registration form and validates password matching", async () => {
    render(<RegisterPage />);

    expect(
      screen.getByRole("heading", { name: /create your legalai account/i }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: "Jessica Pearson" },
    });
    fireEvent.change(screen.getByLabelText(/work email/i), {
      target: { value: "jessica@pearson.com" },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: "LegalTech2026!" },
    });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: "DifferentPass123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /create workspace account/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/passwords do not match/i);
    expect(mockRegister).not.toHaveBeenCalled();
  });

  test("successfully submits valid registration", async () => {
    mockRegister.mockResolvedValueOnce(undefined);

    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: "Harvey Specter" },
    });
    fireEvent.change(screen.getByLabelText(/work email/i), {
      target: { value: "harvey@specter.com" },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: "WinningCase2026!" },
    });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: "WinningCase2026!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /create workspace account/i }));

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith({
        name: "Harvey Specter",
        email: "harvey@specter.com",
        role: "LAWYER",
        password: "WinningCase2026!",
        confirmPassword: "WinningCase2026!",
      });
      expect(mockPush).toHaveBeenCalledWith("/dashboard");
    });
  });

  test("renders AppShell with authenticated user profile and triggers logout", async () => {
    mockAuthState.user = {
      id: "123e4567-e89b-12d3-a456-426614174000",
      name: "Mike Ross",
      email: "mike@ross.com",
      role: "LAWYER",
    };
    mockAuthState.isAuthenticated = true;

    render(
      <AppShell>
        <div>Protected Content</div>
      </AppShell>,
    );

    expect(screen.getByText("Mike Ross")).toBeInTheDocument();
    expect(screen.getByText("LAWYER", { selector: ".role-tag" })).toBeInTheDocument();
    expect(screen.getByText("MR")).toBeInTheDocument();

    // Open profile menu
    const profileTrigger = screen.getByRole("button", { name: /mike ross/i });
    expect(profileTrigger).toBeInTheDocument();
    fireEvent.click(profileTrigger);

    const signOutBtn = screen.getByRole("button", { name: /sign out/i });
    expect(signOutBtn).toBeInTheDocument();

    fireEvent.click(signOutBtn);

    await waitFor(() => {
      expect(mockLogout).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledWith("/login");
    });
  });

  test("getBaseUrl returns empty string in browser context and resolves origin on server", async () => {
    const { getBaseUrl } = await import("@/lib/api-client");

    // In browser (jsdom), it should return empty string for same-origin proxy
    expect(getBaseUrl()).toBe("");

    // Simulate server-side (window undefined)
    const originalWindow = global.window;
    try {
      // @ts-expect-error test-only window mocking
      delete global.window;

      const origEnv = process.env.API_ORIGIN;
      process.env.API_ORIGIN = "https://legalai-api-dqmg.onrender.com/";
      expect(getBaseUrl()).toBe("https://legalai-api-dqmg.onrender.com");

      delete process.env.API_ORIGIN;
      expect(getBaseUrl()).toBe("http://localhost:8000");
      process.env.API_ORIGIN = origEnv;
    } finally {
      global.window = originalWindow;
    }
  });

  test("clears legacy browser token storage without exposing a cookie or bearer header", async () => {
    const { clearLegacyAuthState, getRequestHeaders } = await import("@/lib/api-client");

    localStorage.setItem("legalai_token", "legacy-jwt-token");
    document.cookie = "legalai_token=legacy-jwt-token; path=/; SameSite=Lax";
    document.cookie = "legalai_session=legacy-jwt-token; path=/; SameSite=Lax";
    clearLegacyAuthState();

    expect(localStorage.getItem("legalai_token")).toBeNull();
    expect(document.cookie).not.toContain("legalai_token=legacy-jwt-token");
    expect(document.cookie).not.toContain("legalai_session=legacy-jwt-token");

    const headers = getRequestHeaders({ Accept: "application/json" });
    expect(headers.get("Authorization")).toBeNull();
    expect(headers.get("Accept")).toBe("application/json");
  });
});

