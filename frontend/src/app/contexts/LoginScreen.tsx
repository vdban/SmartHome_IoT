import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from './LanguageContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Chrome, Github, Cpu, Mail, Lock, Languages, Eye, EyeOff, CheckCircle2 } from 'lucide-react';

export const LoginScreen = () => {
  const { loginWithGoogle, loginWithGithub, loginWithEmail, registerWithEmail } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      if (isRegistering) {
        if (password !== confirmPassword) {
          setError(t('login.passwordMismatch'));
          return;
        }
        await registerWithEmail(email, password);
        // Chuyển về màn hình đăng nhập
        setIsRegistering(false);
        setPassword('');
        setConfirmPassword('');
        setSuccess(t('login.registerSuccess'));
        
        // Ẩn thông báo sau 5 giây
        setTimeout(() => {
          setSuccess('');
        }, 5000);
      } else {
        await loginWithEmail(email, password);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-white flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Vùng màu nền khuếch tán sang trọng */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-[#38BDF8]/10 blur-[120px]" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full bg-indigo-500/10 blur-[120px]" />

      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md bg-card/40 backdrop-blur-xl border border-white/10 p-8 rounded-[32px] shadow-2xl text-center space-y-6 z-10"
      >
        <div className="flex flex-col items-center space-y-3">
          <div className="p-4 bg-gradient-to-tr from-[#38BDF8] to-indigo-500 rounded-2xl text-white shadow-lg shadow-[#38BDF8]/20">
            <Cpu className="w-8 h-8 animate-pulse" />
          </div>
          <h2 className="text-3xl font-black tracking-tight mt-2 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
            Smart Home IoT
          </h2>
          <p className="text-sm text-muted-foreground max-w-[280px]">
            {isRegistering ? t('login.createAccount') : t('login.subtitle')}
          </p>
        </div>

        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }} 
              animate={{ opacity: 1, height: 'auto' }} 
              exit={{ opacity: 0, height: 0 }}
              className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-xl"
            >
              {error}
            </motion.div>
          )}
          {success && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }} 
              animate={{ opacity: 1, height: 'auto' }} 
              exit={{ opacity: 0, height: 0 }}
              className="p-3 bg-green-500/10 border border-green-500/20 text-green-400 text-sm rounded-xl flex items-center justify-center gap-2"
            >
              <CheckCircle2 size={16} />
              {success}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <input 
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('login.emailPlaceholder')}
              className="w-full bg-[#1F2937]/40 border border-gray-800 focus:border-[#38BDF8] rounded-2xl py-3 pl-12 pr-4 outline-none transition-colors"
              required
            />
          </div>
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <input 
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('login.passwordPlaceholder')}
              className="w-full bg-[#1F2937]/40 border border-gray-800 focus:border-[#38BDF8] rounded-2xl py-3 pl-12 pr-12 outline-none transition-colors"
              required
            />
            <button 
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          
          {isRegistering && (
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input 
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t('login.confirmPasswordPlaceholder')}
                className="w-full bg-[#1F2937]/40 border border-gray-800 focus:border-[#38BDF8] rounded-2xl py-3 pl-12 pr-12 outline-none transition-colors"
                required
              />
              <button 
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          )}
          
          <button 
            type="submit"
            className="w-full py-4 bg-gradient-to-r from-[#38BDF8] to-indigo-500 text-white rounded-2xl font-bold transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-indigo-500/25 cursor-pointer"
          >
            {isRegistering ? t('login.registerBtn') : t('login.loginBtn')}
          </button>
        </form>

        <div className="text-sm text-muted-foreground">
          {isRegistering ? t('login.alreadyHaveAccount') : t('login.dontHaveAccount')}
          <button onClick={() => {
            setIsRegistering(!isRegistering);
            setError('');
            setSuccess('');
          }} className="text-[#38BDF8] hover:underline font-semibold cursor-pointer">
            {isRegistering ? t('login.loginHere') : t('login.registerNow')}
          </button>
        </div>

        <div className="flex items-center gap-4 before:h-px before:flex-1 before:bg-white/10 after:h-px after:flex-1 after:bg-white/10 text-xs text-muted-foreground">
          {t('login.orLoginWith')}
        </div>

        <div className="space-y-3">
          <button 
            onClick={loginWithGoogle}
            className="w-full py-3 bg-white hover:bg-gray-100 text-slate-900 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-white/5 cursor-pointer"
          >
            <Chrome className="w-5 h-5 text-red-500" />
            {t('login.google')}
          </button>

          <button 
            onClick={loginWithGithub}
            className="w-full py-3 bg-[#1F2937]/40 hover:bg-[#1F2937]/80 border border-gray-800 text-white rounded-2xl font-bold flex items-center justify-center gap-3 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          >
            <Github className="w-5 h-5" />
            {t('login.github')}
          </button>
        </div>
      </motion.div>

      {/* Language Toggle */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
        className="absolute bottom-8 right-8 z-10"
      >
        <button 
          onClick={() => setLanguage(language === 'vi' ? 'en' : 'vi')}
          className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full text-sm text-muted-foreground hover:text-white transition-colors cursor-pointer"
        >
          <Languages size={16} />
          {language === 'vi' ? 'Tiếng Việt' : 'English'}
        </button>
      </motion.div>
    </div>
  );
};

