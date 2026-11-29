import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore, NavView } from '../context/StoreContext';

export const Header: React.FC = () => {
  const {
    activeView,
    setActiveView,
    searchQuery,
    setSearchQuery,
    storeConfig,
    inquiries,
    openInquiryModal,
    inquiryModal,
    detailProduct,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchQuery);

  const pendingInquiriesCount = inquiries.filter(i => i.status === 'PENDING REPLY').length;

  useEffect(() => {
    if (inquiryModal.isOpen || detailProduct) {
      setMobileMenuOpen(false);
      setMobileSearchOpen(false);
    }
  }, [inquiryModal.isOpen, detailProduct]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileMenuOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (localSearch.trim()) {
      setSearchQuery(localSearch.trim());
      setActiveView('product-catalogue');
      setMobileMenuOpen(false);
      setMobileSearchOpen(false);
    }
  };

  const navLinks: { label: string; view: NavView }[] = [
    { label: 'Home', view: 'home' },
    { label: 'Product Catalogue', view: 'product-catalogue' },
    { label: 'Printing & Xerox Services', view: 'printing-and-services' },
    { label: 'Categories', view: 'categories' },
    { label: 'About Us', view: 'about-us' },
    { label: 'Contact Us', view: 'contact-us' },
  ];

  return (
    <header className="fixed top-0 w-full z-40 bg-white/95 backdrop-blur-md shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-[#e5eeff]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 flex flex-col justify-between py-1.5">
        {/* Top Row: Brand, Search, Action Buttons */}
        <div className="flex items-center justify-between gap-3 sm:gap-4 pt-1">
          {/* Logo & Brand Info */}
          <div
            className="flex items-center gap-3 cursor-pointer select-none"
            onClick={() => setActiveView('home')}
          >
            <img
              alt="S V Copiers / Xerox Logo"
              className="h-8 w-auto object-contain shrink-0"
              src="/assets/sv-copiers-logo.svg"
            />
            <div className="flex flex-col">
              <span className="font-['Space_Grotesk'] text-lg sm:text-xl font-bold tracking-tight text-[#0b1c30] leading-none uppercase">
                {storeConfig.storeName}
              </span>
              <span className="font-['Space_Grotesk'] text-[10px] text-[#45464d] uppercase tracking-wider hidden sm:inline-block mt-0.5">
                {storeConfig.subtitle}
              </span>
            </div>
            <div className="hidden xl:flex items-center gap-1.5 bg-[#eff4ff] px-2.5 py-1 rounded-lg border border-[#dce9ff]">
              <span className="w-2 h-2 rounded-full bg-[#fea619] animate-pulse"></span>
              <span className="font-['Space_Grotesk'] text-[11px] text-[#0b1c30] font-semibold">
                Ahmedabad • Open until {storeConfig.closeTime}
              </span>
            </div>
          </div>

          {/* Search Box in Header */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden min-[1024px]:block flex-1 max-w-md mx-3"
          >
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3 text-[#45464d] text-[18px]">
                search
              </span>
              <input
                className="w-full pl-9 pr-4 py-1.5 bg-[#eff4ff] text-[#0b1c30] placeholder:text-[#76777d] font-['Plus_Jakarta_Sans'] text-xs rounded-lg border border-transparent focus:border-[#0b1c30] focus:bg-white focus:outline-none transition-all"
                placeholder="Search by GSM, brand, binding type, or service..."
                type="search"
                value={localSearch}
                onChange={e => setLocalSearch(e.target.value)}
              />
            </div>
          </form>

          {/* Action Links */}
          <div className="flex items-center gap-2 shrink-0 max-[1024px]:hidden">
            <button
              onClick={() => openInquiryModal('Direct In-Store Inquiry')}
              className="inline-flex items-center gap-1.5 bg-[#131b2e] text-white font-['Space_Grotesk'] text-xs font-semibold px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg hover:bg-[#fea619] hover:text-[#684000] transition-all shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">call</span>
              <span className="hidden sm:inline">Contact Shop</span>
              <span className="sm:hidden">Contact</span>
            </button>

            <button
              onClick={() => setActiveView('admin-portal')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-lg font-['Space_Grotesk'] text-xs font-semibold transition-all border cursor-pointer ${
                activeView === 'admin-portal'
                  ? 'bg-[#131b2e] text-white border-[#131b2e]'
                  : 'bg-[#eff4ff] text-[#0b1c30] border-[#dce9ff] hover:bg-[#dce9ff]'
              }`}
              title="Catalog Control Plane"
            >
              <span className="material-symbols-outlined text-[16px]">lock</span>
              <span>Admin</span>
              {pendingInquiriesCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-[#fea619]"></span>
              )}
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 text-[#0b1c30] hover:bg-[#eff4ff] rounded-lg"
              aria-label="Toggle Navigation Menu"
            >
              <span className="material-symbols-outlined text-[22px]">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {/* Bottom Row: Navigation Links */}
        <div className="flex items-center justify-between pb-1 mt-1">
          <nav className="hidden lg:flex items-center gap-1 overflow-x-auto py-1">
            {navLinks.map(link => {
              const isActive = activeView === link.view;
              return (
                <button
                  key={link.view}
                  onClick={() => setActiveView(link.view)}
                  className={`px-3 py-1 font-['Plus_Jakarta_Sans'] text-xs transition-all rounded-lg whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#dce9ff] text-[#0b1c30] font-bold shadow-sm'
                      : 'text-[#45464d] hover:text-[#0b1c30] hover:bg-[#eff4ff] font-medium'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          <div className="flex xl:hidden items-center gap-1.5 text-[#45464d] font-['Space_Grotesk'] text-[11px]">
            <span className="w-2 h-2 rounded-full bg-[#fea619]"></span>
            <span>Open until {storeConfig.closeTime}</span>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className="lg:hidden max-[1024px]:hidden border-t border-[#e5eeff] py-2 flex flex-col gap-1 bg-white">
            <form onSubmit={handleSearchSubmit} className="mb-2">
              <div className="relative flex items-center">
                <span className="material-symbols-outlined absolute left-3 text-[#45464d] text-[18px]">
                  search
                </span>
                <input
                  className="w-full pl-9 pr-3 py-2 bg-[#eff4ff] text-[#0b1c30] placeholder:text-[#76777d] font-['Plus_Jakarta_Sans'] text-xs rounded-lg focus:outline-none"
                  placeholder="Search products, services, paper GSM..."
                  type="search"
                  value={localSearch}
                  onChange={e => setLocalSearch(e.target.value)}
                />
              </div>
            </form>

            {navLinks.map(link => {
              const isActive = activeView === link.view;
              return (
                <button
                  key={link.view}
                  onClick={() => {
                    setActiveView(link.view);
                    setMobileMenuOpen(false);
                  }}
                  className={`text-left px-3 py-2 font-['Plus_Jakarta_Sans'] text-sm rounded-lg transition-colors ${
                    isActive
                      ? 'bg-[#dce9ff] text-[#0b1c30] font-bold'
                      : 'text-[#45464d] hover:bg-[#eff4ff]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {createPortal(
        <div className="min-[1024px]:hidden">
          {(mobileMenuOpen || mobileSearchOpen) && (
            mobileSearchOpen ? (
              <form
                onSubmit={handleSearchSubmit}
                className="fixed inset-x-0 top-0 z-40 border-b border-[#e5eeff] bg-white px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 shadow-[0_4px_18px_rgba(11,28,48,0.12)]"
              >
                <label htmlFor="mobile-product-search" className="sr-only">
                  Search products and services
                </label>
                <div className="relative mx-auto flex max-w-lg items-center">
                  <span className="material-symbols-outlined absolute left-3 text-[#45464d] text-[20px]">
                    search
                  </span>
                  <input
                    id="mobile-product-search"
                    autoFocus
                    className="w-full rounded-xl border border-[#dce9ff] bg-[#eff4ff] py-3 pl-10 pr-3 text-sm text-[#0b1c30] placeholder:text-[#76777d] focus:border-[#0b1c30] focus:bg-white focus:outline-none"
                    placeholder="Search products and services..."
                    type="search"
                    value={localSearch}
                    onChange={e => setLocalSearch(e.target.value)}
                  />
                </div>
              </form>
            ) : (
              <div className="fixed inset-0 z-40">
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="absolute inset-0 h-full w-full bg-[#0b1c30]/45"
                />
                <aside
                  aria-label="Mobile navigation menu"
                  className="absolute inset-y-0 left-0 flex w-[min(84vw,360px)] flex-col bg-white shadow-[8px_0_32px_rgba(11,28,48,0.18)]"
                >
                  <div className="flex items-center justify-between border-b border-[#e5eeff] px-5 py-4 pt-[calc(1rem+env(safe-area-inset-top))]">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('home');
                        setMobileMenuOpen(false);
                      }}
                      className="flex min-w-0 items-center gap-3 text-left"
                    >
                      <img
                        alt=""
                        className="h-9 w-auto shrink-0 object-contain"
                        src="/assets/sv-copiers-logo.svg"
                      />
                      <span className="truncate font-['Space_Grotesk'] text-sm font-bold uppercase text-[#0b1c30]">
                        {storeConfig.storeName}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen(false)}
                      aria-label="Close navigation menu"
                      className="ml-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#eff4ff] text-[#45464d] hover:bg-[#dce9ff]"
                    >
                      <span className="material-symbols-outlined text-[20px]">close</span>
                    </button>
                  </div>
                  <nav aria-label="Mobile navigation" className="flex flex-col gap-1 overflow-y-auto p-3">
                    {navLinks.map(link => {
                      const isActive = activeView === link.view;
                      return (
                        <button
                          key={link.view}
                          onClick={() => {
                            setActiveView(link.view);
                            setMobileMenuOpen(false);
                          }}
                          className={`rounded-lg px-4 py-3 text-left text-sm transition-colors ${
                            isActive
                              ? 'bg-[#dce9ff] font-bold text-[#0b1c30]'
                              : 'text-[#45464d] hover:bg-[#eff4ff]'
                          }`}
                        >
                          {link.label}
                        </button>
                      );
                    })}
                  </nav>
                </aside>
              </div>
            )
          )}

          <nav
            aria-label="Quick navigation"
            className={`fixed inset-x-0 bottom-0 ${
              mobileMenuOpen ? 'z-30' : 'z-40'
            } border-t border-[#e5eeff] bg-white/95 px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-4px_18px_rgba(11,28,48,0.1)] backdrop-blur-md`}
          >
            <div className="mx-auto flex items-center justify-around">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(!mobileMenuOpen);
                  setMobileSearchOpen(false);
                }}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                className={`flex h-11 w-12 items-center justify-center rounded-xl transition-colors ${
                  mobileMenuOpen ? 'bg-[#eff4ff] text-[#0b1c30]' : 'text-[#45464d] hover:bg-[#eff4ff]'
                }`}
              >
                <span className="material-symbols-outlined text-[25px]">
                  {mobileMenuOpen ? 'close' : 'menu'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileSearchOpen(!mobileSearchOpen);
                  setMobileMenuOpen(false);
                }}
                aria-label={mobileSearchOpen ? 'Close search' : 'Search products and services'}
                aria-expanded={mobileSearchOpen}
                className={`flex h-11 w-12 items-center justify-center rounded-xl transition-colors ${
                  mobileSearchOpen ? 'bg-[#eff4ff] text-[#0b1c30]' : 'text-[#45464d] hover:bg-[#eff4ff]'
                }`}
              >
                <span className="material-symbols-outlined text-[25px]">search</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView('home');
                  setMobileMenuOpen(false);
                  setMobileSearchOpen(false);
                }}
                aria-label="Home"
                className="flex h-11 w-12 items-center justify-center rounded-xl text-[#45464d] transition-colors hover:bg-[#eff4ff]"
              >
                <span className="material-symbols-outlined text-[25px]">home</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setMobileSearchOpen(false);
                  openInquiryModal('Direct In-Store Inquiry');
                }}
                aria-label="Contact shop"
                className="relative flex h-11 w-12 items-center justify-center rounded-xl text-[#45464d] transition-colors hover:bg-[#eff4ff]"
              >
                <span className="material-symbols-outlined text-[25px]">chat_bubble</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView('admin-portal');
                  setMobileMenuOpen(false);
                  setMobileSearchOpen(false);
                }}
                aria-label="Admin"
                className={`flex h-11 w-12 items-center justify-center rounded-xl transition-colors ${
                  activeView === 'admin-portal'
                    ? 'bg-[#eff4ff] text-[#0b1c30]'
                    : 'text-[#45464d] hover:bg-[#eff4ff]'
                }`}
              >
                <span className="material-symbols-outlined text-[25px]">person</span>
              </button>
            </div>
          </nav>
        </div>,
        document.body
      )}
    </header>
  );
};
