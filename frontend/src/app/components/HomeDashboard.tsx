import { motion } from 'framer-motion';
import { Thermometer, Droplets, Lightbulb, Fan } from 'lucide-react';
import { Switch } from './ui/switch';
import { useLanguage } from '../contexts/LanguageContext';
import { useSmartHome } from '../hooks/useSmartHome'; 

export function HomeDashboard() {
  const { t } = useLanguage();

  const { sensorData, lightOn, fanOn, handleDeviceControl } = useSmartHome();

  return (
    <div className="p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-8 text-center md:text-left">
        <h1 className="text-4xl mb-2 font-bold">{t('home.title')}</h1>
        <p className="text-muted-foreground">{t('home.subtitle')}</p>
      </div>

      {/* Temperature & Humidity Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
        {/* Card Nhiệt độ */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card p-8 rounded-[2rem] border border-border shadow-lg flex flex-col justify-between"
        >
          <div className="flex items-center gap-4 mb-6">
            <div className="p-4 bg-[#38BDF8]/20 rounded-2xl">
              <Thermometer className="w-8 h-8 text-[#38BDF8]" />
            </div>
            <span className="text-lg font-bold text-muted-foreground uppercase tracking-widest">{t('home.temperature')}</span>
          </div>
          <div className="space-y-2">
            <div className="text-7xl font-black bg-gradient-to-br from-white to-gray-400 bg-clip-text text-transparent">
              {sensorData.temperature}°C
            </div>
            <p className="text-sm text-[#38BDF8] font-semibold">{t('home.updatedNow')}</p>
          </div>
        </motion.div>

        {/* Card Độ ẩm */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-card p-8 rounded-[2rem] border border-border shadow-lg flex flex-col justify-between"
        >
          <div className="flex items-center gap-4 mb-6">
            <div className="p-4 bg-[#10B981]/20 rounded-2xl">
              <Droplets className="w-8 h-8 text-[#10B981]" />
            </div>
            <span className="text-lg font-bold text-muted-foreground uppercase tracking-widest">{t('home.humidity')}</span>
          </div>
          <div className="space-y-2">
            <div className="text-7xl font-black bg-gradient-to-br from-white to-gray-400 bg-clip-text text-transparent">
              {sensorData.humidity}%
            </div>
            <p className="text-sm text-[#10B981] font-semibold">{t('home.updatedNow')}</p>
          </div>
        </motion.div>
      </div>

      {/* Quick Controls Section */}
      <div>
        <h2 className="text-2xl font-bold mb-6">{t('home.quickControls')}</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Điều khiển Đèn */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-card p-6 rounded-3xl border border-border shadow-md"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-5">
                <div className={`p-4 rounded-2xl transition-all duration-500 ${lightOn ? 'bg-[#FACC15]/20 shadow-[0_0_20px_rgba(250,204,21,0.3)]' : 'bg-muted'}`}>
                  <Lightbulb className={`w-8 h-8 transition-colors ${lightOn ? 'text-[#FACC15]' : 'text-muted-foreground'}`} />
                </div>
                <div>
                  <div className="text-xl font-bold">{t('home.livingRoomLight')}</div>
                  <p className="text-sm font-semibold mt-1 text-muted-foreground">
                    {lightOn ? <span className="text-[#FACC15]">{t('home.on')}</span> : t('home.off')}
                  </p>
                </div>
              </div>
              <Switch checked={lightOn} onCheckedChange={() => handleDeviceControl('light', lightOn)} />
            </div>
          </motion.div>

          {/* Điều khiển Quạt */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-card p-6 rounded-3xl border border-border shadow-md"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-5">
                <div className={`p-4 rounded-2xl transition-all duration-500 ${fanOn ? 'bg-[#38BDF8]/20 shadow-[0_0_20px_rgba(56,189,248,0.3)]' : 'bg-muted'}`}>
                  <Fan className={`w-8 h-8 transition-all ${fanOn ? 'text-[#38BDF8] animate-spin' : 'text-muted-foreground'}`} style={{ animationDuration: '1.5s' }} />
                </div>
                <div>
                  <div className="text-xl font-bold">{t('home.ceilingFan')}</div>
                  <p className="text-sm font-semibold mt-1 text-muted-foreground">
                    {fanOn ? <span className="text-[#38BDF8]">{t('home.on')}</span> : t('home.off')}
                  </p>
                </div>
              </div>
              <Switch checked={fanOn} onCheckedChange={() => handleDeviceControl('fan', fanOn)} />
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}