import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Home,
  Lightbulb,
  LightbulbOff,
  MapPin,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import {
  CAMPUS_LANDMARKS,
  CampusLandmark,
  ZONE_META,
  ZoneId,
} from './data/campusData';
import { ProjectedLabel, SchoolMapEngine } from './scene/SchoolMapEngine';

function formatThaiTime(hourFloat: number): { clock: string; period: string; isNight: boolean } {
  const totalMins = Math.round(hourFloat * 60);
  const h = Math.floor(totalMins / 60) % 24;
  const m = totalMins % 60;
  const clock = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} น.`;

  let period = 'กลางวัน';
  if (h < 7) period = 'ยามเช้าตรู่';
  else if (h < 11) period = 'ช่วงเช้า';
  else if (h < 15) period = 'กลางวันแดดจ้า';
  else if (h < 17) period = 'ช่วงบ่าย';
  else if (h < 19) period = 'ยามเย็นใกล้ค่ำ';
  else period = 'กลางคืน · เปิดไฟอาคารและไฟถนน';

  const isNight = hourFloat >= 18.2 || hourFloat < 6.3;
  return { clock, period, isNight };
}

const TIME_PRESETS = [
  { id: 'morning', label: 'เช้า', hour: 7.2, icon: Sunrise },
  { id: 'noon', label: 'กลางวัน', hour: 12.0, icon: Sun },
  { id: 'evening', label: 'เย็น', hour: 17.8, icon: Sunset },
  { id: 'night', label: 'กลางคืน', hour: 21.0, icon: Moon },
] as const;

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SchoolMapEngine | null>(null);
  const labelElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const compassRef = useRef<HTMLDivElement | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeZone, setActiveZone] = useState<ZoneId>('all');
  const [hour, setHour] = useState<number>(10.5);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [buildingLightsOn, setBuildingLightsOn] = useState<boolean>(true);
  const [leftMenuOpen, setLeftMenuOpen] = useState<boolean>(true);
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(true);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  const { clock, period, isNight } = useMemo(() => formatThaiTime(hour), [hour]);

  const filteredLandmarks = useMemo(() => {
    if (activeZone === 'all') return CAMPUS_LANDMARKS;
    return CAMPUS_LANDMARKS.filter((lm) => lm.zone === activeZone);
  }, [activeZone]);

  const selectedLandmark: CampusLandmark | null = useMemo(
    () => CAMPUS_LANDMARKS.find((lm) => lm.id === selectedId) ?? null,
    [selectedId],
  );

  const handleUpdateLabels = useCallback((projected: ProjectedLabel[]) => {
    const labelsEnabled = showLabelsRef.current;
    const currentSelected = selectedIdRef.current;

    for (let i = 0; i < projected.length; i++) {
      const item = projected[i];
      const el = labelElsRef.current.get(item.id);
      if (!el) continue;

      const lm = CAMPUS_LANDMARKS[i];
      const isSelected = currentSelected === item.id;
      const shouldShow =
        labelsEnabled &&
        item.visible &&
        (lm.priorityLabel || isSelected || item.distance < 78);

      if (!shouldShow) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }

      const scale = isSelected
        ? 1.05
        : Math.max(0.84, Math.min(1, 1.06 - item.distance * 0.0022));
      el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
      el.style.zIndex = isSelected ? '30' : String(Math.max(10, Math.round(200 - item.distance)));
    }
  }, []);

  const handleUpdateCompass = useCallback((angleDeg: number) => {
    if (compassRef.current) {
      compassRef.current.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
    }
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new SchoolMapEngine(container, {
      onSelectLandmark: (id) => setSelectedId(id),
      onUpdateLabels: handleUpdateLabels,
      onUpdateCompass: handleUpdateCompass,
      onWebGLContextLost: () => setContextLost(true),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleUpdateLabels, handleUpdateCompass]);

  const selectAndFly = useCallback((id: string | null) => {
    setSelectedId(id);
    engineRef.current?.focusLandmark(id);
  }, []);

  const handleHourChange = useCallback((nextHour: number) => {
    setHour(nextHour);
    engineRef.current?.setTimeOfDay(nextHour);
  }, []);

  const handleToggleBuildingLights = useCallback(() => {
    setBuildingLightsOn((prev) => {
      const next = !prev;
      engineRef.current?.setBuildingLightsEnabled(next);
      return next;
    });
  }, []);

  const stepLandmark = useCallback(
    (direction: -1 | 1) => {
      const list = CAMPUS_LANDMARKS;
      if (!selectedId) {
        selectAndFly(list[0].id);
        return;
      }
      const idx = list.findIndex((item) => item.id === selectedId);
      const nextIdx = (idx + direction + list.length) % list.length;
      selectAndFly(list[nextIdx].id);
    },
    [selectedId, selectAndFly],
  );

  const surfaceClass = isNight
    ? 'bg-slate-900/95 text-slate-100 border-slate-700/80 shadow-xl'
    : 'bg-white/95 text-slate-800 border-slate-200 shadow-lg';

  const mutedTextClass = isNight ? 'text-slate-400' : 'text-slate-500';
  const dividerClass = isNight ? 'border-slate-800' : 'border-slate-200/80';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-sky-200">
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="แผนที่ 3 มิติ โรงเรียนสุพรรณบุรีปัญญานุกูล"
      />

      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/90 p-6 text-white">
          <div className="max-w-md rounded-xl border border-slate-700 bg-slate-800 p-6 text-center">
            <h2 className="font-display text-lg font-semibold">ไม่สามารถแสดงผล 3 มิติได้ชั่วคราว</h2>
            <p className="mt-2 text-sm text-slate-300">
              กรุณารีเฟรชหน้าเว็บเพื่อโหลดมุมมอง WebGL ใหม่อีกครั้ง
            </p>
          </div>
        </div>
      )}

      {/* Projected 3D Floating Thai Building Labels */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {CAMPUS_LANDMARKS.map((lm) => {
          const isSelected = selectedId === lm.id;
          return (
            <button
              key={lm.id}
              type="button"
              ref={(el) => {
                if (el) labelElsRef.current.set(lm.id, el);
                else labelElsRef.current.delete(lm.id);
              }}
              onClick={() => selectAndFly(lm.id)}
              style={{ opacity: 0, left: 0, top: 0 }}
              className={`absolute flex flex-col items-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-amber-500 ${
                isSelected ? 'scale-105' : ''
              }`}
            >
              <span
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium shadow-md transition-colors ${
                  isSelected
                    ? 'border-amber-400 bg-amber-500 text-white'
                    : isNight
                      ? 'border-slate-600 bg-slate-900/92 text-slate-100 hover:border-amber-400 hover:bg-slate-800'
                      : 'border-slate-200 bg-white/95 text-slate-800 hover:border-sky-400 hover:bg-sky-50'
                }`}
              >
                <span
                  className="inline-block h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: isSelected ? '#ffffff' : lm.accentColor }}
                />
                <span className="font-display">{lm.shortName}</span>
              </span>
              <span
                className={`h-2.5 w-0.5 ${
                  isSelected ? 'bg-amber-500' : isNight ? 'bg-slate-400/80' : 'bg-slate-500/70'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Top School Title Bar */}
      <header className="pointer-events-none absolute top-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 px-3">
        <div
          className={`pointer-events-auto flex items-center gap-4 rounded-xl border px-4 py-2.5 transition-colors duration-200 ${surfaceClass}`}
        >
          <div className="min-w-0">
            <h1 className="font-display truncate text-sm font-bold tracking-tight sm:text-base">
              โรงเรียนสุพรรณบุรีปัญญานุกูล จังหวัดสุพรรณบุรี
            </h1>
            <p className={`hidden text-xs sm:block ${mutedTextClass}`}>
              ลากหมุน 360° · เลื่อนเพื่อซูม · คลิกป้ายหรืออาคารเพื่อดูใกล้ชิด
            </p>
          </div>

          <div className={`h-6 w-px ${isNight ? 'bg-slate-700' : 'bg-slate-200'}`} />

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => selectAndFly(null)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                !selectedId
                  ? 'bg-sky-600 text-white'
                  : isNight
                    ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              title="กลับสู่มุมมองภาพรวม"
            >
              <Home className="h-3.5 w-3.5" />
              <span>ภาพรวม</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                isNight
                  ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              title={showLabels ? 'ซ่อนป้ายชื่ออาคาร' : 'แสดงป้ายชื่ออาคาร'}
            >
              {showLabels ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{showLabels ? 'ซ่อนป้าย' : 'แสดงป้าย'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Left Sidebar: Building Directory Menu */}
      <aside className="pointer-events-none absolute top-20 bottom-4 left-4 z-20 flex items-start">
        {leftMenuOpen ? (
          <div
            className={`pointer-events-auto flex max-h-full w-72 flex-col rounded-xl border transition-colors duration-200 ${surfaceClass}`}
          >
            <div className={`flex items-center justify-between border-b px-4 py-3 ${dividerClass}`}>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-sky-600" />
                <h2 className="font-display text-sm font-semibold">สถานที่และอาคาร</h2>
              </div>
              <button
                type="button"
                onClick={() => setLeftMenuOpen(false)}
                aria-label="ย่อเมนูสถานที่"
                className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                  isNight ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                }`}
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>

            {/* Zone Filter Tabs */}
            <div className={`grid grid-cols-3 gap-1 border-b p-2 ${dividerClass}`}>
              {(['all', 'central', 'left', 'right', 'boundary'] as ZoneId[]).map((z) => {
                const active = activeZone === z;
                return (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setActiveZone(z)}
                    className={`truncate rounded-md px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-600 text-white'
                        : isNight
                          ? 'text-slate-300 hover:bg-slate-800'
                          : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {ZONE_META[z].shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Scrollable Buildings List */}
            <div className="campus-scroll flex-1 overflow-y-auto p-2 space-y-1">
              {filteredLandmarks.map((lm) => {
                const isSelected = selectedId === lm.id;
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => selectAndFly(lm.id)}
                    className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? isNight
                          ? 'bg-sky-900/60 text-white'
                          : 'bg-sky-50 text-sky-900'
                        : isNight
                          ? 'hover:bg-slate-800/80 text-slate-200'
                          : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: lm.accentColor }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-display truncate text-xs font-semibold leading-snug">
                        {lm.name}
                      </div>
                      <div className={`mt-0.5 text-[11px] ${mutedTextClass}`}>{lm.zoneLabel}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setLeftMenuOpen(true)}
            className={`pointer-events-auto flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${surfaceClass}`}
          >
            <PanelLeftOpen className="h-4 w-4 text-sky-600" />
            <span className="font-display">เมนูอาคาร ({CAMPUS_LANDMARKS.length})</span>
          </button>
        )}
      </aside>

      {/* Right Panel: Day / Night Time Slider & Compass */}
      <aside className="pointer-events-none absolute top-20 right-4 z-20 flex flex-col items-end gap-3">
        {rightPanelOpen ? (
          <div
            className={`pointer-events-auto w-64 rounded-xl border p-4 transition-colors duration-200 ${surfaceClass}`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {isNight ? (
                  <Moon className="h-4 w-4 text-amber-400" />
                ) : (
                  <Sun className="h-4 w-4 text-amber-500" />
                )}
                <h2 className="font-display text-sm font-semibold">ช่วงเวลา</h2>
              </div>
              <button
                type="button"
                onClick={() => setRightPanelOpen(false)}
                aria-label="ซ่อนแถบปรับเวลา"
                className={`rounded-lg p-1 transition-colors cursor-pointer ${
                  isNight ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex items-baseline justify-between">
              <span className="font-display tabular-nums text-2xl font-bold">{clock}</span>
              <span className={`text-xs ${mutedTextClass}`}>{period}</span>
            </div>

            {/* Day / Night Gradient Slider */}
            <div className="mt-3">
              <input
                type="range"
                min={5.5}
                max={22.5}
                step={0.1}
                value={hour}
                onChange={(e) => handleHourChange(parseFloat(e.target.value))}
                aria-label="ปรับเวลากลางวันและกลางคืน"
                className="time-slider w-full rounded-full"
                style={{
                  background:
                    'linear-gradient(90deg, #1e293b 0%, #fb923c 15%, #38bdf8 40%, #60a5fa 65%, #f97316 80%, #0f172a 100%)',
                }}
              />
              <div className={`mt-1 flex justify-between text-[11px] tabular-nums ${mutedTextClass}`}>
                <span>05:30</span>
                <span>12:00</span>
                <span>18:00</span>
                <span>22:30</span>
              </div>
            </div>

            {/* 4 Quick Time Presets */}
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {TIME_PRESETS.map((preset) => {
                const Icon = preset.icon;
                const active = Math.abs(hour - preset.hour) < 0.8;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleHourChange(preset.hour)}
                    className={`flex flex-col items-center gap-1 rounded-lg py-2 text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-white'
                        : isNight
                          ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Building Lights Night Toggle */}
            <div className={`mt-3 border-t pt-3 ${dividerClass}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display text-xs font-semibold">ไฟตามอาคาร</div>
                  <div className={`text-[11px] ${mutedTextClass}`}>
                    {isNight
                      ? buildingLightsOn
                        ? 'กำลังเปิดไฟอาคาร'
                        : 'ปิดไฟอาคารอยู่'
                      : buildingLightsOn
                        ? 'เปิดอัตโนมัติตอนกลางคืน'
                        : 'ปิดไว้ช่วงกลางคืน'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleToggleBuildingLights}
                  aria-pressed={buildingLightsOn}
                  className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    buildingLightsOn
                      ? 'bg-amber-500 text-white hover:bg-amber-600'
                      : isNight
                        ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {buildingLightsOn ? (
                    <>
                      <Lightbulb className="h-3.5 w-3.5" />
                      <span>เปิด</span>
                    </>
                  ) : (
                    <>
                      <LightbulbOff className="h-3.5 w-3.5" />
                      <span>ปิด</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setRightPanelOpen(true)}
            className={`pointer-events-auto flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${surfaceClass}`}
          >
            {isNight ? (
              <Moon className="h-4 w-4 text-amber-400" />
            ) : (
              <Sun className="h-4 w-4 text-amber-500" />
            )}
            <span className="font-display tabular-nums">{clock}</span>
          </button>
        )}

        {/* Compact Compass Dial */}
        <div
          className={`pointer-events-auto flex h-12 w-12 items-center justify-center rounded-xl border transition-colors duration-200 ${surfaceClass}`}
          title="เข็มทิศ"
        >
          <div className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-300/60">
            <div ref={compassRef} className="flex h-full w-full items-center justify-center">
              <Compass className="h-5 w-5 text-rose-500" />
            </div>
            <span className="absolute -top-1.5 rounded bg-rose-600 px-1 text-[9px] font-bold text-white">
              N
            </span>
          </div>
        </div>
      </aside>

      {/* Bottom-Center Selected Landmark Inspector Card */}
      {selectedLandmark && (
        <div className="pointer-events-none absolute right-4 bottom-4 left-4 z-20 flex justify-center">
          <div
            className={`pointer-events-auto w-full max-w-lg rounded-xl border p-4 transition-colors duration-200 ${surfaceClass}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className={`flex items-center gap-2 text-xs ${mutedTextClass}`}>
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: selectedLandmark.accentColor }}
                  />
                  <span>{selectedLandmark.zoneLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>โรงเรียนสุพรรณบุรีปัญญานุกูล</span>
                </div>
                <h3 className="font-display mt-1 text-base font-bold leading-snug">
                  {selectedLandmark.name}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => selectAndFly(null)}
                aria-label="ปิดรายละเอียดและกลับมุมมองรวม"
                className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                  isNight ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className={`mt-2 text-xs leading-relaxed sm:text-sm ${mutedTextClass}`}>
              {selectedLandmark.description}
            </p>

            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => stepLandmark(-1)}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    isNight ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                  }`}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>ก่อนหน้า</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepLandmark(1)}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    isNight ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                  }`}
                >
                  <span>ถัดไป</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => selectAndFly(null)}
                className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-sky-700 cursor-pointer"
              >
                <Home className="h-3.5 w-3.5" />
                <span>กลับมุมมองรวม</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
