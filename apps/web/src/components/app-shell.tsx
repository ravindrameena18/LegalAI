"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  BarChartIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CompareIcon,
  FileTextIcon,
  HelpCircleIcon,
  HomeIcon,
  LogOutIcon,
  MenuIcon,
  PlusIcon,
  ScaleIcon,
  SettingsIcon,
  SidebarCollapseIcon,
  SparklesIcon,
  TrashIcon,
  XIcon,
} from "./icons";
import {
  createChatSession,
  deleteChatSession,
  listChatSessions,
  getChatSession,
  saveChatSession,
  type StoredChatSession,
} from "@/lib/chat-store";
import { useLanguage } from "@/lib/language-context";
import type { TranslationKey } from "@/lib/translations";
import { SettingsModal } from "./settings-modal";
import { HelpDocsModal } from "./help-docs-modal";

interface NavItem {
  icon?: (props: { size?: number; className?: string }) => React.JSX.Element;
  glyph?: string;
  label: string;
  translationKey: TranslationKey;
  href: string;
  roles?: string[];
  badge?: string;
  ariaLabel?: string;
}

const navigationItems: NavItem[] = [
  { icon: HomeIcon, label: "Dashboard", translationKey: "nav.dashboard", href: "/dashboard", ariaLabel: "Dashboard" },
  { icon: FileTextIcon, label: "Documents", translationKey: "nav.documents", href: "/documents" },
  { icon: CompareIcon, label: "Compare", translationKey: "nav.compare", href: "/compare" },
  { glyph: "✦", label: "Analysis", translationKey: "nav.analysis", href: "/analysis", roles: ["LAWYER", "ADMIN"] },
  { icon: ScaleIcon, label: "Legal Research", translationKey: "nav.research", href: "/research", roles: ["LAWYER", "ADMIN"] },
  { icon: BarChartIcon, label: "Reports", translationKey: "nav.reports", href: "/reports" },
  { glyph: "📋", label: "Audit Logs", translationKey: "nav.audit_logs", href: "/audit-logs", roles: ["ADMIN"] },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();
  const { t, isHindi } = useLanguage();
  const pageTitles: Record<string, string> = {
    documents: t("nav.documents"),
    analysis: t("nav.analysis"),
    compare: t("nav.compare"),
    reports: t("nav.reports"),
    research: t("nav.research"),
    login: isHindi ? "साइन इन" : "Sign in",
    register: isHindi ? "खाता बनाएँ" : "Create account",
    settings: isHindi ? "सेटिंग्स" : "Settings",
    help: isHindi ? "सहायता" : "Help",
  };

  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [recentChats, setRecentChats] = useState<StoredChatSession[]>([]);
  const [androidApp, setAndroidApp] = useState(false);
  const [desktopApp, setDesktopApp] = useState(false);
  const [chatAction, setChatAction] = useState<StoredChatSession | null>(null);
  const [actionStep, setActionStep] = useState<"menu" | "rename" | "delete">("menu");
  const [chatName, setChatName] = useState("");
  const chatDialog = useRef<HTMLDialogElement>(null);
  const chatAnchor = useRef<HTMLElement | null>(null);
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const heldChat = useRef<string | null>(null);
  const cancelHold = () => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
  };
  useEffect(() => {
    setAndroidApp(/Android.*; wv\b/i.test(navigator.userAgent));
    setDesktopApp(/\bElectron\//i.test(navigator.userAgent));
    return () => {
      if (hold.current) window.clearTimeout(hold.current.timer);
    };
  }, []);
  useEffect(() => {
    const dialog = chatDialog.current;
    const anchor = chatAnchor.current;
    if (!chatAction || !dialog || !anchor) return;
    if (!dialog.open) dialog.showModal();
    const position = () => {
      const row = anchor.getBoundingClientRect();
      const viewport = window.visualViewport;
      const top = viewport?.offsetTop ?? 0;
      const left = viewport?.offsetLeft ?? 0;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const right = left + (viewport?.width ?? window.innerWidth);
      const margin = 12;
      const gap = 8;
      dialog.style.maxHeight = `${bottom - top - margin * 2}px`;
      const height = dialog.offsetHeight;
      const below = bottom - row.bottom - gap - margin;
      const above = row.top - top - gap - margin;
      const opensAbove = below < height && above > below;
      dialog.dataset.side = opensAbove ? "above" : "below";
      const y = opensAbove ? row.top - height - gap : row.bottom + gap;
      dialog.style.top = `${Math.max(top + margin, Math.min(y, bottom - height - margin))}px`;
      dialog.style.left = `${Math.max(left + margin, Math.min(row.left, right - dialog.offsetWidth - margin))}px`;
    };
    position();
    window.visualViewport?.addEventListener("resize", position);
    return () => window.visualViewport?.removeEventListener("resize", position);
  }, [chatAction, actionStep]);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpDocsOpen, setIsHelpDocsOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOpenSettings = () => setIsSettingsOpen(true);
    window.addEventListener("legalai:open-settings", handleOpenSettings);
    return () => window.removeEventListener("legalai:open-settings", handleOpenSettings);
  }, []);

  useEffect(() => {
    const handleOpenHelp = () => setIsHelpDocsOpen(true);
    window.addEventListener("legalai:open-help", handleOpenHelp);
    return () => window.removeEventListener("legalai:open-help", handleOpenHelp);
  }, []);

  useEffect(() => {
    if (pathname === "/settings") {
      setIsSettingsOpen(true);
    }
  }, [pathname]);

  const handleCloseSettings = () => {
    setIsSettingsOpen(false);
    if (pathname === "/settings") {
      router.push("/dashboard");
    }
  };

  const handleCloseHelpDocs = () => {
    setIsHelpDocsOpen(false);
    if (pathname === "/help") {
      router.push("/dashboard");
    }
  };

  // Close profile menu on outside click or Escape key
  useEffect(() => {
    if (!isProfileMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsProfileMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isProfileMenuOpen]);

  // Close profile menu on route change
  useEffect(() => {
    setIsProfileMenuOpen(false);
  }, [pathname]);

  // Load user's recent chats for the sidebar
  useEffect(() => {
    const currentUserId = user?.id || "guest";
    const refreshChats = () => {
      const sessions = listChatSessions(currentUserId);
      setRecentChats(sessions);
    };
    refreshChats();

    window.addEventListener("legalai:chats-updated", refreshChats);
    return () => {
      window.removeEventListener("legalai:chats-updated", refreshChats);
    };
  }, [user?.id]);

  useEffect(() => {
    // Client-side guard for protected routes
    if (!isLoading && !user && pathname && !["/login", "/register"].includes(pathname)) {
      router.push(`/login?from=${encodeURIComponent(pathname)}`);
    }
  }, [isLoading, user?.id, pathname, router]);

  // Close mobile drawer on route navigation
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const handleStartNewChat = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    const newSession = createChatSession(user?.id || "guest");
    router.push(`/chat/${newSession.id}`);
  };

  const handleDeleteChat = (e: React.MouseEvent, chatId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const currentUserId = user?.id || "guest";
    setRecentChats((prev) => prev.filter((c) => c.id !== chatId));
    deleteChatSession(chatId, currentUserId);
    if (pathname === `/chat/${chatId}` || pathname.startsWith(`/chat/${chatId}/`)) {
      router.push("/dashboard");
    }
  };

  const handleOpenMobileDrawer = () => {
    setCollapsed(false);
    setMobileDrawerOpen(true);
  };

  const saveChatAction = (preferences: { pinned?: boolean; customTitle?: string }) => {
    if (!chatAction) return;
    const userId = user?.id || "guest";
    const latest = getChatSession(chatAction.id, userId);
    if (latest) saveChatSession(latest, userId, preferences);
    chatDialog.current?.close();
  };
  const openChatActions = (chat: StoredChatSession, title: string, anchor: HTMLElement) => {
    chatAnchor.current = anchor;
    setActionStep("menu");
    setChatName(title);
    setChatAction(chat);
  };

  const userRole = user?.role?.toUpperCase();
  const visibleNav = navigationItems.filter((item) => {
    if (!item.roles) return true;
    if (!userRole) return !item.roles.includes("ADMIN");
    return item.roles.includes(userRole);
  });

  return (
    <div className={`app-frame ${collapsed ? "sidebar-collapsed" : ""}`}>
      {/* Mobile Backdrop */}
      {mobileDrawerOpen && (
        <div
          className="mobile-drawer-backdrop"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Modern Collapsible Sidebar */}
      <aside className={`sidebar ${mobileDrawerOpen ? "mobile-open" : ""}`}>
        {/* Top Header: Brand Logo & Collapse Trigger */}
        <div className={`sidebar-top-bar${desktopApp && !collapsed ? " sidebar-top-bar-controls" : ""}`}>
          {collapsed ? (
            <button
              type="button"
              className="brand-collapsed-toggle"
              onClick={() => setCollapsed(false)}
              aria-label="Open sidebar"
              title="Open sidebar"
            >
              <span className="brand-mark">
                {androidApp ? <SparklesIcon size={15} /> : <SidebarCollapseIcon size={16} />}
              </span>
            </button>
          ) : (
            <>
              {!desktopApp && <Link className="brand" href="/dashboard" title="LegalAI Home">
                {androidApp && <span className="brand-mark">
                  <SparklesIcon size={15} />
                </span>}
                <span className="brand-copy">
                  LegalAI
                  <span className="brand-subtitle">{isHindi ? "दस्तावेज़ बुद्धिमत्ता" : "Document Intelligence"}</span>
                </span>
              </Link>}

              {/* Desktop collapse toggle */}
              <button
                type="button"
                className="sidebar-toggle-btn desktop-only"
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  setCollapsed(true);
                }}
                title={isHindi ? "साइडबार समेटें" : "Collapse sidebar"}
                aria-label={isHindi ? "साइडबार समेटें" : "Collapse sidebar"}
              >
                <SidebarCollapseIcon size={16} />
              </button>
            </>
          )}

          {/* Mobile close button */}
          <button
            type="button"
            className="sidebar-toggle-btn mobile-only"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label={isHindi ? "मेनू बंद करें" : "Close menu"}
          >
            <XIcon size={18} />
          </button>
        </div>

        {/* Sidebar Body (Hidden when collapsed) */}
        {!collapsed && (
          <div className="sidebar-body">
            {/* Action: New Chat Button */}
            <div className="sidebar-action-container">
              <button
                type="button"
                className="new-chat-btn"
                onClick={handleStartNewChat}
                title={isHindi ? "नई चैट शुरू करें" : "Start New Chat"}
                aria-label={isHindi ? "नई चैट" : "New Chat"}
              >
                <PlusIcon size={16} />
                <span>{isHindi ? t("nav.new_chat") : "New Chat"}</span>
              </button>
            </div>

            {/* Primary Navigation */}
            <nav className="nav-group" aria-label="Main navigation">
              <p className="nav-label">{isHindi ? t("nav.workspace") : "Workspace"}</p>
              {visibleNav.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/dashboard" && item.href !== "/" && pathname.startsWith(item.href + "/"));
                const displayLabel = isHindi ? t(item.translationKey) : item.label;
                return (
                  <Link
                    className={`nav-link ${isActive ? "active" : ""}`}
                    href={item.href}
                    key={item.href}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={displayLabel}
                  >
                    {item.icon ? (
                      <span className="nav-icon-wrap" aria-hidden="true">
                        <item.icon size={21} />
                      </span>
                    ) : (
                      <span className="nav-glyph" aria-hidden="true">
                        {item.glyph}
                      </span>
                    )}
                    <span>{displayLabel}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Recent Chats Section */}
            <div className="recent-chats-section">
              <div className="recent-chats-header">
                <p className="nav-label">{isHindi ? t("nav.recent_chats") : "Recent Chats"}</p>
              </div>

              {recentChats.length === 0 ? (
                <p className="sidebar-empty-note">{isHindi ? t("nav.no_chats_yet") : "No chats yet"}</p>
              ) : (
                <div className="recent-chats-list">
                  {(androidApp ? [...recentChats].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned)) : recentChats.slice(0, 8)).map((chat) => {
                    const chatTitle = chat.title || chat.documentName || "New Chat";
                    const isActive = pathname === `/chat/${chat.id}`;
                    return (
                      <div key={chat.id} className="recent-chat-item-row">
                        <Link
                          href={`/chat/${chat.id}`}
                          className={`recent-chat-link ${isActive ? "active" : ""}`}
                          title={chatTitle}
                          data-hold-actions={androidApp || undefined}
                          aria-haspopup={androidApp ? "dialog" : undefined}
                          onPointerDown={(event) => {
                            if (!androidApp || !event.isPrimary || event.button !== 0) return;
                            const anchor = event.currentTarget;
                            cancelHold();
                            heldChat.current = null;
                            hold.current = {
                              x: event.clientX, y: event.clientY,
                              timer: window.setTimeout(() => {
                                heldChat.current = chat.id;
                                openChatActions(chat, chatTitle, anchor);
                              }, 500),
                            };
                          }}
                          onPointerMove={(event) => {
                            if (hold.current && Math.hypot(event.clientX - hold.current.x, event.clientY - hold.current.y) > 10) cancelHold();
                          }}
                          onPointerUp={cancelHold}
                          onPointerLeave={cancelHold}
                          onPointerCancel={cancelHold}
                          onContextMenu={(event) => {
                            if (!androidApp) return;
                            event.preventDefault();
                            cancelHold();
                            heldChat.current = chat.id;
                            openChatActions(chat, chatTitle, event.currentTarget);
                          }}
                          onKeyDown={(event) => {
                            if (androidApp && (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10"))) {
                              event.preventDefault();
                              openChatActions(chat, chatTitle, event.currentTarget);
                            }
                          }}
                          onClick={(event) => {
                            if (heldChat.current !== chat.id) return;
                            event.preventDefault();
                            heldChat.current = null;
                          }}
                          style={{ flex: 1, minWidth: 0 }}
                        >
                          <span className="recent-chat-icon" aria-hidden="true">
                            {androidApp && chat.pinned ? "📌" : "💬"}
                          </span>
                          <span className="recent-chat-title">{chatTitle}</span>
                        </Link>
                        {!androidApp && <button
                          type="button"
                          className="recent-chat-delete-trigger"
                          onClick={(e) => handleDeleteChat(e, chat.id)}
                          title={`Delete ${chatTitle}`}
                          aria-label={`Delete chat ${chatTitle}`}
                        >
                          <TrashIcon size={12} />
                        </button>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sidebar Footer: Profile Trigger & Popover Menu */}
            <div className="sidebar-footer">
              {isLoading ? (
                <div className="profile animate-pulse">
                  <span className="avatar">…</span>
                  <span className="profile-copy">
                    Workspace
                    <br />
                    <small>Loading session...</small>
                  </span>
                </div>
              ) : user ? (
                <div className="profile-menu-container" ref={profileMenuRef}>
                  {/* Profile Dropdown Popover */}
                  {isProfileMenuOpen && (
                    <div
                      className="profile-menu-popover"
                      role="menu"
                      aria-label="Profile actions"
                      id="profile-dropdown-menu"
                    >
                      <div className="profile-menu-header">
                        <span className="avatar">{getInitials(user.name)}</span>
                        <div className="profile-menu-header-info">
                          <strong className="profile-menu-name">{user.name}</strong>
                          <small className="role-tag">{user.role}</small>
                        </div>
                      </div>

                      <div className="profile-menu-divider" role="separator" />

                      <Link
                        href="/settings"
                        className="profile-menu-item"
                        onClick={(e) => {
                          e.preventDefault();
                          setIsProfileMenuOpen(false);
                          setIsSettingsOpen(true);
                        }}
                      >
                        <SettingsIcon size={15} className="menu-item-icon" />
                        <span>{isHindi ? t("profile.settings") : "Settings"}</span>
                      </Link>

                      <Link
                        href="/help"
                        className="profile-menu-item"
                        onClick={(e) => {
                          e.preventDefault();
                          setIsProfileMenuOpen(false);
                          setIsHelpDocsOpen(true);
                        }}
                      >
                        <HelpCircleIcon size={15} className="menu-item-icon" />
                        <span>{isHindi ? t("profile.help_docs") : "Help & Docs"}</span>
                      </Link>

                      <div className="profile-menu-divider" role="separator" />

                      <button
                        type="button"
                        className="profile-menu-item profile-menu-item-danger"
                        aria-label={isHindi ? t("profile.sign_out") : "Sign out"}
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          handleLogout();
                        }}
                      >
                        <LogOutIcon size={15} className="menu-item-icon" />
                        <span>{isHindi ? t("profile.sign_out") : "Sign out"}</span>
                      </button>
                    </div>
                  )}

                  {/* Profile Trigger Button */}
                  <button
                    type="button"
                    className={`profile-trigger-card ${isProfileMenuOpen ? "open" : ""}`}
                    onClick={() => setIsProfileMenuOpen((prev) => !prev)}
                    aria-expanded={isProfileMenuOpen}
                    aria-haspopup="true"
                    aria-controls="profile-dropdown-menu"
                    title={`${user.name} (${user.role})`}
                  >
                    <div className="profile-trigger-left">
                      <span className="avatar">{getInitials(user.name)}</span>
                      <div className="profile-trigger-info">
                        <div className="profile-trigger-name-row">
                          <strong className="profile-name">{user.name}</strong>
                        </div>
                        <div className="profile-trigger-role-row">
                          <small className="role-tag">{user.role}</small>
                        </div>
                        <p
                          className="role-ux-note"
                          title="Role-based UI is for ergonomics only. Backend enforces all permissions."
                        >
                          {isHindi ? `कार्यक्षेत्र: ${user.role}` : `RBAC: ${user.role} workspace`}
                        </p>
                      </div>
                    </div>
                    <span className="profile-trigger-chevron" aria-hidden="true">
                      {isProfileMenuOpen ? (
                        <ChevronUpIcon size={14} />
                      ) : (
                        <ChevronDownIcon size={14} />
                      )}
                    </span>
                  </button>
                </div>
              ) : isLoading ? (
                <div className="profile" style={{ opacity: 0.7 }}>
                  <span className="avatar">…</span>
                  <span className="profile-copy">
                    {isHindi ? "सत्र सत्यापित हो रहा है..." : "Verifying session..."}
                  </span>
                </div>
              ) : (
                <div className="profile">
                  <span className="avatar">G</span>
                  <span className="profile-copy">
                    Guest workspace
                    <br />
                    <Link href="/login" className="login-link">
                      Sign in
                    </Link>
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Collapsed Sidebar Rail (Icon-Only) */}
        {collapsed && (
          <div className="collapsed-sidebar-body">
            {/* Action: New Chat Button (Icon only) */}
            <div className="collapsed-action-container">
              <button
                type="button"
                className="collapsed-nav-item collapsed-new-chat-btn"
                onClick={handleStartNewChat}
                title="New Chat"
                data-tooltip="New Chat"
                aria-label="New Chat"
              >
                <PlusIcon size={20} />
              </button>
            </div>

            <div className="collapsed-rail-divider" role="separator" />

            {/* Primary Navigation (Icons only) */}
            <nav className="collapsed-nav-group" aria-label="Main navigation">
              {visibleNav.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/dashboard" && item.href !== "/" && pathname.startsWith(item.href + "/"));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`collapsed-nav-item ${isActive ? "active" : ""}`}
                    title={item.label}
                    data-tooltip={item.label}
                    aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}
                  >
                    {item.icon ? (
                      <span className="collapsed-icon-wrap" aria-hidden="true">
                        <item.icon size={23} />
                      </span>
                    ) : (
                      <span className="collapsed-glyph" aria-hidden="true">
                        {item.glyph}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="collapsed-rail-divider" role="separator" />

            {/* Recent Chats (Icon only) */}
            <div className="collapsed-chats-group">
              <Link
                href={recentChats.length > 0 ? `/chat/${recentChats[0].id}` : "/chat"}
                className={`collapsed-nav-item ${pathname.startsWith("/chat") ? "active" : ""}`}
                title="Recent Chats"
                data-tooltip="Recent Chats"
                aria-label="Recent Chats"
              >
                <span className="recent-chat-icon" aria-hidden="true">
                  💬
                </span>
              </Link>
            </div>

            {/* Spacer pushing utility and profile to bottom */}
            <div className="collapsed-spacer" />

            {/* Bottom Profile Group (Settings & Help are accessible only via profile menu) */}
            <div className="collapsed-profile-container">
              {isLoading ? (
                <div className="collapsed-avatar-btn animate-pulse">
                  <span className="avatar avatar-collapsed">…</span>
                </div>
              ) : user ? (
                <div className="profile-menu-container collapsed-profile-menu-container" ref={profileMenuRef}>
                  {isProfileMenuOpen && (
                    <div
                      className="profile-menu-popover collapsed-popover"
                      role="menu"
                      aria-label="Profile actions"
                      id="profile-dropdown-menu-collapsed"
                    >
                      <div className="profile-menu-header">
                        <span className="avatar">{getInitials(user.name)}</span>
                        <div className="profile-menu-header-info">
                          <strong className="profile-menu-name">{user.name}</strong>
                          <small className="role-tag">{user.role}</small>
                        </div>
                      </div>

                      <div className="profile-menu-divider" role="separator" />

                      <Link
                        href="/settings"
                        className="profile-menu-item"
                        onClick={(e) => {
                          e.preventDefault();
                          setIsProfileMenuOpen(false);
                          setIsSettingsOpen(true);
                        }}
                      >
                        <SettingsIcon size={15} className="menu-item-icon" />
                        <span>Settings</span>
                      </Link>

                      <Link
                        href="/help"
                        className="profile-menu-item"
                        onClick={(e) => {
                          e.preventDefault();
                          setIsProfileMenuOpen(false);
                          setIsHelpDocsOpen(true);
                        }}
                      >
                        <HelpCircleIcon size={15} className="menu-item-icon" />
                        <span>Help & Docs</span>
                      </Link>

                      <div className="profile-menu-divider" role="separator" />

                      <button
                        type="button"
                        className="profile-menu-item profile-menu-item-danger"
                        aria-label="Sign out"
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          handleLogout();
                        }}
                      >
                        <LogOutIcon size={15} className="menu-item-icon" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    className={`collapsed-avatar-btn ${isProfileMenuOpen ? "open" : ""}`}
                    onClick={() => setIsProfileMenuOpen((prev) => !prev)}
                    aria-expanded={isProfileMenuOpen}
                    aria-haspopup="true"
                    aria-controls="profile-dropdown-menu-collapsed"
                    title={`${user.name} (${user.role})`}
                    data-tooltip={isProfileMenuOpen ? undefined : user.name}
                    aria-label={`${user.name} profile`}
                  >
                    <span className="avatar avatar-collapsed">{getInitials(user.name)}</span>
                  </button>
                </div>
              ) : isLoading ? (
                <div
                  className="collapsed-avatar-btn"
                  title={isHindi ? "सत्र सत्यापित हो रहा है..." : "Verifying session..."}
                  style={{ opacity: 0.6 }}
                >
                  <span className="avatar avatar-collapsed">…</span>
                </div>
              ) : (
                <Link
                  href="/login"
                  className="collapsed-avatar-btn"
                  title="Sign in"
                  data-tooltip="Sign in"
                  aria-label="Sign in"
                >
                  <span className="avatar avatar-collapsed">G</span>
                </Link>
              )}
            </div>
          </div>
        )}
      </aside>

      {/* Main Workspace Frame */}
      <div className="main-viewport">
        {/* Top bar for mobile trigger and status indicator */}
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={handleOpenMobileDrawer}
              aria-label="Open navigation menu"
            >
              <MenuIcon size={20} />
            </button>
            <span className="workspace-heading">
              {pageTitles[pathname?.split("/")[1] || ""] ?? "AI Copilot"}
            </span>
          </div>

          <div className="topbar-meta">
            {user ? (
              <span className="role-meta-badge">
                <strong>{user.role}</strong>
              </span>
            ) : isLoading ? (
              <span className="role-meta-badge" style={{ opacity: 0.7 }}>
                <strong>{isHindi ? "सत्यापित हो रहा है..." : "Verifying..."}</strong>
              </span>
            ) : (
              <span>Session required</span>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="main-content">
          {isLoading && !user && !["/login", "/register"].includes(pathname || "") ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                minHeight: "50vh",
                gap: "14px",
                color: "var(--foreground-muted, #888)",
              }}
            >
              <div
                style={{
                  width: "28px",
                  height: "28px",
                  border: "2.5px solid rgba(120, 120, 120, 0.2)",
                  borderTopColor: "var(--accent-color, #2563eb)",
                  borderRadius: "50%",
                  animation: "spin 0.8s linear infinite",
                }}
              />
              <p style={{ fontSize: "13px", fontWeight: 500 }}>
                {isHindi ? "सत्र सत्यापित किया जा रहा है..." : "Verifying workspace session..."}
              </p>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* ChatGPT-Style Centered Elevated Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={handleCloseSettings}
      />

      {/* Centered Elevated Help & Docs Modal */}
      <HelpDocsModal
        isOpen={isHelpDocsOpen}
        onClose={handleCloseHelpDocs}
      />
      {chatAction && (
        <dialog ref={chatDialog} className="android-chat-actions"
          aria-label={isHindi ? "चैट के विकल्प" : "Chat actions"}
          onClose={() => setChatAction(null)}
          onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
          <section>
            {actionStep === "menu" ? (
              <>
                <button type="button" onClick={() => saveChatAction({ pinned: !chatAction.pinned })}>
                  {chatAction.pinned ? (isHindi ? "पिन हटाएँ" : "Unpin") : (isHindi ? "पिन करें" : "Pin")}
                </button>
                <button type="button" onClick={() => setActionStep("rename")}>{isHindi ? "नाम बदलें" : "Rename"}</button>
                <button type="button" className="chat-action-delete" onClick={() => setActionStep("delete")}>{isHindi ? "हटाएँ" : "Delete"}</button>
              </>
            ) : actionStep === "rename" ? (
              <form onSubmit={(event) => {
                event.preventDefault();
                if (chatName.trim()) saveChatAction({ customTitle: chatName.trim() });
              }}>
                <h2>{isHindi ? "चैट का नाम बदलें" : "Rename chat"}</h2>
                <input autoFocus aria-label={isHindi ? "चैट का नाम" : "Chat name"} value={chatName}
                  onChange={(event) => setChatName(event.target.value)} maxLength={120} required />
                <button type="submit" disabled={!chatName.trim()}>{isHindi ? "सेव करें" : "Save"}</button>
                <button type="button" onClick={() => setActionStep("menu")}>{isHindi ? "रद्द करें" : "Cancel"}</button>
              </form>
            ) : (
              <>
                <p>{isHindi ? "इस चैट को हटाएँ?" : "Delete this chat?"}</p>
                <button type="button" className="chat-action-delete" onClick={(event) => {
                  handleDeleteChat(event, chatAction.id);
                  chatDialog.current?.close();
                }}>{isHindi ? "हटाएँ" : "Delete"}</button>
                <button type="button" onClick={() => setActionStep("menu")}>{isHindi ? "रद्द करें" : "Cancel"}</button>
              </>
            )}
          </section>
        </dialog>
      )}
    </div>
  );
}
