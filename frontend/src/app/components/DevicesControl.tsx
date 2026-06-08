import { useState, useEffect } from 'react';
import { Lightbulb, Fan, DoorOpen, DoorClosed, Clock, AlertTriangle } from 'lucide-react';
import { Switch } from './ui/switch';
import { Slider } from './ui/slider';
import { motion } from 'framer-motion';
import { useLanguage } from '../contexts/LanguageContext';
import { useSmartHome } from '../hooks/useSmartHome';
import { db } from '../../firebase';
import { doc, setDoc, onSnapshot } from "firebase/firestore";

export function DevicesControl() {
  const { t } = useLanguage();
  
  const { 
    lightOn, 
    fanOn, 
    sensorData, 
    doorOpen, 
    doorLogs, 
    todayOpens, 
    lastActivity, 
    handleDeviceControl 
  } = useSmartHome();

  const [lightMode, setLightMode] = useState<'manual' | 'auto'>('manual');
  const [fanMode, setFanMode] = useState<'manual' | 'auto'>('manual');
  const [tempThreshold, setTempThreshold] = useState([30]);
  const [lightSchedule, setLightSchedule] = useState({ on: "18:00", off: "06:00" });

  useEffect(() => {
    const unsub = onSnapshot(doc(db, "settings", "devices"), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (data.lightMode) setLightMode(data.lightMode);
        if (data.fanMode) setFanMode(data.fanMode);
        if (data.tempThreshold !== undefined) setTempThreshold([data.tempThreshold]);
        if (data.lightSchedule) setLightSchedule(data.lightSchedule);
      }
    });
    return () => unsub();
  }, []);

  const updateSettings = async (newData: any) => {
    try {
      await setDoc(doc(db, "settings", "devices"), newData, { merge: true });
    } catch (error) {
      console.error("Lỗi cập nhật settings:", error);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-10">
      <div className="mb-8">
        <h1 className="text-4xl mb-2 font-bold">{t('devices.title')}</h1>
        <p className="text-muted-foreground">{t('devices.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lights Section */}
        <div className="space-y-4">
          <h2 className="text-2xl font-bold">{t('devices.lights')}</h2>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-card p-6 rounded-3xl border border-border shadow-lg space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-xl transition-colors ${lightOn ? 'bg-[#FACC15]/20' : 'bg-muted'}`}>
                  <Lightbulb className={`w-8 h-8 ${lightOn ? 'text-[#FACC15]' : 'text-muted-foreground'}`} />
                </div>
                <div>
                  <div className="text-lg font-bold">{t('devices.livingRoom')}</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <p className="text-sm font-medium text-muted-foreground">{lightOn ? t('home.on') : t('home.off')}</p>
                    <span className="text-xs text-muted-foreground/40">•</span>
                    <p className="text-xs font-semibold text-[#FACC15]/90 flex items-center gap-1 bg-[#FACC15]/10 px-2 py-0.5 rounded-full border border-[#FACC15]/20">
                      💡 {sensorData.light}%
                    </p>
                  </div>
                </div>
              </div>
              <Switch 
                checked={lightOn} 
                onCheckedChange={() => handleDeviceControl('light', lightOn)} 
                disabled={lightMode === 'auto'}
              />
            </div>

            <div className="h-px bg-border" />

            <div className="space-y-4">
              <label className="text-sm text-muted-foreground font-semibold">{t('devices.mode')}</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => updateSettings({ lightMode: 'manual' })}
                  className={`py-2 rounded-xl transition-all font-bold ${lightMode === 'manual' ? 'bg-[#38BDF8] text-white shadow-md shadow-[#38BDF8]/20' : 'bg-accent text-muted-foreground hover:bg-accent/80'}`}
                >
                  {t('devices.manual')}
                </button>
                <button
                  onClick={() => updateSettings({ lightMode: 'auto' })}
                  className={`py-2 rounded-xl transition-all font-bold ${lightMode === 'auto' ? 'bg-[#38BDF8] text-white shadow-md shadow-[#38BDF8]/20' : 'bg-accent text-muted-foreground hover:bg-accent/80'}`}
                >
                  {t('devices.auto')}
                </button>
              </div>
            </div>
            {lightMode === 'auto' && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="space-y-4 pt-4 border-t border-border/50"
              >
                <div className="grid grid-cols-1 gap-4">
                  <div className="relative group bg-accent/30 p-4 rounded-2xl border border-transparent transition-all">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="p-2 bg-[#FACC15]/20 rounded-lg">
                        <span className="text-xs font-bold text-[#FACC15]">{t('devices.onBadge')}</span>
                      </div>
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {t('devices.onTime')}
                      </label>
                    </div>
                    <input 
                      type="time" 
                      value={lightSchedule.on}
                      onChange={(e) => {
                        const newSched = { ...lightSchedule, on: e.target.value };
                        setLightSchedule(newSched);
                        updateSettings({ lightSchedule: newSched });
                      }}
                      className="w-full bg-transparent text-xl font-medium outline-none cursor-pointer [color-scheme:dark]"
                    />
                  </div>

                  <div className="relative group bg-accent/30 p-4 rounded-2xl border border-transparent transition-all">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="p-2 bg-[#38BDF8]/20 rounded-lg">
                        <span className="text-xs font-bold text-[#38BDF8]">{t('devices.offBadge')}</span>
                      </div>
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {t('devices.offTime')}
                      </label>
                    </div>
                    <input 
                      type="time" 
                      value={lightSchedule.off}
                      onChange={(e) => {
                        const newSched = { ...lightSchedule, off: e.target.value };
                        setLightSchedule(newSched);
                        updateSettings({ lightSchedule: newSched });
                      }}
                      className="w-full bg-transparent text-xl font-medium outline-none cursor-pointer [color-scheme:dark]"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </motion.div>
        </div>
        
        {/* Fan Section */}
        <div className="space-y-4">
          <h2 className="text-2xl font-bold">{t('devices.fan')}</h2>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-card p-6 rounded-3xl border border-border shadow-lg space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-xl transition-colors ${fanOn ? 'bg-[#38BDF8]/20' : 'bg-muted'}`}>
                  <Fan className={`w-8 h-8 ${fanOn ? 'text-[#38BDF8] animate-spin' : 'text-muted-foreground'}`} />
                </div>
                <div>
                  <div className="text-lg font-bold">{t('devices.ceilingFan')}</div>
                  <p className="text-sm text-muted-foreground">{fanOn ? t('home.on') : t('home.off')}</p>
                </div>
              </div>
              <Switch 
                checked={fanOn} 
                onCheckedChange={() => handleDeviceControl('fan', fanOn)} 
                disabled={fanMode === 'auto'}
              />
            </div>

            <div className="h-px bg-border" />

            <div className="space-y-4">
              <label className="text-sm text-muted-foreground font-semibold">{t('devices.mode')}</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => updateSettings({ fanMode: 'manual' })}
                  className={`py-2 rounded-xl transition-all font-bold ${fanMode === 'manual' ? 'bg-[#38BDF8] text-white shadow-md shadow-[#38BDF8]/20' : 'bg-accent text-muted-foreground hover:bg-accent/80'}`}
                >
                  {t('devices.manual')}
                </button>
                <button
                  onClick={() => updateSettings({ fanMode: 'auto' })}
                  className={`py-2 rounded-xl transition-all font-bold ${fanMode === 'auto' ? 'bg-[#38BDF8] text-white shadow-md shadow-[#38BDF8]/20' : 'bg-accent text-muted-foreground hover:bg-accent/80'}`}
                >
                  {t('devices.auto')}
                </button>
              </div>
            </div>

            {fanMode === 'auto' && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-4 pt-4 border-t border-border/50">
                <div className="flex items-center justify-between">
                  <label className="text-sm text-muted-foreground font-semibold">{t('devices.tempThreshold')}</label>
                  <span className="text-lg text-[#38BDF8] font-bold">{tempThreshold[0]}°C</span>
                </div>
                <Slider
                  value={tempThreshold}
                  onValueChange={setTempThreshold}
                  onValueCommit={(val) => updateSettings({ tempThreshold: val[0] })}
                  min={25} max={35} step={1}
                />
                <p className="text-sm text-muted-foreground bg-accent/50 p-4 rounded-xl italic font-medium">
                  🌡️ {t('devices.fanAutoDesc')} {tempThreshold[0]}°C
                </p>
              </motion.div>
            )}
          </motion.div>
        </div>

        {/* Door Status Section */}
        <div className="space-y-4">
          <h2 className="text-2xl font-bold">{t('security.doorStatus')}</h2>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-6 rounded-3xl border transition-all duration-500 shadow-lg relative overflow-hidden h-full flex flex-col justify-between ${
              doorOpen 
              ? 'bg-red-500/5 border-red-500 shadow-red-500/10' 
              : 'bg-card border-border'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className={`p-4 rounded-2xl transition-all duration-500 ${
                  doorOpen ? 'bg-red-500 text-white shadow-lg shadow-red-500/30' : 'bg-green-500/20 text-green-500'
                }`}>
                  {doorOpen ? <DoorOpen size={32} /> : <DoorClosed size={32} />}
                </div>
                <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                  doorOpen ? 'bg-red-500 text-white animate-pulse' : 'bg-green-500/20 text-green-500'
                }`}>
                  {doorOpen ? t('security.breach') : t('security.secured')}
                </div>
              </div>

              <div className="mb-6">
                <div className="text-3xl font-black tracking-tight mb-1">
                  {doorOpen ? t('home.open') : t('home.closed')}
                </div>
                <p className={`text-sm font-semibold ${doorOpen ? 'text-red-500' : 'text-green-500'}`}>
                  {doorOpen ? t('security.doorOpen') : t('security.doorClosed')}
                </p>
              </div>

              {doorOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex items-center gap-3 bg-red-500 text-white p-4 rounded-xl shadow-lg shadow-red-500/20"
                >
                  <AlertTriangle className="w-6 h-6 animate-bounce" />
                  <div>
                    <p className="font-bold text-sm">{t('security.alert')}</p>
                  </div>
                </motion.div>
              )}
            </div>
            
            <div className="absolute -right-6 -bottom-6 opacity-[0.03] pointer-events-none">
              {doorOpen ? <DoorOpen size={150}/> : <DoorClosed size={150}/>}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Activity Log */}
      <div className="space-y-6 pt-6">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          {t('security.activityLog')} 
        </h2>

        <div className="bg-card p-4 rounded-3xl border border-border shadow-md">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {doorLogs.length > 0 ? doorLogs.map((log, index) => (
              <motion.div
                key={log.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="flex items-center gap-4 p-4 bg-accent/30 rounded-2xl hover:bg-accent/50 transition-all border border-transparent hover:border-border"
              >
                <div className={`p-3 rounded-xl ${log.status === 'open' ? 'bg-red-500/20 text-red-500' : 'bg-green-500/20 text-green-500'}`}>
                  {log.status === 'open' ? <DoorOpen size={20} /> : <DoorClosed size={20} />}
                </div>
                <div className="flex-1">
                  <div className="text-sm font-bold">{t(`security.${log.action === 'closed' ? 'doorClosedEvent' : 'doorOpened'}`)}</div>
                  <div className="flex items-center gap-2 opacity-60">
                    <Clock size={12} />
                    <p className="text-xs font-medium">{log.time}</p>
                  </div>
                </div>
              </motion.div>
            )) : (
                <div className="col-span-full p-12 text-center text-muted-foreground italic">{t('security.noActivity')}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}