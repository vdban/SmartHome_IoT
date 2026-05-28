import { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, Award, Settings2, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLanguage } from '../contexts/LanguageContext';
import { useSmartHome } from '../hooks/useSmartHome';
import { db } from '../../firebase';
import { doc, updateDoc, onSnapshot, setDoc, addDoc, collection, serverTimestamp, query, where } from "firebase/firestore";

export function PomodoroTimer() {
  const { t, language } = useLanguage();
  const { handleDeviceControl } = useSmartHome();

  // --- PRESETS DATA ---
  const presets = [
    {
      id: 'classic',
      name: {
        en: '1. The Classic Split (25m / 5m)',
        vi: '1. Làm việc truyền thống (25p làm / 5p nghỉ)'
      },
      work: 25,
      break: 5,
      desc: {
        en: 'Best for: Everyday tasks, heavy procrastination, studying, or clearing emails.',
        vi: 'Phù hợp nhất: Công việc hàng ngày, trì hoãn nhiều, học tập hoặc dọn dẹp email.'
      },
      why: {
        en: 'Why it works: Keeps mental resistance low and helps you build quick bursts of momentum. After 4 cycles, take a longer 15 to 30-minute break.',
        vi: 'Tại sao hiệu quả: Giảm thiểu lực cản tinh thần và giúp bạn nhanh chóng tập trung. Sau 4 chu kỳ, hãy nghỉ dài từ 15 đến 30 phút.'
      }
    },
    {
      id: 'deep',
      name: {
        en: '2. The Deep Work Flow (52m / 17m)',
        vi: '2. Làm việc sâu (52p làm / 17p nghỉ)'
      },
      work: 52,
      break: 17,
      desc: {
        en: 'Best for: Complex, creative tasks like writing, coding, or designing.',
        vi: 'Phù hợp nhất: Các công việc phức tạp, sáng tạo như viết lách, lập trình, hoặc thiết kế.'
      },
      why: {
        en: "Why it works: Productivity research highlights this interval as the sweet spot for maximizing the brain's natural ability to hold intense concentration followed by a substantial recharge.",
        vi: 'Tại sao hiệu quả: Nghiên cứu hiệu suất chỉ ra khoảng thời gian này là điểm tối ưu để tối đa hóa khả năng tập trung cao độ của não bộ trước khi nạp lại năng lượng.'
      }
    },
    {
      id: 'heavy',
      name: {
        en: '3. The Heavy Sprints (45m / 15m)',
        vi: '3. Chạy Nước rút Nặng (45p làm / 15p nghỉ)'
      },
      work: 45,
      break: 15,
      desc: {
        en: 'Best for: Balancing task completion and avoiding burnout.',
        vi: 'Phù hợp nhất: Cân bằng giữa hoàn thành công việc và phòng tránh kiệt sức.'
      },
      why: {
        en: 'Why it works: Gives you a solid block of time to dive deep into material without feeling artificially interrupted, paired with a restorative break.',
        vi: 'Tại sao hiệu quả: Mang lại một khối thời gian đủ dài để đi sâu vào nội dung mà không có cảm giác bị ngắt quãng đột ngột, kết hợp với một khoảng nghỉ hồi phục lý tưởng.'
      }
    },
    {
      id: 'micro',
      name: {
        en: '4. The 10/2 Micro-Sprint (10m / 2m)',
        vi: '4. Chạy Nước rút Siêu nhỏ 10/2 (10p làm / 2p nghỉ)'
      },
      work: 10,
      break: 2,
      desc: {
        en: 'Best for: Low-motivation days or starting a difficult project.',
        vi: 'Phù hợp nhất: Những ngày thiếu động lực hoặc khi bắt đầu một dự án khó khăn.'
      },
      why: {
        en: 'Why it works: Removes the mental barrier to entry. Working for just 10 minutes makes starting feel easy, and you can always extend it later.',
        vi: 'Tại sao hiệu quả: Loại bỏ rào cản tinh thần khi bắt đầu. Chỉ cần làm việc trong 10 phút giúp việc khởi động trở nên dễ dàng, và bạn luôn có thể gia hạn sau đó.'
      }
    },
    {
      id: 'custom',
      name: {
        en: '5. Custom (Manual adjustment)',
        vi: '5. Tùy chỉnh (Tự cài đặt thời gian)'
      },
      work: 0,
      break: 0,
      desc: {
        en: 'Customize your work and break times to fit your specific needs.',
        vi: 'Tùy chỉnh thời gian làm việc và nghỉ ngơi phù hợp với nhu cầu riêng của bạn.'
      },
      why: {
        en: 'Maximum flexibility tailored entirely to your preference.',
        vi: 'Linh hoạt tối đa theo ý muốn của bạn.'
      }
    }
  ];

  // --- STATE ---
  const [activePreset, setActivePreset] = useState(() => localStorage.getItem('pomo_preset') || 'classic');
  const [workDuration, setWorkDuration] = useState(() => Number(localStorage.getItem('pomo_work_dur')) || 25);
  const [breakDuration, setBreakDuration] = useState(() => Number(localStorage.getItem('pomo_break_dur')) || 5);
  const [minutes, setMinutes] = useState(workDuration);
  const [seconds, setSeconds] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [totalMinutes, setTotalMinutes] = useState(0);

  // --- HANDLERS ---
  const handlePresetChange = (presetId: string) => {
    setActivePreset(presetId);
    localStorage.setItem('pomo_preset', presetId);

    if (presetId !== 'custom') {
      const selected = presets.find(p => p.id === presetId);
      if (selected) {
        setWorkDuration(selected.work);
        setBreakDuration(selected.break);
        localStorage.setItem('pomo_work_dur', selected.work.toString());
        localStorage.setItem('pomo_break_dur', selected.break.toString());

        if (!isActive) {
          setMinutes(isBreak ? selected.break : selected.work);
          setSeconds(0);
        }
      }
    }
  };

  // --- FIREBASE SYNC (Realtime Timer) ---
  useEffect(() => {
    const pomoRef = doc(db, "settings", "pomodoro");
    const unsubscribe = onSnapshot(pomoRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (data.isRunning && data.endTime) {
          const now = Date.now();
          const remainingTotal = Math.floor((data.endTime - now) / 1000);
          if (remainingTotal > 0) {
            setIsActive(true);
            setIsBreak(data.type === 'break');
            setMinutes(Math.floor(remainingTotal / 60));
            setSeconds(remainingTotal % 60);
          } else {
            setIsActive(false);
          }
        } else {
          setIsActive(false);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // --- FIREBASE HISTORY (Sessions & Minutes) ---
  useEffect(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const q = query(
      collection(db, "pomodoro_history"),
      where("type", "==", "focus"),
      where("timestamp", ">=", today)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      let totalMins = 0;
      snapshot.docs.forEach(doc => {
        totalMins += doc.data().duration || 0;
      });
      setCompletedSessions(snapshot.size);
      setTotalMinutes(totalMins);
    });
    return () => unsubscribe();
  }, []);

  // --- LOGIC COUNTDOWN ---
  useEffect(() => {
    let interval: number | undefined;
    if (isActive) {
      interval = window.setInterval(() => {
        if (seconds === 0) {
          if (minutes === 0) {
            handleSessionComplete();
          } else {
            setMinutes(m => m - 1);
            setSeconds(59);
          }
        } else {
          setSeconds(s => s - 1);
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isActive, minutes, seconds]);

  const handleSessionComplete = async () => {
    setIsActive(false);
    const nextType = isBreak ? 'focus' : 'break';
    const nextDur = nextType === 'focus' ? workDuration : breakDuration;

    // CHỖ NÀY: Phải đảm bảo logic ghi vào Firebase không bị xóa mất
    if (!isBreak) { // Chỉ lưu khi vừa kết thúc phiên 'focus'
      try {
        await addDoc(collection(db, "pomodoro_history"), {
          type: 'focus',
          duration: workDuration,
          timestamp: serverTimestamp() // Sử dụng serverTimestamp để Firebase tự tạo giờ
        });
        console.log("✅ Đã lưu lịch sử phiên học thành công!");
      } catch (error) {
        console.error("❌ Lỗi khi ghi vào pomodoro_history:", error);
      }
    }

    // Cập nhật trạng thái timer trên Firebase để đồng bộ các thiết bị
    await updateDoc(doc(db, "settings", "pomodoro"), {
      isRunning: false,
      type: nextType,
      endTime: null
    });

    setIsBreak(!isBreak);
    setMinutes(nextDur);
    setSeconds(0);
  };

  const handleStart = async () => {
    const pomoRef = doc(db, "settings", "pomodoro");
    const currentDur = minutes + (seconds / 60);
    const endTime = Date.now() + (currentDur * 60 * 1000);

    await setDoc(pomoRef, {
      isRunning: true,
      endTime: endTime,
      type: isBreak ? 'break' : 'focus',
      duration: isBreak ? breakDuration : workDuration
    }, { merge: true });

    handleDeviceControl('pomodoro_status', !isBreak);
  };

  const handlePause = async () => {
    await updateDoc(doc(db, "settings", "pomodoro"), { isRunning: false });
    setIsActive(false);
  };

  const handleReset = async () => {
    const pomoRef = doc(db, "settings", "pomodoro");
    await updateDoc(pomoRef, { isRunning: false, endTime: null });
    setIsActive(false);
    setIsBreak(false);
    setMinutes(workDuration);
    setSeconds(0);
    handleDeviceControl('pomodoro_status', false);
  };

  // --- UI CALCULATIONS ---
  const currentTotalSeconds = (isBreak ? breakDuration : workDuration) * 60;
  const remainingSeconds = minutes * 60 + seconds;
  const progress = currentTotalSeconds > 0 ? ((currentTotalSeconds - remainingSeconds) / currentTotalSeconds) * 100 : 0;

  const dailyGoal = 8;
  const goalPercentage = Math.round((completedSessions / dailyGoal) * 100);
  const barWidth = Math.min(goalPercentage, 100);
  const isGoalReached = completedSessions >= dailyGoal;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-12">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-bold mb-2">{t('pomodoro.title')}</h1>
        <p className="text-muted-foreground">{t('pomodoro.subtitle')}</p>
      </div>

      <div className="flex flex-col lg:flex-row items-center justify-center gap-16">
        {/* Circle Timer */}
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="relative">
          <svg className="w-80 h-80 md:w-96 md:h-96 -rotate-90">
            <circle cx="50%" cy="50%" r="42%" stroke="currentColor" className="text-border" strokeWidth="12" fill="none" />
            <motion.circle
              cx="50%" cy="50%" r="42%"
              stroke={isBreak ? '#FACC15' : '#38BDF8'}
              strokeWidth="12" fill="none" strokeLinecap="round"
              strokeDasharray="100 100"
              animate={{ strokeDashoffset: 100 - progress }}
              className="transition-all duration-1000"
              pathLength="100"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="text-7xl md:text-8xl font-bold tabular-nums mb-2">
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
              </div>
              <p className="text-lg font-medium text-muted-foreground uppercase tracking-widest">
                {isBreak ? `☕ Break` : `🎯 Focus`}
              </p>
            </div>
          </div>
        </motion.div>

        {/* Controls & Settings */}
        <div className="w-full max-w-md space-y-6">
          <div className="bg-card p-6 rounded-3xl border border-border shadow-sm space-y-6">
            <div className="flex items-center gap-2 text-sm font-bold text-muted-foreground uppercase">
              <Settings2 className="w-4 h-4" /> {t('pomodoro.settings')}
            </div>

            {/* Presets Select Dropdown */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('pomodoro.presets')}</label>
              <select
                value={activePreset}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="w-full bg-accent/50 p-3 rounded-2xl outline-none border border-border/50 focus:ring-2 focus:ring-[#38BDF8] text-sm font-medium text-foreground cursor-pointer"
                style={{
                  backgroundImage: `url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3E%3Cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3E%3C/svg%3E")`,
                  backgroundPosition: 'right 0.75rem center',
                  backgroundSize: '1.25rem',
                  backgroundRepeat: 'no-repeat',
                  paddingRight: '2.5rem'
                }}
              >
                {presets.map((preset) => (
                  <option key={preset.id} value={preset.id} className="bg-card text-foreground">
                    {preset.name[language as 'en' | 'vi']}
                  </option>
                ))}
              </select>
            </div>

            {/* Presets Description Card */}
            {(() => {
              const current = presets.find(p => p.id === activePreset);
              if (!current) return null;
              return (
                <motion.div
                  key={activePreset}
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-[#38BDF8]/5 border border-[#38BDF8]/20 p-4 rounded-2xl space-y-1 text-xs"
                >
                  <p className="font-bold text-[#38BDF8]">{current.desc[language as 'en' | 'vi']}</p>
                  <p className="text-muted-foreground leading-relaxed">{current.why[language as 'en' | 'vi']}</p>
                </motion.div>
              );
            })()}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground">Focus</label>
                <input
                  type="number"
                  value={workDuration === 0 ? '' : workDuration}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "") { setWorkDuration(0); return; }
                    const num = parseInt(val);
                    if (!isNaN(num)) {
                      setWorkDuration(num);
                      setActivePreset('custom');
                      localStorage.setItem('pomo_preset', 'custom');
                      if (num > 0) {
                        localStorage.setItem('pomo_work_dur', num.toString());
                        if (!isActive && !isBreak) setMinutes(num);

                        // Tự động tính toán số phút nghỉ (tỷ lệ 1/5)
                        const calculatedBreak = Math.max(1, Math.round(num / 5));
                        setBreakDuration(calculatedBreak);
                        localStorage.setItem('pomo_break_dur', calculatedBreak.toString());
                        if (!isActive && isBreak) setMinutes(calculatedBreak);
                      }
                    }
                  }}
                  onFocus={(e) => e.target.select()}
                  className="w-full bg-accent/50 p-3 rounded-2xl outline-none focus:ring-2 focus:ring-[#38BDF8]"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground">Break</label>
                <input
                  type="number"
                  value={breakDuration === 0 ? '' : breakDuration}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "") { setBreakDuration(0); return; }
                    const num = parseInt(val);
                    if (!isNaN(num)) {
                      setBreakDuration(num);
                      setActivePreset('custom');
                      localStorage.setItem('pomo_preset', 'custom');
                      if (num > 0) {
                        localStorage.setItem('pomo_break_dur', num.toString());
                        if (!isActive && isBreak) setMinutes(num);
                      }
                    }
                  }}
                  onFocus={(e) => e.target.select()}
                  className="w-full bg-accent/50 p-3 rounded-2xl outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {!isActive ? (
                <button key="start-btn" onClick={handleStart} className="w-full py-4 bg-[#38BDF8] hover:bg-[#38BDF8]/90 text-white rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-[#38BDF8]/20 transition-all">
                  <Play size={20} fill="currentColor" /> {t('pomodoro.start')}
                </button>
              ) : (
                <button key="pause-btn" onClick={handlePause} className="w-full py-4 bg-[#FACC15] hover:bg-[#FACC15]/90 text-[#0F172A] rounded-2xl font-bold flex items-center justify-center gap-2 transition-all">
                  <Pause size={20} fill="currentColor" /> {t('pomodoro.pause')}
                </button>
              )}
              <button key="reset-btn" onClick={handleReset} className="w-full py-4 bg-accent hover:bg-accent/80 rounded-2xl font-medium flex items-center justify-center gap-2 transition-colors">
                <RotateCcw size={18} /> {t('pomodoro.reset')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* --- STATS SECTION --- */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-12 border-t border-border/50">

        {/* Cột 1: Thành tích tổng quát */}
        <div className="bg-card/50 p-6 rounded-3xl border border-border flex items-center gap-4">
          <div className="p-3 bg-[#38BDF8]/10 rounded-2xl text-[#38BDF8]"><Award className="w-6 h-6" /></div>
          <div>
            <p className="text-xs font-bold text-muted-foreground uppercase">{t('pomodoro.todayAchievements')}</p>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-bold">{completedSessions} {t('pomodoro.sessions')}</p>
              <p className="text-sm text-muted-foreground font-medium">({totalMinutes} {t('pomodoro.minutes')})</p>
            </div>
          </div>
        </div>

        {/* Cột 2: Trạng thái IoT */}
        <div className="bg-card/50 p-6 rounded-3xl border border-border flex items-center gap-4">
          <div className={`p-3 rounded-2xl ${isActive ? 'bg-green-500/10 text-green-500' : 'bg-muted text-muted-foreground'}`}>
            <Zap className={`w-6 h-6 ${isActive ? 'animate-pulse' : ''}`} />
          </div>
          <div>
            <p className="text-xs font-bold text-muted-foreground uppercase">{t('pomodoro.deviceStatus')}</p>
            <p className="text-sm font-semibold uppercase">
              {isActive ? (isBreak ? t('pomodoro.ledGreen') : t('pomodoro.ledRed')) : t('pomodoro.awaitingCommand')}
            </p>
          </div>
        </div>

        {/* Cột 3: Mục tiêu ngày */}
        <div className="bg-card/50 p-6 rounded-3xl border border-border flex flex-col justify-center space-y-3">
          <div className="flex justify-between items-end">
            <div>
              <p className="text-xs font-bold text-muted-foreground uppercase mb-1">{t('pomodoro.progressGoal')}</p>
              <p className="text-sm font-semibold">
                {completedSessions}/{dailyGoal} <span className="text-[10px] text-muted-foreground">{t('pomodoro.goalSessions')}</span>
              </p>
            </div>
            <span className={`text-xl font-black ${isGoalReached ? 'text-green-500' : 'text-[#38BDF8]'}`}>
              {goalPercentage}%
            </span>
          </div>

          <div className="h-2.5 bg-accent rounded-full overflow-hidden shadow-inner">
            <motion.div
              initial={{ width: 0 }}
              animate={{
                width: `${barWidth}%`,
                backgroundColor: isGoalReached ? '#22C55E' : '#38BDF8'
              }}
              className="h-full transition-all duration-1000 ease-out"
            />
          </div>

          {isGoalReached && (
            <p className="text-[10px] text-green-500 font-black text-right animate-bounce">
              {t('pomodoro.goalReached')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}