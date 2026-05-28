import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from './LanguageContext';
import { motion } from 'framer-motion';
import { Chrome, Github, Cpu } from 'lucide-react';

export const LoginScreen = () => {
  const { loginWithGoogle } = useAuth();
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-[#0B0F19] text-white flex items-center justify-center p-6 relative overflow-hidden">
      {/* Vùng màu nền khuếch tán sang trọng */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-[#38BDF8]/10 blur-[120px]" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full bg-indigo-500/10 blur-[120px]" />

      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md bg-card/40 backdrop-blur-xl border border-white/10 p-8 rounded-[32px] shadow-2xl text-center space-y-8"
      >
        <div className="flex flex-col items-center space-y-3">
          <div className="p-4 bg-gradient-to-tr from-[#38BDF8] to-indigo-500 rounded-2xl text-white shadow-lg shadow-[#38BDF8]/20">
            <Cpu className="w-8 h-8 animate-pulse" />
          </div>
          <h2 className="text-3xl font-black tracking-tight mt-2 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
            Smart Home IoT
          </h2>
          <p className="text-sm text-muted-foreground max-w-[280px]">
            {t('login.subtitle')}
          </p>
        </div>

        <div className="space-y-4">
          <button 
            onClick={loginWithGoogle}
            className="w-full py-4 bg-white hover:bg-gray-100 text-slate-900 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-white/5 cursor-pointer"
          >
            <Chrome className="w-5 h-5 text-red-500" />
            {t('login.google')}
          </button>

          <button 
            disabled
            className="w-full py-4 bg-[#1F2937]/40 border border-gray-800 text-white/40 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all cursor-not-allowed"
          >
            <Github className="w-5 h-5 opacity-40" />
            {t('login.github')}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
