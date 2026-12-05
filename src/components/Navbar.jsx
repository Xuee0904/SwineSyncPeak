import { useState, useEffect } from 'react';
import { Menu, X, LogOut } from 'lucide-react';

export default function Navbar({ activeSection, scrollToSection, onOpenLogin, loggedInUser, onLogout, isLandingMode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const displayName =
    loggedInUser && typeof loggedInUser === 'object'
      ? loggedInUser.name || loggedInUser.email || 'Staff'
      : loggedInUser
        ? String(loggedInUser)
        : '';

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Public landing nav items including the Catalog section
  const publicNavItems = [
    { id: 'home', label: 'Home' },
    { id: 'protocols', label: 'Safety Protocols' },
    { id: 'catalog', label: 'Available Pigs' },
    { id: 'faqs', label: 'FAQs' },
    { id: 'contact', label: 'Contact Us' }
  ];

  const handleNavClick = (id) => {
    if (isLandingMode && scrollToSection) {
      scrollToSection(id);
    }
    setIsOpen(false);
  };

  const isActive = (id) => activeSection === id;

  return (
    <nav
      className={`sticky top-0 z-40 transition-all duration-300 ${isScrolled
          ? 'bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-md shadow-slate-900/5'
          : 'bg-white/90 backdrop-blur-sm border-b border-slate-200/60'
        }`}
      id="main-navigation"
    >
      <div className="max-w-7xl 2xl:max-w-[1560px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-[72px]">

          {/* Logo Brand Area */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className="flex items-center gap-2.5 cursor-pointer group text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
              id="brand-logo-btn"
            >
              <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary-600 text-white font-extrabold text-base shadow-sm group-hover:bg-primary-500 transition-colors shrink-0">
                S
              </div>
              <div className="flex flex-col leading-tight">
                <span className="font-black font-display text-lg sm:text-xl tracking-tight text-slate-900 group-hover:text-primary-700 transition-colors">
                  Swine<span className="text-primary-600">Sync</span>
                </span>
                <span className="text-[11px] font-semibold text-slate-600">
                  for Ambo &amp; Ang&apos;s Oink Yard
                </span>
              </div>
            </button>
          </div>

          {/* Desktop Navigation Links */}
          {isLandingMode && (
            <div className="hidden lg:flex items-center gap-1" role="navigation" aria-label="Landing sections">
              {publicNavItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive(item.id) ? 'location' : undefined}
                  id={`nav-${item.id}-desktop`}
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${isActive(item.id)
                      ? 'bg-emerald-50 text-emerald-800 font-semibold'
                      : 'text-slate-600 font-medium hover:text-slate-900 hover:bg-slate-100/70'
                    }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {/* Desktop Action Area: Login / User Controls */}
          <div className="hidden lg:flex items-center gap-4">
            {displayName ? (
              <div className="flex items-center gap-3 bg-slate-50 pl-3 pr-2 py-1.5 rounded-2xl border border-slate-100" id="desktop-user-profile">
                <div className="flex items-center gap-2">
                  <span className="flex items-center justify-center w-7 h-7 rounded-full bg-primary-100 text-primary-700 font-semibold text-xs">
                    {displayName.charAt(0).toUpperCase()}
                  </span>
                  <div className="flex flex-col text-left">
                    <span className="text-xs text-slate-600 leading-none">Staff Portal</span>
                    <span className="text-xs font-bold text-slate-800">{displayName}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                  aria-label="Exit staff portal"
                  title="Exit Staff Portal"
                  id="nav-logout-btn-desktop"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm rounded-xl shadow-md hover:shadow-lg shadow-slate-950/10 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                id="nav-login-btn-desktop"
              >
                Staff Login
              </button>
            )}
          </div>

          {/* Mobile Menu Hamburger Toggle */}
          <div className="flex items-center lg:hidden">
            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 transition-colors cursor-pointer"
              aria-label="Toggle navigation menu"
              aria-expanded={isOpen}
              id="mobile-menu-toggle"
            >
              {isOpen ? <X className="w-6 h-6" aria-hidden="true" /> : <Menu className="w-6 h-6" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Navigation Panel */}
      {isOpen && (
        <div className="lg:hidden border-t border-slate-100 bg-white" id="mobile-navigation-drawer">
          <div className="px-4 pt-2 pb-6 space-y-1.5 shadow-inner">
            {isLandingMode && publicNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive(item.id) ? 'location' : undefined}
                id={`nav-${item.id}-mobile`}
                className={`w-full text-left min-h-[44px] px-4 py-3 rounded-xl text-base font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${isActive(item.id)
                    ? 'bg-emerald-50 text-emerald-800 border-l-4 border-emerald-600'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
              >
                {item.label}
              </button>
            ))}

            <div className="pt-4 border-t border-slate-100 mt-4">
              {displayName ? (
                <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-100" id="mobile-user-profile">
                  <div className="flex items-center gap-2.5">
                    <span className="flex items-center justify-center w-9 h-9 rounded-full bg-primary-100 text-primary-700 font-bold text-sm">
                      {displayName.charAt(0).toUpperCase()}
                    </span>
                    <div className="flex flex-col text-left">
                      <span className="text-xs text-slate-600">Staff Portal</span>
                      <span className="text-sm font-extrabold text-slate-800">{displayName}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onLogout();
                      setIsOpen(false);
                    }}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                    id="nav-logout-btn-mobile"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    Exit Portal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onOpenLogin();
                    setIsOpen(false);
                  }}
                  className="flex items-center justify-center w-full min-h-[44px] py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-xl shadow-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                  id="nav-login-btn-mobile"
                >
                  Staff Login
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}