import React, { useState, useRef } from 'react';
import {
  Search,
  ChevronRight,
  Scaling,
  ArrowLeftRight,
  FileText,
  Zap,
  Layers,
  Scissors,
  Lock,
  Heart,
  X,
} from 'lucide-react';
import { AppFile, CoreEngineId, NavTabId, SecuritySession } from './types';
import { Header } from './components/Header';
import { HeroCard } from './components/HeroCard';
import { CoreEnginesGrid } from './components/CoreEnginesGrid';
import { MoreEnginesBar } from './components/MoreEnginesBar';
import { BottomNav } from './components/BottomNav';
import { PhoneContainer } from './components/PhoneContainer';
import { CoreEngineModal } from './components/CoreEngineModal';
import { SettingsView } from './components/SettingsView';
import { PdfTools } from './components/PdfTools';
import { FormatConverter } from './components/FormatConverter';
import { ImageResizer } from './components/ImageResizer';
import { playHaptic } from './utils/audio';

interface ToolItem {
  id: string;
  name: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}

const EDIT_TOOLS: ToolItem[] = [
  {
    id: 'resizer',
    name: 'Image Resizer',
    subtitle: 'Custom dimensions, aspect ratio lock, resolution presets',
    icon: Scaling,
  },
  {
    id: 'converter',
    name: 'Format Converter',
    subtitle: 'Convert between PNG, JPG, WEBP, HEIC, GIF & SVG',
    icon: ArrowLeftRight,
  },
  {
    id: 'pdf',
    name: 'PDF ↔ Image Suite',
    subtitle: 'Extract PDF pages as images or compile to PDF document',
    icon: FileText,
  },
  {
    id: 'compress',
    name: 'Compress Engine',
    subtitle: 'Reduce file size and strip metadata while keeping clarity',
    icon: Zap,
  },
  {
    id: 'merge',
    name: 'Merge Engine',
    subtitle: 'Combine multiple files or images into a single container',
    icon: Layers,
  },
  {
    id: 'split',
    name: 'Split Engine',
    subtitle: 'Slice files into secure partitions and chunks',
    icon: Scissors,
  },
  {
    id: 'protect',
    name: 'Protect Engine',
    subtitle: 'Zero-knowledge AES-256 client-side file encryption',
    icon: Lock,
  },
];

export default function App() {
  const [themeMode, setThemeMode] = useState<'light' | 'dark' | 'system'>(() => {
    return (localStorage.getItem('pk_theme_mode') as 'light' | 'dark' | 'system') || 'system';
  });

  const [isSystemDark, setIsSystemDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (e: MediaQueryListEvent) => setIsSystemDark(e.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);

  const darkMode = themeMode === 'system' ? isSystemDark : themeMode === 'dark';

  const handleToggleDarkMode = () => {
    const nextMode = darkMode ? 'light' : 'dark';
    setThemeMode(nextMode);
    localStorage.setItem('pk_theme_mode', nextMode);
  };

  const handleThemeChange = (mode: 'light' | 'dark' | 'system') => {
    setThemeMode(mode);
    localStorage.setItem('pk_theme_mode', mode);
  };

  const [activeTab, setActiveTab] = useState<NavTabId>('tools');
  const [searchQuery, setSearchQuery] = useState('');
  const [favouriteToolIds, setFavouriteToolIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('pk_favourite_tools');
      return saved ? JSON.parse(saved) : ['resizer', 'converter', 'compress'];
    } catch {
      return ['resizer', 'converter', 'compress'];
    }
  });

  const toggleFavourite = (toolId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    playHaptic('toggle');
    setFavouriteToolIds((prev) => {
      const exists = prev.includes(toolId);
      const updated = exists ? prev.filter((id) => id !== toolId) : [...prev, toolId];
      localStorage.setItem('pk_favourite_tools', JSON.stringify(updated));
      return updated;
    });
  };

  // Selected file state
  const [selectedFile, setSelectedFile] = useState<AppFile | null>(null);

  // Security session state
  const [session, setSession] = useState<SecuritySession>({
    isActive: true,
    sessionId: 'SEC-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
    startedAt: Date.now(),
    encryptionKeyFingerprint: 'SHA256:7f8e...3a19',
    memoryBufferBytes: 0,
    autoWipeMinutes: 15,
    zeroTraceMode: true,
  });

  const handleToggleSession = () => {
    playHaptic('toggle');
    setSession((prev) => ({
      ...prev,
      isActive: !prev.isActive,
      startedAt: !prev.isActive ? Date.now() : null,
    }));
  };

  const handleFileSelect = (file: File) => {
    const isImg = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf';
    const isTxt =
      file.type.startsWith('text/') || file.name.endsWith('.txt') || file.name.endsWith('.json');
    const appFile: AppFile = {
      id: Math.random().toString(36).substring(2, 9),
      name: file.name,
      size: file.size,
      type: file.type || 'application/octet-stream',
      lastModified: file.lastModified,
      dataUrl: isImg ? URL.createObjectURL(file) : undefined,
      isImage: isImg,
      isPdf: isPdf,
      isText: isTxt,
      fileObject: file,
    };
    setSelectedFile(appFile);
  };

  // Modals state
  const [activeCoreEngine, setActiveCoreEngine] = useState<CoreEngineId | null>(null);
  const [activeToolModal, setActiveToolModal] = useState<'resizer' | 'converter' | 'pdf' | null>(
    null
  );

  // Scroll position lock & preservation
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const savedScrollPos = useRef<number>(0);

  const isAnyModalOpen = activeCoreEngine !== null || activeToolModal !== null;

  const openCoreEngine = (id: CoreEngineId) => {
    if (scrollContainerRef.current) {
      savedScrollPos.current = scrollContainerRef.current.scrollTop;
    }
    setActiveCoreEngine(id);
  };

  const closeCoreEngine = () => {
    setActiveCoreEngine(null);
    requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = savedScrollPos.current;
      }
    });
  };

  const openToolModal = (id: 'resizer' | 'converter' | 'pdf') => {
    if (scrollContainerRef.current) {
      savedScrollPos.current = scrollContainerRef.current.scrollTop;
    }
    setActiveToolModal(id);
  };

  const closeToolModal = () => {
    setActiveToolModal(null);
    requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = savedScrollPos.current;
      }
    });
  };

  const handleToolClick = (toolId: string) => {
    playHaptic('tap');
    if (toolId === 'resizer' || toolId === 'converter' || toolId === 'pdf') {
      openToolModal(toolId);
    } else if (
      toolId === 'compress' ||
      toolId === 'merge' ||
      toolId === 'split' ||
      toolId === 'protect'
    ) {
      openCoreEngine(toolId as CoreEngineId);
    }
  };

  const filteredTools = EDIT_TOOLS.filter((t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return t.name.toLowerCase().includes(q) || t.subtitle.toLowerCase().includes(q);
  });

  const favouriteTools = EDIT_TOOLS.filter((t) => favouriteToolIds.includes(t.id));

  return (
    <PhoneContainer darkMode={darkMode}>
      {/* Primary Vertical Scroll Container */}
      <div
        ref={scrollContainerRef}
        style={{
          overflowY: isAnyModalOpen ? 'hidden' : 'auto',
          paddingBottom:
            'calc(var(--nav-height, 80px) + var(--nav-bottom, 16px) + 24px + env(safe-area-inset-bottom, 0px))',
          WebkitOverflowScrolling: 'touch',
          overscrollBehaviorY: 'contain',
          touchAction: 'pan-y',
        }}
        className="relative flex-1 min-h-0 min-w-0 flex flex-col z-10 no-scrollbar overflow-x-hidden"
      >
        {/* ================= TAB 1: HOME ================= */}
        {activeTab === 'home' && (
          <div className="flex flex-col animate-in fade-in duration-200">
            <Header
              darkMode={darkMode}
              onToggleDarkMode={handleToggleDarkMode}
              sessionActive={session.isActive}
            />

            <HeroCard
              darkMode={darkMode}
              selectedFile={selectedFile}
              onFileSelect={handleFileSelect}
              onClearFile={() => setSelectedFile(null)}
              session={session}
              onStartSession={handleToggleSession}
              onOpenResizer={() => openToolModal('resizer')}
              onOpenConverter={() => openToolModal('converter')}
              onOpenPdfTools={() => openToolModal('pdf')}
            />

            <CoreEnginesGrid
              darkMode={darkMode}
              onSelectEngine={(engineId) => openCoreEngine(engineId)}
            />

            <MoreEnginesBar
              darkMode={darkMode}
              onOpenCatalog={() => {
                setActiveTab('tools');
              }}
            />
          </div>
        )}

        {/* ================= TAB 2: TOOLS ================= */}
        {activeTab === 'tools' && (
          <div className="flex flex-col animate-in fade-in duration-200">
            <Header
              darkMode={darkMode}
              onToggleDarkMode={handleToggleDarkMode}
              sessionActive={session.isActive}
            />

            {/* Title: "All Tools" 36px extra bold */}
            <div className="px-5 mt-4 mb-3">
              <h1
                className={`text-[36px] font-black tracking-tight leading-tight transition-colors ${
                  darkMode ? 'text-white' : 'text-[#121212]'
                }`}
              >
                All Tools
              </h1>
            </div>

            {/* Search Bar */}
            <div className="px-4 mb-5">
              <div
                className={`w-full h-[56px] rounded-[28px] flex items-center px-2.5 transition-all ${
                  darkMode ? 'liquid-glass-dark' : 'liquid-glass'
                }`}
                style={{
                  backgroundColor: darkMode ? 'rgba(34, 25, 26, 0.75)' : 'rgba(254, 254, 254, 0.80)',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                  border: darkMode
                    ? '1px solid rgba(255, 255, 255, 0.12)'
                    : '1px solid rgba(254, 254, 254, 0.65)',
                  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)',
                }}
              >
                {/* Search Icon inside circle */}
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 mr-3 ${
                    darkMode ? 'bg-[#3D2527]' : 'bg-[#F9E4E3]'
                  }`}
                >
                  <Search className="w-5 h-5 text-[#DF3D30]" />
                </div>
                {/* Search Input */}
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search for a tool..."
                  className={`w-full bg-transparent text-[16px] font-normal focus:outline-none placeholder:text-[#8A8A8A] ${
                    darkMode ? 'text-white' : 'text-[#121212]'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="p-1 mr-1 text-[#8A8A8A] hover:text-[#CA4639]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Section Label: "EDIT TOOLS" */}
            <div className="ml-5 mb-3">
              <span className="text-[12px] font-semibold text-[#8A8A8A] tracking-[2px] uppercase">
                EDIT TOOLS
              </span>
            </div>

            {/* List Cards */}
            <div className="px-4 flex flex-col gap-3">
              {filteredTools.map((tool) => {
                const IconComponent = tool.icon;
                const isFav = favouriteToolIds.includes(tool.id);
                return (
                  <div
                    key={tool.id}
                    onClick={() => handleToolClick(tool.id)}
                    className="w-full h-[84px] rounded-[20px] flex items-center px-4 transition-all cursor-pointer active:scale-[0.98] group select-none"
                    style={{
                      backgroundColor: darkMode
                        ? 'rgba(34, 25, 26, 0.65)'
                        : 'rgba(254, 254, 254, 0.65)',
                      backdropFilter: 'blur(15px)',
                      WebkitBackdropFilter: 'blur(15px)',
                      border: darkMode
                        ? '1px solid rgba(255, 255, 255, 0.10)'
                        : '1px solid rgba(254, 254, 254, 0.50)',
                      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.05)',
                    }}
                  >
                    {/* Left: Icon container 48x48 radius 14px background #F9E4E3, icon #DF3D30 */}
                    <div
                      className={`w-[48px] h-[48px] rounded-[14px] flex items-center justify-center flex-shrink-0 mr-3.5 transition-transform duration-200 group-hover:scale-105 ${
                        darkMode ? 'bg-[#3D2527]' : 'bg-[#F9E4E3]'
                      }`}
                    >
                      <IconComponent className="w-[22px] h-[22px] text-[#DF3D30]" />
                    </div>

                    {/* Middle: Title 15px bold, subtitle 12px #8A8A8A */}
                    <div className="flex-1 min-w-0 pr-2">
                      <h3
                        className={`text-[15px] font-bold leading-tight truncate ${
                          darkMode ? 'text-white' : 'text-[#121212]'
                        }`}
                      >
                        {tool.name}
                      </h3>
                      <p className="text-[12px] text-[#8A8A8A] truncate mt-0.5 leading-tight">
                        {tool.subtitle}
                      </p>
                    </div>

                    {/* Favourite toggle icon */}
                    <button
                      type="button"
                      aria-label={isFav ? 'Remove from favourites' : 'Add to favourites'}
                      onClick={(e) => toggleFavourite(tool.id, e)}
                      className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors mr-1"
                    >
                      <Heart
                        className={`w-4 h-4 transition-colors ${
                          isFav ? 'text-[#DF3D30] fill-[#DF3D30]' : 'text-gray-300 dark:text-white/20'
                        }`}
                      />
                    </button>

                    {/* Right: Chevron arrow */}
                    <div className="flex items-center justify-center flex-shrink-0 ml-0.5">
                      <ChevronRight className="w-4 h-4 text-[#8A8A8A] group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 3: FAVOURITE ================= */}
        {activeTab === 'favourite' && (
          <div className="flex flex-col animate-in fade-in duration-200">
            <Header
              darkMode={darkMode}
              onToggleDarkMode={handleToggleDarkMode}
              sessionActive={session.isActive}
            />

            {/* Title */}
            <div className="px-5 mt-4 mb-3">
              <h1
                className={`text-[36px] font-black tracking-tight leading-tight transition-colors ${
                  darkMode ? 'text-white' : 'text-[#121212]'
                }`}
              >
                Favourites
              </h1>
            </div>

            {/* Section Label */}
            <div className="ml-5 mb-3">
              <span className="text-[12px] font-semibold text-[#8A8A8A] tracking-[2px] uppercase">
                PINNED ENGINES ({favouriteTools.length})
              </span>
            </div>

            {/* Favourites List */}
            <div className="px-4 flex flex-col gap-3">
              {favouriteTools.length === 0 ? (
                <div
                  className={`p-8 rounded-[28px] text-center border ${
                    darkMode ? 'bg-white/5 border-white/10 text-white' : 'bg-white/70 border-white/60 text-[#121212]'
                  }`}
                >
                  <Heart className="w-10 h-10 text-[#DF3D30]/40 mx-auto mb-2" />
                  <p className="font-bold text-sm">No favourite engines yet</p>
                  <p className="text-xs text-[#8A8A8A] mt-1 max-w-xs mx-auto">
                    Tap the heart icon on any tool card in the Tools tab to quickly access your most used features here.
                  </p>
                </div>
              ) : (
                favouriteTools.map((tool) => {
                  const IconComponent = tool.icon;
                  return (
                    <div
                      key={tool.id}
                      onClick={() => handleToolClick(tool.id)}
                      className="w-full h-[84px] rounded-[20px] flex items-center px-4 transition-all cursor-pointer active:scale-[0.98] group select-none"
                      style={{
                        backgroundColor: darkMode
                          ? 'rgba(34, 25, 26, 0.65)'
                          : 'rgba(254, 254, 254, 0.65)',
                        backdropFilter: 'blur(15px)',
                        WebkitBackdropFilter: 'blur(15px)',
                        border: darkMode
                          ? '1px solid rgba(255, 255, 255, 0.10)'
                          : '1px solid rgba(254, 254, 254, 0.50)',
                        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.05)',
                      }}
                    >
                      <div
                        className={`w-[48px] h-[48px] rounded-[14px] flex items-center justify-center flex-shrink-0 mr-3.5 ${
                          darkMode ? 'bg-[#3D2527]' : 'bg-[#F9E4E3]'
                        }`}
                      >
                        <IconComponent className="w-[22px] h-[22px] text-[#DF3D30]" />
                      </div>

                      <div className="flex-1 min-w-0 pr-2">
                        <h3
                          className={`text-[15px] font-bold leading-tight truncate ${
                            darkMode ? 'text-white' : 'text-[#121212]'
                          }`}
                        >
                          {tool.name}
                        </h3>
                        <p className="text-[12px] text-[#8A8A8A] truncate mt-0.5 leading-tight">
                          {tool.subtitle}
                        </p>
                      </div>

                      <button
                        type="button"
                        aria-label="Remove from favourites"
                        onClick={(e) => toggleFavourite(tool.id, e)}
                        className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors mr-1"
                      >
                        <Heart className="w-4 h-4 text-[#DF3D30] fill-[#DF3D30]" />
                      </button>

                      <div className="flex items-center justify-center flex-shrink-0 ml-0.5">
                        <ChevronRight className="w-4 h-4 text-[#8A8A8A]" />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 4: SETTINGS ================= */}
        {activeTab === 'settings' && (
          <SettingsView
            darkMode={darkMode}
            themeMode={themeMode}
            onThemeChange={handleThemeChange}
            onBack={() => setActiveTab('home')}
          />
        )}
      </div>

      {/* Floating Bottom Navigation */}
      <BottomNav
        darkMode={darkMode}
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
        }}
        favouriteCount={favouriteToolIds.length}
      />

      {/* ================= CORE ENGINE MODALS (Merge, Compress, Split, Protect) ================= */}
      {activeCoreEngine && (
        <CoreEngineModal
          engineId={activeCoreEngine}
          darkMode={darkMode}
          initialFile={selectedFile}
          onClose={closeCoreEngine}
          onReplaceFile={handleFileSelect}
        />
      )}

      {/* ================= TOOL SUITE MODALS (Resizer, Converter, PDF Suite) ================= */}
      {activeToolModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
          style={{ touchAction: 'none' }}
          onClick={closeToolModal}
        >
          <div
            className={`relative w-full max-w-[460px] max-h-[88dvh] flex flex-col rounded-[32px] overflow-hidden shadow-2xl transition-all duration-300 ${
              darkMode
                ? 'bg-[#1C1516] text-white border border-white/10'
                : 'bg-[#FEFEFE] text-[#121212] border border-white/60'
            }`}
            style={{ touchAction: 'pan-y' }}
            onClick={(e) => e.stopPropagation()}
          >
            {activeToolModal === 'resizer' && (
              <ImageResizer
                darkMode={darkMode}
                initialFile={selectedFile}
                onClose={closeToolModal}
                onFileChange={handleFileSelect}
              />
            )}
            {activeToolModal === 'converter' && (
              <FormatConverter
                darkMode={darkMode}
                initialFile={selectedFile}
                onClose={closeToolModal}
                onFileChange={handleFileSelect}
              />
            )}
            {activeToolModal === 'pdf' && (
              <PdfTools
                darkMode={darkMode}
                initialFile={selectedFile}
                onClose={closeToolModal}
                onFileChange={handleFileSelect}
              />
            )}
          </div>
        </div>
      )}
    </PhoneContainer>
  );
}
