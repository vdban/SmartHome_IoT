import React, { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { motion } from 'framer-motion';
import { Sun, Moon, Languages, User, Lock, Trash2, Save, AlertTriangle } from 'lucide-react';
import { Switch } from './ui/switch';

export function Settings() {
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { user, updatePassword, deleteAccount } = useAuth();
  
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState({ text: '', type: '' });
  const [isDeleting, setIsDeleting] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordMessage({ text: 'Passwords do not match', type: 'error' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMessage({ text: 'Password must be at least 6 characters', type: 'error' });
      return;
    }
    
    try {
      await updatePassword(newPassword);
      setPasswordMessage({ text: 'Password updated successfully!', type: 'success' });
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPasswordMessage({ text: err.message || 'Failed to update password', type: 'error' });
    }
  };

  const handleDeleteAccount = async () => {
    if (window.confirm('Are you absolutely sure you want to delete your account? This action cannot be undone.')) {
      try {
        await deleteAccount();
      } catch (err: any) {
        alert(err.message || 'Failed to delete account. You may need to re-authenticate.');
      }
    }
    setIsDeleting(false);
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-10">
      <div className="mb-8">
        <h1 className="text-4xl mb-2 font-bold">{language === 'vi' ? 'Cài đặt' : 'Settings'}</h1>
        <p className="text-muted-foreground">
          {language === 'vi' ? 'Quản lý giao diện, ngôn ngữ và tài khoản của bạn' : 'Manage your preferences and account'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Preferences Section */}
        <div className="space-y-6">
          <h2 className="text-2xl font-bold">{language === 'vi' ? 'Tùy chỉnh chung' : 'Preferences'}</h2>
          
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-card p-6 rounded-3xl border border-border shadow-lg space-y-6">
            
            {/* Theme Toggle */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-accent rounded-xl text-foreground">
                  {theme === 'dark' ? <Moon size={24} /> : <Sun size={24} />}
                </div>
                <div>
                  <div className="text-lg font-bold">{language === 'vi' ? 'Chế độ Dark/Light' : 'Dark/Light Mode'}</div>
                  <p className="text-sm text-muted-foreground">{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</p>
                </div>
              </div>
              <Switch checked={theme === 'dark'} onCheckedChange={toggleTheme} />
            </div>

            <div className="h-px bg-border" />

            {/* Language Toggle */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-accent rounded-xl text-foreground">
                  <Languages size={24} />
                </div>
                <div>
                  <div className="text-lg font-bold">{language === 'vi' ? 'Ngôn ngữ' : 'Language'}</div>
                  <p className="text-sm text-muted-foreground">{language === 'vi' ? 'Tiếng Việt' : 'English'}</p>
                </div>
              </div>
              <button 
                onClick={() => setLanguage(language === 'vi' ? 'en' : 'vi')}
                className="bg-[#38BDF8] hover:bg-[#0284c7] text-white font-bold py-2 px-4 rounded-xl transition-colors"
              >
                {language === 'vi' ? 'Switch to English' : 'Chuyển sang Tiếng Việt'}
              </button>
            </div>
            
          </motion.div>
        </div>

        {/* Account Section */}
        <div className="space-y-6">
          <h2 className="text-2xl font-bold">{language === 'vi' ? 'Tài khoản' : 'Account'}</h2>
          
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-card p-6 rounded-3xl border border-border shadow-lg space-y-6">
            
            {/* User Info */}
            <div className="flex items-center gap-4 p-4 bg-accent/50 rounded-2xl">
              <div className="p-4 bg-[#38BDF8]/20 rounded-full text-[#38BDF8]">
                <User size={32} />
              </div>
              <div className="overflow-hidden">
                <p className="text-sm text-muted-foreground">{language === 'vi' ? 'Đã đăng nhập bằng' : 'Logged in as'}</p>
                <p className="font-bold text-lg truncate">{user?.email || 'Unknown User'}</p>
              </div>
            </div>

            {/* Change Password */}
            <form onSubmit={handlePasswordChange} className="space-y-4 pt-2">
              <h3 className="font-bold flex items-center gap-2">
                <Lock size={18} className="text-muted-foreground" />
                {language === 'vi' ? 'Đổi mật khẩu' : 'Change Password'}
              </h3>
              
              {passwordMessage.text && (
                <div className={`p-3 rounded-xl text-sm ${passwordMessage.type === 'error' ? 'bg-red-500/10 text-red-500' : 'bg-green-500/10 text-green-500'}`}>
                  {passwordMessage.text}
                </div>
              )}
              
              <input 
                type="password" 
                placeholder={language === 'vi' ? 'Mật khẩu mới' : 'New password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-accent/30 border border-border focus:border-[#38BDF8] rounded-xl py-3 px-4 outline-none"
              />
              <input 
                type="password" 
                placeholder={language === 'vi' ? 'Nhập lại mật khẩu' : 'Confirm new password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-accent/30 border border-border focus:border-[#38BDF8] rounded-xl py-3 px-4 outline-none"
              />
              <button 
                type="submit"
                disabled={!newPassword || !confirmPassword}
                className="w-full flex items-center justify-center gap-2 bg-[#38BDF8] hover:bg-[#0284c7] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-xl transition-colors cursor-pointer"
              >
                <Save size={18} />
                {language === 'vi' ? 'Cập nhật mật khẩu' : 'Update Password'}
              </button>
            </form>

            <div className="h-px bg-border my-6" />

            {/* Delete Account */}
            <div className="pt-2">
              <h3 className="font-bold flex items-center gap-2 text-red-500 mb-2">
                <AlertTriangle size={18} />
                {language === 'vi' ? 'Khu vực nguy hiểm' : 'Danger Zone'}
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                {language === 'vi' 
                  ? 'Xóa vĩnh viễn tài khoản và toàn bộ dữ liệu của bạn.' 
                  : 'Permanently delete your account and all associated data.'}
              </p>
              
              {!isDeleting ? (
                <button 
                  onClick={() => setIsDeleting(true)}
                  className="w-full flex items-center justify-center gap-2 border border-red-500/50 text-red-500 hover:bg-red-500 hover:text-white font-bold py-3 px-4 rounded-xl transition-colors cursor-pointer"
                >
                  <Trash2 size={18} />
                  {language === 'vi' ? 'Xóa tài khoản' : 'Delete Account'}
                </button>
              ) : (
                <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-2xl space-y-4">
                  <p className="text-sm font-bold text-red-500 text-center">
                    {language === 'vi' ? 'Bạn có chắc chắn muốn xóa tài khoản?' : 'Are you sure you want to delete your account?'}
                  </p>
                  <div className="flex gap-3">
                    <button 
                      onClick={() => setIsDeleting(false)}
                      className="flex-1 bg-accent hover:bg-accent/80 font-bold py-2 rounded-xl transition-colors"
                    >
                      {language === 'vi' ? 'Hủy' : 'Cancel'}
                    </button>
                    <button 
                      onClick={handleDeleteAccount}
                      className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold py-2 rounded-xl transition-colors"
                    >
                      {language === 'vi' ? 'Xác nhận xóa' : 'Confirm Delete'}
                    </button>
                  </div>
                </div>
              )}
            </div>

          </motion.div>
        </div>
      </div>
    </div>
  );
}
