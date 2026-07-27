import { useState, useEffect } from "react";
import { signInWithRedirect } from "aws-amplify/auth";
import {
  RefreshCw, LogOut, Plus, Trash2, Edit2, Eye, EyeOff,
  BarChart2, ChevronRight, Users, Home, Settings,
  AlertTriangle, Zap, Clock, Camera, Bell, Download,
  Shield, Key, Activity, Power, MessageSquare, CheckCircle,
  XCircle, X, Search, ChevronDown, ChevronUp, Menu
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend
} from "recharts";

// ── TYPES ────────────────────────────────────────────────────────────────────

type Page =
  | "login" | "login-failed" | "reset-password" | "login-success" | "register"
  | "admin-overview" | "admin-rooms" | "admin-manage" | "admin-log"
  | "admin-schedule" | "admin-users" | "admin-power"
  | "user-overview" | "user-rooms" | "user-power";

type DeviceType = "light" | "ac" | "fan" | "door" | "tv" | "fridge"
  | "floor_cleaner" | "camera" | "stove" | "washer" | "irrigation" | "dishwasher";

type DeviceStatus = "on" | "off" | "error" | "unknown";
type UserRole = "admin" | "user";

interface Device {
  id: string; type: DeviceType; name: string; status: DeviceStatus;
  roomId: string; temperature?: number; fridgeLevel?: number;
  fridgeMode?: "cold" | "freeze"; timeRemaining?: number;
  powerWatts: number; runBy?: string;
}
interface Room {
  id: string; nameVi: string; floor: 1 | 2 | 3;
  hasCamera: boolean; occupied: boolean;
}
interface UserAccount {
  id: string; username: string; password: string;
  role: UserRole; displayName: string;
}
interface LogEntry {
  id: string; deviceName: string; roomName: string;
  action: "on" | "off" | "error"; by: string; time: string;
}
interface ErrorReport {
  id: string; by: string; deviceName: string; description: string;
  time: string; status: "pending" | "replied" | "fixed"; reply?: string;
}
interface LoginRecord {
  username: string; role: UserRole; loginTime: string; logoutTime?: string;
}

// ── MOCK DATA ─────────────────────────────────────────────────────────────────

const INITIAL_ROOMS: Room[] = [
  { id: "r1", nameVi: "Nhà Bếp", floor: 1, hasCamera: true, occupied: true },
  { id: "r2", nameVi: "Phòng Khách", floor: 1, hasCamera: true, occupied: true },
  { id: "r3", nameVi: "Phòng Ngủ 1", floor: 1, hasCamera: false, occupied: false },
  { id: "r4", nameVi: "Phòng Vệ Sinh Lớn", floor: 1, hasCamera: false, occupied: false },
  { id: "r5", nameVi: "Phòng Ngủ 2", floor: 2, hasCamera: false, occupied: true },
  { id: "r6", nameVi: "WC Nhỏ 2", floor: 2, hasCamera: false, occupied: false },
  { id: "r7", nameVi: "Phòng Ngủ 3", floor: 2, hasCamera: false, occupied: false },
  { id: "r8", nameVi: "WC Nhỏ 3", floor: 2, hasCamera: false, occupied: false },
  { id: "r9", nameVi: "Phòng Giặt Đồ", floor: 3, hasCamera: false, occupied: false },
  { id: "r10", nameVi: "Ban Công", floor: 3, hasCamera: true, occupied: false },
  { id: "r11", nameVi: "Phòng Trồng Cây", floor: 3, hasCamera: false, occupied: false },
];

const INITIAL_DEVICES: Device[] = [
  { id: "d1", type: "light", name: "Đèn Nhà Bếp", status: "on", roomId: "r1", powerWatts: 15, timeRemaining: 120, runBy: "admin" },
  { id: "d2", type: "stove", name: "Bếp Điện", status: "on", roomId: "r1", powerWatts: 2000, timeRemaining: 30, runBy: "user1" },
  { id: "d3", type: "dishwasher", name: "Máy Rửa Chén", status: "off", roomId: "r1", powerWatts: 1200 },
  { id: "d4", type: "fridge", name: "Tủ Lạnh", status: "on", roomId: "r1", temperature: 4, fridgeLevel: 3, fridgeMode: "cold", powerWatts: 150, runBy: "auto" },
  { id: "d5", type: "camera", name: "Camera Nhà Bếp", status: "on", roomId: "r1", powerWatts: 8, runBy: "auto" },
  { id: "d6", type: "light", name: "Đèn Phòng Khách", status: "on", roomId: "r2", powerWatts: 24, timeRemaining: 240, runBy: "user1" },
  { id: "d7", type: "ac", name: "Máy Lạnh", status: "on", roomId: "r2", temperature: 24, powerWatts: 1500, timeRemaining: 90, runBy: "user1" },
  { id: "d8", type: "tv", name: "TV Phòng Khách", status: "on", roomId: "r2", powerWatts: 120, timeRemaining: 60, runBy: "user1" },
  { id: "d9", type: "fan", name: "Quạt Phòng Khách", status: "off", roomId: "r2", powerWatts: 50 },
  { id: "d10", type: "camera", name: "Camera Phòng Khách", status: "on", roomId: "r2", powerWatts: 8, runBy: "auto" },
  { id: "d11", type: "floor_cleaner", name: "Máy VS Sàn", status: "error", roomId: "r2", powerWatts: 30 },
  { id: "d12", type: "light", name: "Đèn Phòng Ngủ 1", status: "off", roomId: "r3", powerWatts: 12 },
  { id: "d13", type: "ac", name: "Máy Lạnh PN1", status: "off", roomId: "r3", temperature: 26, powerWatts: 1200 },
  { id: "d14", type: "fan", name: "Quạt PN1", status: "off", roomId: "r3", powerWatts: 40 },
  { id: "d15", type: "door", name: "Cửa Tự Động PN1", status: "off", roomId: "r3", powerWatts: 20 },
  { id: "d16", type: "light", name: "Đèn WC Lớn", status: "off", roomId: "r4", powerWatts: 10 },
  { id: "d17", type: "floor_cleaner", name: "Máy VS Sàn WC", status: "unknown", roomId: "r4", powerWatts: 30 },
  { id: "d18", type: "light", name: "Đèn Phòng Ngủ 2", status: "on", roomId: "r5", powerWatts: 12, timeRemaining: 180, runBy: "user2" },
  { id: "d19", type: "ac", name: "Máy Lạnh PN2", status: "on", roomId: "r5", temperature: 22, powerWatts: 1200, timeRemaining: 180, runBy: "user2" },
  { id: "d20", type: "tv", name: "TV PN2", status: "off", roomId: "r5", powerWatts: 80 },
  { id: "d21", type: "door", name: "Cửa Tự Động PN2", status: "on", roomId: "r5", powerWatts: 20, runBy: "user2" },
  { id: "d22", type: "light", name: "Đèn WC 2", status: "off", roomId: "r6", powerWatts: 10 },
  { id: "d23", type: "light", name: "Đèn Phòng Ngủ 3", status: "off", roomId: "r7", powerWatts: 12 },
  { id: "d24", type: "ac", name: "Máy Lạnh PN3", status: "error", roomId: "r7", temperature: 25, powerWatts: 1200 },
  { id: "d25", type: "fan", name: "Quạt PN3", status: "off", roomId: "r7", powerWatts: 40 },
  { id: "d26", type: "light", name: "Đèn WC 3", status: "off", roomId: "r8", powerWatts: 10 },
  { id: "d27", type: "light", name: "Đèn Phòng Giặt", status: "off", roomId: "r9", powerWatts: 10 },
  { id: "d28", type: "washer", name: "Máy Giặt", status: "on", roomId: "r9", powerWatts: 800, timeRemaining: 45, runBy: "user1" },
  { id: "d29", type: "light", name: "Đèn Ban Công", status: "off", roomId: "r10", powerWatts: 15 },
  { id: "d30", type: "camera", name: "Camera Ban Công", status: "on", roomId: "r10", powerWatts: 8, runBy: "auto" },
  { id: "d31", type: "light", name: "Đèn Phòng Trồng Cây", status: "off", roomId: "r11", powerWatts: 20 },
  { id: "d32", type: "irrigation", name: "Máy Tưới Nước", status: "on", roomId: "r11", powerWatts: 100, timeRemaining: 20, runBy: "auto" },
];

const ALL_USERS: UserAccount[] = [
  { id: "u1", username: "admin", password: "admin123", role: "admin", displayName: "Nguyễn Văn Admin" },
  { id: "u2", username: "admin2", password: "admin456", role: "admin", displayName: "Trần Thị Admin" },
  { id: "u3", username: "user1", password: "user123", role: "user", displayName: "Lê Văn Tuấn" },
  { id: "u4", username: "user2", password: "user456", role: "user", displayName: "Phạm Thị Lan" },
];

const INITIAL_LOGS: LogEntry[] = [
  { id: "l1", deviceName: "Đèn Nhà Bếp", roomName: "Nhà Bếp", action: "on", by: "admin", time: "03/07 07:15" },
  { id: "l2", deviceName: "Bếp Điện", roomName: "Nhà Bếp", action: "on", by: "user1", time: "03/07 07:30" },
  { id: "l3", deviceName: "Máy Lạnh", roomName: "Phòng Khách", action: "on", by: "user1", time: "03/07 08:00" },
  { id: "l4", deviceName: "TV Phòng Khách", roomName: "Phòng Khách", action: "on", by: "user1", time: "03/07 08:15" },
  { id: "l5", deviceName: "Máy Giặt", roomName: "Phòng Giặt Đồ", action: "on", by: "user1", time: "03/07 09:00" },
  { id: "l6", deviceName: "Máy VS Sàn", roomName: "Phòng Khách", action: "error", by: "system", time: "03/07 09:30" },
  { id: "l7", deviceName: "Đèn Phòng Ngủ 2", roomName: "Phòng Ngủ 2", action: "on", by: "user2", time: "03/07 10:00" },
  { id: "l8", deviceName: "Máy Lạnh PN2", roomName: "Phòng Ngủ 2", action: "on", by: "user2", time: "03/07 10:05" },
  { id: "l9", deviceName: "Máy Lạnh PN3", roomName: "Phòng Ngủ 3", action: "error", by: "system", time: "03/07 11:00" },
  { id: "l10", deviceName: "Máy Tưới Nước", roomName: "Phòng Trồng Cây", action: "on", by: "auto", time: "03/07 06:00" },
];

const INITIAL_ERRORS: ErrorReport[] = [
  { id: "e1", by: "user1", deviceName: "Máy VS Sàn", description: "Thiết bị không hoạt động sau khi bật, phát ra tiếng ồn lạ", time: "03/07 09:35", status: "replied", reply: "Đã ghi nhận, kỹ thuật viên sẽ kiểm tra sáng mai." },
  { id: "e2", by: "user2", deviceName: "Máy Lạnh PN3", description: "Bật nhưng không làm lạnh được, nhiệt độ không giảm", time: "03/07 11:10", status: "pending" },
  { id: "e3", by: "user1", deviceName: "Máy VS Sàn WC", description: "Không nhận lệnh từ ứng dụng điện thoại", time: "02/07 08:45", status: "fixed", reply: "Đã reset và cập nhật firmware. Hoạt động bình thường." },
];

const LOGIN_HISTORY: LoginRecord[] = [
  { username: "admin", role: "admin", loginTime: "03/07/2026 06:30" },
  { username: "user1", role: "user", loginTime: "03/07/2026 07:00" },
  { username: "user2", role: "user", loginTime: "03/07/2026 09:45" },
  { username: "admin2", role: "admin", loginTime: "02/07/2026 22:15", logoutTime: "02/07/2026 23:30" },
  { username: "user1", role: "user", loginTime: "02/07/2026 08:00", logoutTime: "02/07/2026 21:00" },
  { username: "user2", role: "user", loginTime: "01/07/2026 10:00", logoutTime: "01/07/2026 18:30" },
];

const POWER_DAILY = [
  { t: "00h", kwh: 0.2 }, { t: "02h", kwh: 0.1 }, { t: "04h", kwh: 0.15 },
  { t: "06h", kwh: 0.8 }, { t: "08h", kwh: 2.1 }, { t: "10h", kwh: 1.8 },
  { t: "12h", kwh: 2.4 }, { t: "14h", kwh: 2.2 }, { t: "16h", kwh: 1.9 },
  { t: "18h", kwh: 3.1 }, { t: "20h", kwh: 2.8 }, { t: "22h", kwh: 1.2 },
];
const POWER_WEEKLY = [
  { d: "T2", kwh: 18.5 }, { d: "T3", kwh: 21.2 }, { d: "T4", kwh: 19.8 },
  { d: "T5", kwh: 22.4 }, { d: "T6", kwh: 24.1 }, { d: "T7", kwh: 28.5 }, { d: "CN", kwh: 26.3 },
];
const POWER_MONTHLY = Array.from({ length: 30 }, (_, i) => ({
  d: `${i + 1}/7`, curr: +(15 + Math.sin(i * 0.3) * 5 + Math.random() * 3).toFixed(1),
  prev: +(12 + Math.sin(i * 0.3) * 4 + Math.random() * 3).toFixed(1),
}));

// ── UTILS ─────────────────────────────────────────────────────────────────────

const DEVICE_ICON: Record<DeviceType, string> = {
  light: "💡", ac: "❄️", fan: "🌀", door: "🚪", tv: "📺",
  fridge: "🧊", floor_cleaner: "🤖", camera: "📷", stove: "🔥",
  washer: "🫧", irrigation: "💧", dishwasher: "🍽️",
};

function statusCard(s: DeviceStatus) {
  if (s === "on") return "bg-yellow-50 border-yellow-400 text-yellow-800";
  if (s === "error") return "bg-red-50 border-red-400 text-red-700";
  if (s === "unknown") return "bg-gray-100 border-gray-400 text-gray-500";
  return "bg-white border-gray-200 text-gray-500";
}
function statusBadge(s: DeviceStatus) {
  if (s === "on") return "bg-yellow-100 text-yellow-800 border border-yellow-400";
  if (s === "error") return "bg-red-100 text-red-700 border border-red-400";
  if (s === "unknown") return "bg-gray-100 text-gray-500 border border-gray-300";
  return "bg-gray-50 text-gray-500 border border-gray-200";
}
function statusLabel(s: DeviceStatus) {
  if (s === "on") return "Đang chạy";
  if (s === "error") return "Lỗi";
  if (s === "unknown") return "Không nhận";
  return "Tắt";
}
function errorStatusBadge(s: ErrorReport["status"]) {
  if (s === "fixed") return "bg-green-100 text-green-700 border border-green-400";
  if (s === "replied") return "bg-blue-100 text-blue-700 border border-blue-400";
  return "bg-yellow-100 text-yellow-700 border border-yellow-400";
}
function errorStatusLabel(s: ErrorReport["status"]) {
  if (s === "fixed") return "Đã sửa";
  if (s === "replied") return "Đã phản hồi";
  return "Chờ xử lý";
}

// ── SHARED SMALL COMPONENTS ───────────────────────────────────────────────────

function Btn({ children, onClick, color = "blue", sm }: { children: React.ReactNode; onClick?: () => void; color?: string; sm?: boolean }) {
  const base = sm ? "px-2.5 py-1 text-xs" : "px-4 py-2 text-sm";
  const c: Record<string, string> = {
    blue: "bg-blue-600 text-white hover:bg-blue-700",
    red: "bg-red-600 text-white hover:bg-red-700",
    green: "bg-green-600 text-white hover:bg-green-700",
    gray: "bg-gray-200 text-gray-700 hover:bg-gray-300",
    outline: "border border-blue-600 text-blue-600 hover:bg-blue-50",
  };
  return (
    <button onClick={onClick} className={`${base} ${c[color] || c.blue} rounded font-medium transition-colors`}>
      {children}
    </button>
  );
}

function Badge({ children, color = "gray" }: { children: React.ReactNode; color?: string }) {
  const c: Record<string, string> = {
    green: "bg-green-100 text-green-700 border border-green-400",
    red: "bg-red-100 text-red-700 border border-red-400",
    yellow: "bg-yellow-100 text-yellow-800 border border-yellow-400",
    gray: "bg-gray-100 text-gray-600 border border-gray-300",
    blue: "bg-blue-100 text-blue-700 border border-blue-400",
  };
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${c[color] || c.gray}`}>{children}</span>;
}

function RefreshButton({ onRefresh }: { onRefresh: () => void }) {
  const [spin, setSpin] = useState(false);
  function handle() { setSpin(true); onRefresh(); setTimeout(() => setSpin(false), 600); }
  return (
    <button onClick={handle} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm font-medium transition-colors">
      <RefreshCw size={14} className={spin ? "animate-spin" : ""} />
      Làm mới
    </button>
  );
}

function PageHeader({ title, onRefresh, children }: { title: string; onRefresh: () => void; children?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-5">
      <h2 className="text-lg font-bold text-gray-900">{title}</h2>
      <div className="flex items-center gap-2">
        {children}
        <RefreshButton onRefresh={onRefresh} />
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, color = "blue" }: { label: string; value: string | number; sub?: string; color?: string }) {
  const border: Record<string, string> = {
    blue: "border-l-blue-500 bg-blue-50", green: "border-l-green-500 bg-green-50",
    red: "border-l-red-500 bg-red-50", yellow: "border-l-yellow-500 bg-yellow-50",
    gray: "border-l-gray-400 bg-gray-50",
  };
  return (
    <div className={`rounded-lg border border-gray-200 border-l-4 p-4 ${border[color] || border.blue}`}>
      <div className="text-2xl font-bold text-gray-900 font-mono">{value}</div>
      <div className="text-sm font-semibold text-gray-700 mt-0.5">{label}</div>
      {sub && <div className="text-xs text-gray-500 mt-1">{sub}</div>}
    </div>
  );
}

function Input({ label, type = "text", value, onChange, placeholder, className = "" }:
  { label?: string; type?: string; value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={className}>
      {label && <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>}
      <input
        type={type} value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
      />
    </div>
  );
}

function Select({ label, value, onChange, options }: { label?: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div>
      {label && <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>}
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white">
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function Table({ headers, rows, renderRow }: { headers: string[]; rows: unknown[]; renderRow: (row: unknown, i: number) => React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-sm">
        <thead className="bg-blue-700 text-white">
          <tr>{headers.map(h => <th key={h} className="px-3 py-2.5 text-left font-semibold text-xs uppercase tracking-wide">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((r, i) => renderRow(r, i))}
        </tbody>
      </table>
    </div>
  );
}

// ── SIDEBAR ───────────────────────────────────────────────────────────────────

const ADMIN_NAV = [
  { page: "admin-overview" as Page, label: "Tổng Quan", icon: BarChart2 },
  { page: "admin-rooms" as Page, label: "Quản Lý Phòng", icon: Home },
  { page: "admin-manage" as Page, label: "Thiết Bị & Phòng", icon: Settings },
  { page: "admin-log" as Page, label: "Nhật Ký Ngày", icon: Activity },
  { page: "admin-schedule" as Page, label: "Lịch Hoạt Động", icon: Clock },
  { page: "admin-users" as Page, label: "Người Dùng", icon: Users },

  { page: "admin-power" as Page, label: "Điện Tiêu Thụ", icon: Zap },
];
const USER_NAV = [
  { page: "user-overview" as Page, label: "Tổng Quan", icon: BarChart2 },
  { page: "user-rooms" as Page, label: "Điều Khiển", icon: Home },
  { page: "user-power" as Page, label: "Điện Tiêu Thụ", icon: Zap },
];

function Sidebar({ currentPage, onNavigate, role, displayName, onLogout, collapsed, onToggle }:
  { currentPage: Page; onNavigate: (p: Page) => void; role: UserRole; displayName: string; onLogout: () => void; collapsed: boolean; onToggle: () => void }) {
  const nav = role === "admin" ? ADMIN_NAV : USER_NAV;
  return (
    <aside className={`${collapsed ? "w-14" : "w-56"} bg-blue-900 text-white flex flex-col flex-shrink-0 transition-all duration-200 min-h-screen`}>
      <div className="flex items-center justify-between p-3 border-b border-blue-800">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <span className="text-xl">🏠</span>
            <span className="font-bold text-sm">SmartHome</span>
          </div>
        )}
        <button onClick={onToggle} className="p-1 rounded hover:bg-blue-800 transition-colors ml-auto">
          <Menu size={18} />
        </button>
      </div>
      {!collapsed && (
        <div className="px-3 py-2.5 border-b border-blue-800">
          <div className="text-xs text-blue-300 font-medium">{role === "admin" ? "QUẢN TRỊ VIÊN" : "NGƯỜI DÙNG"}</div>
          <div className="text-sm font-semibold truncate mt-0.5">{displayName}</div>
        </div>
      )}
      <nav className="flex-1 py-2">
        {nav.map(({ page, label, icon: Icon }) => {
          const active = currentPage === page;
          return (
            <button key={page} onClick={() => onNavigate(page)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm transition-colors ${active ? "bg-blue-700 text-white font-semibold" : "text-blue-200 hover:bg-blue-800 hover:text-white"}`}
              title={collapsed ? label : undefined}
            >
              <Icon size={17} className="flex-shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
              {!collapsed && active && <ChevronRight size={14} className="ml-auto flex-shrink-0" />}
            </button>
          );
        })}
      </nav>
      <button onClick={onLogout} className="flex items-center gap-3 px-3 py-3 text-blue-300 hover:bg-blue-800 hover:text-white transition-colors border-t border-blue-800 text-sm">
        <LogOut size={17} className="flex-shrink-0" />
        {!collapsed && <span>Đăng Xuất</span>}
      </button>
    </aside>
  );
}

function AppLayout({ children, currentPage, onNavigate, role, displayName, onLogout }:
  { children: React.ReactNode; currentPage: Page; onNavigate: (p: Page) => void; role: UserRole; displayName: string; onLogout: () => void }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="flex min-h-screen bg-slate-50" style={{ fontFamily: "Inter, sans-serif" }}>
      <Sidebar currentPage={currentPage} onNavigate={onNavigate} role={role} displayName={displayName} onLogout={onLogout} collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
      <main className="flex-1 overflow-auto">
        <div className="p-6 max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}

// ── AUTH PAGES ────────────────────────────────────────────────────────────────

function LoginPage({ onLogin, onForgot, onRegister, savedUsername }: { onLogin: (u: UserAccount | null, uname: string) => void; onForgot: () => void; onRegister: () => void; savedUsername: string }) {
  const [uname, setUname] = useState(savedUsername);
  const [pass, setPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(!!savedUsername);

  function submit() {
    const found = ALL_USERS.find(u => u.username === uname && u.password === pass);
    if (remember && found) localStorage.setItem("sh_saved_user", uname);
    else localStorage.removeItem("sh_saved_user");
    onLogin(found || null, uname);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-600 flex items-center justify-center p-4" style={{ fontFamily: "Inter, sans-serif" }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="text-center mb-7">
          <div className="text-5xl mb-3">🏠</div>
          <h1 className="text-2xl font-bold text-gray-900">SmartHome</h1>
          <p className="text-gray-500 text-sm mt-1">Hệ thống quản lý nhà thông minh</p>
        </div>
        <div className="space-y-4">
          <Input label="Tên đăng nhập" value={uname} onChange={setUname} placeholder="admin hoặc user1" />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu</label>
            <div className="relative">
              <input type={showPass ? "text" : "password"} value={pass} onChange={e => setPass(e.target.value)}
                placeholder="Nhập mật khẩu" onKeyDown={e => e.key === "Enter" && submit()}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 pr-10 bg-white" />
              <button onClick={() => setShowPass(s => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
              <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="rounded" />
              Nhớ tên đăng nhập
            </label>
            <button onClick={onForgot} className="text-sm text-blue-600 hover:underline font-medium">Quên mật khẩu?</button>
          </div>
          <button onClick={submit} className="w-full bg-blue-600 text-white py-2.5 rounded font-semibold hover:bg-blue-700 transition-colors">
            Đăng Nhập
          </button>
          <button onClick={onRegister} className="w-full border border-blue-600 text-blue-600 py-2.5 rounded font-semibold hover:bg-blue-50 transition-colors mt-2">
            Đăng Ký
          </button>
          
          <div className="relative flex py-3 items-center">
            <div className="flex-grow border-t border-gray-300"></div>
            <span className="flex-shrink-0 mx-4 text-gray-400 text-sm">hoặc đăng nhập bằng</span>
            <div className="flex-grow border-t border-gray-300"></div>
          </div>
          
          <div className="flex gap-3">
            <button 
              onClick={() => signInWithRedirect({ provider: 'Google' })} 
              className="flex-1 border border-gray-300 text-gray-700 py-2.5 rounded font-semibold hover:bg-gray-50 transition-colors flex justify-center items-center gap-2">
              <svg className="w-5 h-5" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/><path fill="none" d="M1 1h22v22H1z"/></svg>
              Google
            </button>
            <button 
              onClick={() => signInWithRedirect({ provider: 'GitHub' })} 
              className="flex-1 bg-gray-900 text-white py-2.5 rounded font-semibold hover:bg-gray-800 transition-colors flex justify-center items-center gap-2">
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>
              GitHub
            </button>
          </div>
        </div>
        <p className="text-center text-xs text-gray-400 mt-6">Tài khoản demo: admin/admin123 · user1/user123</p>
      </div>
    </div>
  );
}

function RegisterPage({ onBack }: { onBack: () => void }) {
  const [uname, setUname] = useState("");
  const [pass, setPass] = useState("");

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-600 flex items-center justify-center p-4" style={{ fontFamily: "Inter, sans-serif" }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="text-center mb-7">
          <div className="text-5xl mb-3">🏠</div>
          <h1 className="text-2xl font-bold text-gray-900">Đăng Ký SmartHome</h1>
        </div>
        <div className="space-y-4">
          <Input label="Tên đăng nhập mới" value={uname} onChange={setUname} placeholder="Nhập tên đăng nhập" />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu</label>
            <input type="password" value={pass} onChange={e => setPass(e.target.value)}
              placeholder="Nhập mật khẩu"
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white" />
          </div>
          <button onClick={() => alert("Chức năng đăng ký đang được phát triển!")} className="w-full bg-green-600 text-white py-2.5 rounded font-semibold hover:bg-green-700 transition-colors">
            Xác nhận Đăng Ký
          </button>
          <button onClick={onBack} className="w-full text-gray-500 hover:text-gray-700 text-sm py-2">Quay lại Đăng nhập</button>
        </div>
      </div>
    </div>
  );
}

function LoginFailedPage({ username, onRetry }: { username: string; onRetry: () => void }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-600 flex items-center justify-center p-4" style={{ fontFamily: "Inter, sans-serif" }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 text-center">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <XCircle size={36} className="text-red-600" />
        </div>
        <h2 className="text-xl font-bold text-red-700 mb-2">Đăng Nhập Thất Bại</h2>
        <p className="text-gray-600 text-sm mb-1">Tài khoản <strong>"{username}"</strong> không tồn tại</p>
        <p className="text-gray-500 text-sm mb-6">hoặc mật khẩu không chính xác. Vui lòng thử lại.</p>
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-6 text-left">
          <p className="text-xs text-red-700 font-medium">⚠️ Lưu ý bảo mật</p>
          <p className="text-xs text-red-600 mt-1">Sau 5 lần đăng nhập sai liên tiếp, tài khoản sẽ bị khóa tạm thời 15 phút.</p>
        </div>
        <button onClick={onRetry} className="w-full bg-blue-600 text-white py-2.5 rounded font-semibold hover:bg-blue-700 transition-colors">
          Thử Lại
        </button>
      </div>
    </div>
  );
}

function ResetPasswordPage({ onBack }: { onBack: () => void }) {
  const [countdown, setCountdown] = useState(60);
  const tempPass = "TMP-" + Math.random().toString(36).slice(2, 8).toUpperCase();

  useEffect(() => {
    const t = setInterval(() => setCountdown(c => { if (c <= 1) { onBack(); return 0; } return c - 1; }), 1000);
    return () => clearInterval(t);
  }, [onBack]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-600 flex items-center justify-center p-4" style={{ fontFamily: "Inter, sans-serif" }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 text-center">
        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <Key size={32} className="text-blue-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Đặt Lại Mật Khẩu</h2>
        <p className="text-gray-500 text-sm mb-5">Mật khẩu tạm thời của bạn là:</p>
        <div className="bg-blue-50 border-2 border-blue-400 rounded-xl p-5 mb-5">
          <div className="font-mono text-2xl font-bold text-blue-700 tracking-widest">{tempPass}</div>
          <p className="text-xs text-blue-500 mt-2">Hãy đổi mật khẩu ngay sau khi đăng nhập</p>
        </div>
        <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-3 mb-5">
          <p className="text-sm text-yellow-800">⏱ Tự động quay lại sau <strong>{countdown} giây</strong></p>
        </div>
        <button onClick={onBack} className="w-full bg-blue-600 text-white py-2.5 rounded font-semibold hover:bg-blue-700 transition-colors">
          Quay Lại Đăng Nhập
        </button>
      </div>
    </div>
  );
}

function LoginSuccessPage({ user, onContinue }: { user: UserAccount; onContinue: () => void }) {
  useEffect(() => {
    const t = setTimeout(onContinue, 2000);
    return () => clearTimeout(t);
  }, [onContinue]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-600 flex items-center justify-center p-4" style={{ fontFamily: "Inter, sans-serif" }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 text-center">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle size={36} className="text-green-600" />
        </div>
        <h2 className="text-xl font-bold text-green-700 mb-2">Đăng Nhập Thành Công!</h2>
        <p className="text-gray-700 font-semibold">{user.displayName}</p>
        <p className="text-gray-500 text-sm mt-1 mb-5">
          Vai trò: <Badge color={user.role === "admin" ? "blue" : "green"}>{user.role === "admin" ? "Quản trị viên" : "Người dùng"}</Badge>
        </p>
        <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
          <p className="text-sm text-green-700">✅ Đăng nhập lúc {new Date().toLocaleTimeString("vi-VN")}</p>
        </div>
        <p className="text-xs text-gray-400">Đang chuyển hướng đến trang tổng quan...</p>
      </div>
    </div>
  );
}

// ── ADMIN: PAGE 5 — OVERVIEW ───────────────────────────────────────────────────

function AdminOverview({ rooms, devices }: { rooms: Room[]; devices: Device[] }) {
  const [refresh, setRefresh] = useState(0);
  const running = devices.filter(d => d.status === "on");
  const errored = devices.filter(d => d.status === "error");
  const unknown = devices.filter(d => d.status === "unknown");
  const occupied = rooms.filter(r => r.occupied);

  return (
    <div>
      <PageHeader title="Tổng Quan Hệ Thống" onRefresh={() => setRefresh(r => r + 1)} />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="Tổng thiết bị" value={devices.length} color="blue" />
        <StatCard label="Đang chạy" value={running.length} sub="màu vàng" color="yellow" />
        <StatCard label="Lỗi / Không nhận" value={errored.length + unknown.length} sub={`${errored.length} lỗi · ${unknown.length} không nhận`} color="red" />
        <StatCard label="Phòng có người" value={`${occupied.length}/${rooms.length}`} color="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><Home size={16} className="text-blue-600" /> Tổng Quan Phòng</h3>
          <div className="space-y-2">
            {[1, 2, 3].map(floor => (
              <div key={floor}>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Lầu {floor}</p>
                <div className="grid grid-cols-2 gap-2">
                  {rooms.filter(r => r.floor === floor).map(room => {
                    const rDevices = devices.filter(d => d.roomId === room.id);
                    const rRunning = rDevices.filter(d => d.status === "on").length;
                    const rError = rDevices.filter(d => d.status === "error").length;
                    return (
                      <div key={room.id} className={`rounded border p-2 ${room.occupied ? "bg-blue-50 border-blue-300" : "bg-white border-gray-200"}`}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-semibold text-gray-800 truncate">{room.nameVi}</span>
                          {room.hasCamera && <Camera size={11} className="text-blue-500 flex-shrink-0" />}
                        </div>
                        <div className="flex gap-1.5 flex-wrap">
                          <Badge color={room.occupied ? "blue" : "gray"}>{room.occupied ? "Có người" : "Trống"}</Badge>
                          {rRunning > 0 && <Badge color="yellow">{rRunning} đang chạy</Badge>}
                          {rError > 0 && <Badge color="red">{rError} lỗi</Badge>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><Activity size={16} className="text-yellow-600" /> Thiết Bị Đang Chạy</h3>
          {running.length === 0 ? <p className="text-sm text-gray-400">Không có thiết bị nào đang chạy</p> : (
            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {running.map(d => {
                const room = rooms.find(r => r.id === d.roomId);
                return (
                  <div key={d.id} className="flex items-center gap-2 p-2 bg-yellow-50 border border-yellow-200 rounded">
                    <span className="text-base">{DEVICE_ICON[d.type]}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-gray-800 truncate">{d.name}</p>
                      <p className="text-xs text-gray-500">{room?.nameVi} · {d.runBy || "auto"}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      {d.temperature && <p className="text-xs font-mono text-blue-700">{d.temperature}°C</p>}
                      {d.timeRemaining && <p className="text-xs text-gray-500">{d.timeRemaining}p còn</p>}
                      <p className="text-xs text-gray-400">{d.powerWatts}W</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {(errored.length > 0 || unknown.length > 0) && (
        <div className="bg-white rounded-lg border border-red-200 p-4">
          <h3 className="font-semibold text-red-700 mb-3 flex items-center gap-2"><AlertTriangle size={16} /> Thiết Bị Cần Chú Ý</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {[...errored, ...unknown].map(d => {
              const room = rooms.find(r => r.id === d.roomId);
              return (
                <div key={d.id} className={`flex items-center gap-2 p-2 rounded border ${d.status === "error" ? "bg-red-50 border-red-300" : "bg-gray-50 border-gray-300"}`}>
                  <span className="text-base">{DEVICE_ICON[d.type]}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-gray-800">{d.name}</p>
                    <p className="text-xs text-gray-500">{room?.nameVi}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${statusBadge(d.status)}`}>{statusLabel(d.status)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── ADMIN: PAGE 6 — ROOMS ─────────────────────────────────────────────────────

function AdminRooms({ rooms, devices, onToggle }: { rooms: Room[]; devices: Device[]; onToggle: (id: string) => void }) {
  const [selRoom, setSelRoom] = useState(rooms[0]?.id || "");
  const [refresh, setRefresh] = useState(0);
  const room = rooms.find(r => r.id === selRoom);
  const roomDevices = devices.filter(d => d.roomId === selRoom);

  return (
    <div>
      <PageHeader title="Quản Lý Phòng" onRefresh={() => setRefresh(r => r + 1)} />
      <div className="flex gap-5">
        <div className="w-52 flex-shrink-0">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Chọn phòng</p>
          {[1, 2, 3].map(floor => (
            <div key={floor} className="mb-3">
              <p className="text-xs text-gray-400 font-semibold mb-1 pl-1">Lầu {floor}</p>
              {rooms.filter(r => r.floor === floor).map(r => (
                <button key={r.id} onClick={() => setSelRoom(r.id)}
                  className={`w-full text-left px-3 py-2 rounded text-sm mb-1 transition-colors ${selRoom === r.id ? "bg-blue-600 text-white font-semibold" : "bg-white border border-gray-200 text-gray-700 hover:bg-blue-50"}`}>
                  {r.nameVi}
                  {r.hasCamera && <span className="ml-1 text-xs opacity-70">📷</span>}
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="flex-1 min-w-0">
          {room ? (
            <>
              <div className="bg-white rounded-lg border border-gray-200 p-4 mb-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-gray-900 text-base">{room.nameVi}</h3>
                  <div className="flex gap-2">
                    <Badge color={room.occupied ? "blue" : "gray"}>{room.occupied ? "Có người" : "Trống"}</Badge>
                    {room.hasCamera && <Badge color="blue">Có Camera 📷</Badge>}
                    <Badge color="gray">Lầu {room.floor}</Badge>
                  </div>
                </div>
                {room.hasCamera && (
                  <div className="mb-3 rounded-lg overflow-hidden border border-gray-300 bg-gray-900 h-36 flex items-center justify-center relative">
                    <img src={`https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&h=200&fit=crop&auto=format`}
                      alt="Camera feed" className="w-full h-full object-cover opacity-80" />
                    <div className="absolute top-2 left-2 bg-red-600 text-white text-xs px-2 py-0.5 rounded font-bold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" /> LIVE
                    </div>
                    <div className="absolute top-2 right-2 text-white text-xs bg-black/50 px-2 py-0.5 rounded">
                      {new Date().toLocaleTimeString("vi-VN")}
                    </div>
                  </div>
                )}
                <p className="text-xs text-gray-500">Tổng {roomDevices.length} thiết bị · {roomDevices.filter(d => d.status === "on").length} đang chạy · {roomDevices.filter(d => d.status === "error").length} lỗi</p>
              </div>
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <h3 className="font-semibold text-gray-800 mb-3">Thiết Bị Trong Phòng</h3>
                {roomDevices.length === 0 ? <p className="text-sm text-gray-400">Không có thiết bị nào</p> : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {roomDevices.map(d => (
                      <div key={d.id} className={`rounded-lg border p-3 ${statusCard(d.status)}`}>
                        <div className="flex items-start justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{DEVICE_ICON[d.type]}</span>
                            <div>
                              <p className="text-sm font-semibold">{d.name}</p>
                              <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${statusBadge(d.status)}`}>{statusLabel(d.status)}</span>
                            </div>
                          </div>
                          {d.status !== "error" && d.status !== "unknown" && (
                            <button onClick={() => onToggle(d.id)}
                              className={`p-1.5 rounded transition-colors ${d.status === "on" ? "bg-yellow-200 hover:bg-yellow-300" : "bg-gray-200 hover:bg-gray-300"}`}>
                              <Power size={13} />
                            </button>
                          )}
                        </div>
                        <div className="text-xs space-y-0.5 opacity-80">
                          {d.temperature !== undefined && <p>🌡 {d.temperature}°C</p>}
                          {d.fridgeMode && <p>❄ Chế độ: {d.fridgeMode === "cold" ? "Lạnh" : "Đông"} · Mức {d.fridgeLevel}/5</p>}
                          {d.timeRemaining && <p>⏱ Còn {d.timeRemaining} phút</p>}
                          <p>⚡ {d.powerWatts}W</p>
                          {d.runBy && <p>👤 {d.runBy}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : <p className="text-gray-500">Chọn một phòng từ danh sách bên trái.</p>}
        </div>
      </div>
    </div>
  );
}

// ── ADMIN: PAGE 7 — MANAGE ────────────────────────────────────────────────────

function AdminManage({ rooms, setRooms, devices, setDevices }:
  { rooms: Room[]; setRooms: (r: Room[]) => void; devices: Device[]; setDevices: (d: Device[]) => void }) {
  const [refresh, setRefresh] = useState(0);
  const [newRoomName, setNewRoomName] = useState("");
  const [newRoomFloor, setNewRoomFloor] = useState<"1" | "2" | "3">("1");
  const [newRoomCam, setNewRoomCam] = useState(false);
  const [devName, setDevName] = useState("");
  const [devType, setDevType] = useState<DeviceType>("light");
  const [devRoom, setDevRoom] = useState(rooms[0]?.id || "");
  const [devWatts, setDevWatts] = useState("15");

  function addRoom() {
    if (!newRoomName.trim()) return;
    const id = "r" + Date.now();
    setRooms([...rooms, { id, nameVi: newRoomName, floor: +newRoomFloor as 1 | 2 | 3, hasCamera: newRoomCam, occupied: false }]);
    setNewRoomName("");
  }
  function removeRoom(id: string) {
    setRooms(rooms.filter(r => r.id !== id));
    setDevices(devices.filter(d => d.roomId !== id));
  }
  function addDevice() {
    if (!devName.trim() || !devRoom) return;
    const id = "d" + Date.now();
    const room = rooms.find(r => r.id === devRoom);
    setDevices([...devices, { id, type: devType, name: devName, status: "off", roomId: devRoom, powerWatts: +devWatts || 15 }]);
    setDevName("");
  }
  function removeDevice(id: string) { setDevices(devices.filter(d => d.id !== id)); }

  return (
    <div>
      <PageHeader title="Thêm / Bớt Thiết Bị & Phòng" onRefresh={() => setRefresh(r => r + 1)} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2"><Home size={15} className="text-blue-600" /> Quản Lý Phòng</h3>
          <div className="space-y-3 mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-xs font-bold text-blue-700">THÊM PHÒNG MỚI</p>
            <Input label="Tên phòng" value={newRoomName} onChange={setNewRoomName} placeholder="Ví dụ: Phòng Chứa Đồ" />
            <Select label="Lầu" value={newRoomFloor} onChange={v => setNewRoomFloor(v as "1" | "2" | "3")}
              options={[{ value: "1", label: "Lầu 1" }, { value: "2", label: "Lầu 2" }, { value: "3", label: "Lầu 3" }]} />
            <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input type="checkbox" checked={newRoomCam} onChange={e => setNewRoomCam(e.target.checked)} />
              Có camera giám sát
            </label>
            <Btn onClick={addRoom} color="blue"><Plus size={14} className="inline mr-1" />Thêm Phòng</Btn>
          </div>
          <div className="space-y-1 max-h-60 overflow-y-auto">
            {rooms.map(r => (
              <div key={r.id} className="flex items-center justify-between p-2 bg-gray-50 rounded border border-gray-200 hover:bg-gray-100">
                <div>
                  <span className="text-sm font-medium text-gray-800">{r.nameVi}</span>
                  <span className="ml-2 text-xs text-gray-500">Lầu {r.floor}</span>
                  {r.hasCamera && <span className="ml-1 text-xs text-blue-500">📷</span>}
                </div>
                <button onClick={() => removeRoom(r.id)} className="p-1 text-red-500 hover:bg-red-50 rounded transition-colors">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2"><Settings size={15} className="text-blue-600" /> Quản Lý Thiết Bị</h3>
          <div className="space-y-3 mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-xs font-bold text-blue-700">THÊM THIẾT BỊ MỚI</p>
            <Input label="Tên thiết bị" value={devName} onChange={setDevName} placeholder="Ví dụ: Đèn phòng kho" />
            <Select label="Loại thiết bị" value={devType} onChange={v => setDevType(v as DeviceType)}
              options={[
                { value: "light", label: "💡 Đèn" }, { value: "ac", label: "❄️ Máy lạnh" },
                { value: "fan", label: "🌀 Quạt" }, { value: "door", label: "🚪 Cửa tự động" },
                { value: "tv", label: "📺 TV" }, { value: "fridge", label: "🧊 Tủ lạnh" },
                { value: "floor_cleaner", label: "🤖 Máy VS sàn" }, { value: "camera", label: "📷 Camera" },
                { value: "stove", label: "🔥 Bếp điện" }, { value: "washer", label: "🫧 Máy giặt" },
                { value: "irrigation", label: "💧 Máy tưới nước" }, { value: "dishwasher", label: "🍽️ Máy rửa chén" },
              ]} />
            <Select label="Phòng" value={devRoom} onChange={setDevRoom}
              options={rooms.map(r => ({ value: r.id, label: `${r.nameVi} (Lầu ${r.floor})` }))} />
            <Input label="Công suất (Watt)" value={devWatts} onChange={setDevWatts} placeholder="15" />
            <Btn onClick={addDevice} color="blue"><Plus size={14} className="inline mr-1" />Thêm Thiết Bị</Btn>
          </div>
          <div className="space-y-1 max-h-60 overflow-y-auto">
            {devices.map(d => {
              const room = rooms.find(r => r.id === d.roomId);
              return (
                <div key={d.id} className="flex items-center justify-between p-2 bg-gray-50 rounded border border-gray-200 hover:bg-gray-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm">{DEVICE_ICON[d.type]}</span>
                    <div className="min-w-0">
                      <span className="text-sm font-medium text-gray-800 truncate block">{d.name}</span>
                      <span className="text-xs text-gray-500">{room?.nameVi || "N/A"}</span>
                    </div>
                  </div>
                  <button onClick={() => removeDevice(d.id)} className="p-1 text-red-500 hover:bg-red-50 rounded transition-colors flex-shrink-0">
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── ADMIN: PAGE 8 — LOG ────────────────────────────────────────────────────────

function AdminLog({ logs }: { logs: LogEntry[] }) {
  const [refresh, setRefresh] = useState(0);
  const [filter, setFilter] = useState("all");
  const filtered = filter === "all" ? logs : logs.filter(l => l.action === filter);
  return (
    <div>
      <PageHeader title="Nhật Ký Thiết Bị Trong Ngày" onRefresh={() => setRefresh(r => r + 1)}>
        <select value={filter} onChange={e => setFilter(e.target.value)}
          className="px-2 py-1.5 border border-gray-300 rounded text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400">
          <option value="all">Tất cả</option>
          <option value="on">Bật</option>
          <option value="off">Tắt</option>
          <option value="error">Lỗi</option>
        </select>
      </PageHeader>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-5">
        <StatCard label="Tổng thao tác" value={logs.length} color="blue" />
        <StatCard label="Lần bật thiết bị" value={logs.filter(l => l.action === "on").length} color="yellow" />
        <StatCard label="Sự cố / Lỗi" value={logs.filter(l => l.action === "error").length} color="red" />
      </div>
      <div className="bg-white rounded-lg border border-gray-200">
        <Table
          headers={["Thời gian", "Thiết bị", "Phòng", "Hành động", "Thực hiện bởi"]}
          rows={filtered}
          renderRow={(row) => {
            const l = row as LogEntry;
            return (
              <tr key={l.id} className={`hover:bg-gray-50 ${l.action === "error" ? "bg-red-50" : ""}`}>
                <td className="px-3 py-2.5 text-xs font-mono text-gray-600 whitespace-nowrap">{l.time}</td>
                <td className="px-3 py-2.5 text-sm font-medium text-gray-800">{l.deviceName}</td>
                <td className="px-3 py-2.5 text-sm text-gray-600">{l.roomName}</td>
                <td className="px-3 py-2.5">
                  {l.action === "on" && <Badge color="yellow">Bật</Badge>}
                  {l.action === "off" && <Badge color="gray">Tắt</Badge>}
                  {l.action === "error" && <Badge color="red">⚠ Lỗi</Badge>}
                </td>
                <td className="px-3 py-2.5 text-sm text-gray-600">{l.by}</td>
              </tr>
            );
          }}
        />
      </div>
    </div>
  );
}

// ── ADMIN: PAGE 9 — SCHEDULE ──────────────────────────────────────────────────

const MODES = [
  { id: "eco", label: "Tiết Kiệm Điện", icon: "🌿", desc: "Thiết bị hoạt động ở công suất tối thiểu để tiết kiệm năng lượng." },
  { id: "auto", label: "Tự Động", icon: "🤖", desc: "Hệ thống tự điều chỉnh dựa trên cảm biến nhiệt độ, ánh sáng và sự hiện diện." },
  { id: "full", label: "Ưu Tiên", icon: "⚡", desc: "Thiết bị chạy full công suất để đạt hiệu quả tối đa nhanh nhất." },
  { id: "night", label: "Ban Đêm", icon: "🌙", desc: "Hoạt động yên tĩnh, giảm tiếng ồn và ánh sáng cho giờ ngủ." },
  { id: "away", label: "Vắng Nhà", icon: "🏃", desc: "Chỉ duy trì hoạt động tối thiểu như tủ lạnh và camera bảo mật." },
];

function AdminSchedule({ rooms, devices }: { rooms: Room[]; devices: Device[] }) {
  const [refresh, setRefresh] = useState(0);
  const [selDev, setSelDev] = useState(devices[0]?.id || "");
  const [autoOff, setAutoOff] = useState("60");
  const [mode, setMode] = useState("auto");
  const [segments, setSegments] = useState([{ start: "07:00", end: "09:00" }, { start: "18:00", end: "22:00" }]);
  const [showModes, setShowModes] = useState(false);
  const device = devices.find(d => d.id === selDev);
  const room = rooms.find(r => r.id === device?.roomId);

  function addSegment() { setSegments([...segments, { start: "08:00", end: "10:00" }]); }
  function removeSegment(i: number) { setSegments(segments.filter((_, idx) => idx !== i)); }
  const selMode = MODES.find(m => m.id === mode);

  return (
    <div>
      <PageHeader title="Cài Đặt Lịch Hoạt Động" onRefresh={() => setRefresh(r => r + 1)} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-4">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Chọn Thiết Bị</h3>
            <Select value={selDev} onChange={setSelDev}
              options={devices.map(d => { const r = rooms.find(rm => rm.id === d.roomId); return { value: d.id, label: `${DEVICE_ICON[d.type]} ${d.name} — ${r?.nameVi}` }; })} />
            {device && (
              <div className="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-200 text-sm">
                <p className="font-semibold text-blue-800">{DEVICE_ICON[device.type]} {device.name}</p>
                <p className="text-blue-600 text-xs mt-1">Phòng: {room?.nameVi} · {device.powerWatts}W</p>
                <p className="text-xs mt-1"><span className={`px-1.5 py-0.5 rounded font-medium ${statusBadge(device.status)}`}>{statusLabel(device.status)}</span></p>
              </div>
            )}
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Các Giai Đoạn Hoạt Động</h3>
            <div className="space-y-2 mb-3">
              {segments.map((seg, i) => (
                <div key={i} className="flex items-center gap-2 p-2 bg-gray-50 rounded border border-gray-200">
                  <span className="text-xs text-gray-500 font-medium w-16">Giai đoạn {i + 1}</span>
                  <input type="time" value={seg.start} onChange={e => setSegments(segments.map((s, idx) => idx === i ? { ...s, start: e.target.value } : s))}
                    className="px-2 py-1 border border-gray-300 rounded text-xs bg-white" />
                  <span className="text-xs text-gray-500">→</span>
                  <input type="time" value={seg.end} onChange={e => setSegments(segments.map((s, idx) => idx === i ? { ...s, end: e.target.value } : s))}
                    className="px-2 py-1 border border-gray-300 rounded text-xs bg-white" />
                  <button onClick={() => removeSegment(i)} className="ml-auto text-red-500 hover:bg-red-50 p-1 rounded"><Trash2 size={13} /></button>
                </div>
              ))}
            </div>
            <Btn onClick={addSegment} color="outline" sm><Plus size={12} className="inline mr-1" />Thêm giai đoạn</Btn>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Tự Động Tắt Sau</h3>
            <div className="flex items-center gap-2">
              <input type="number" value={autoOff} onChange={e => setAutoOff(e.target.value)} min="1" max="480"
                className="w-24 px-3 py-2 border border-gray-300 rounded text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400" />
              <span className="text-sm text-gray-600">phút</span>
            </div>
          </div>
          <Btn onClick={() => alert("Đã lưu lịch hoạt động!")} color="blue">💾 Lưu Lịch Hoạt Động</Btn>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-gray-800">Chế Độ Hoạt Động</h3>
            <button onClick={() => setShowModes(s => !s)} className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              {showModes ? "Thu gọn" : "Xem giải thích"} {showModes ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>
          <div className="space-y-2">
            {MODES.map(m => (
              <div key={m.id}>
                <button onClick={() => setMode(m.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${mode === m.id ? "bg-blue-600 border-blue-600 text-white" : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-blue-50 hover:border-blue-300"}`}>
                  <span className="text-base mr-2">{m.icon}</span>
                  <span className="font-medium text-sm">{m.label}</span>
                  {mode === m.id && <CheckCircle size={14} className="inline ml-2" />}
                </button>
                {showModes && (
                  <div className="ml-4 mt-1 mb-1 p-2 bg-blue-50 rounded border border-blue-100 text-xs text-blue-700">{m.desc}</div>
                )}
              </div>
            ))}
          </div>
          {selMode && (
            <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-xs font-bold text-green-700 mb-1">CHẾ ĐỘ ĐANG CHỌN</p>
              <p className="text-sm font-semibold text-green-800">{selMode.icon} {selMode.label}</p>
              <p className="text-xs text-green-700 mt-1">{selMode.desc}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── ADMIN: PAGE 10 — USERS ────────────────────────────────────────────────────

function AdminUsers({ loginHistory }: { loginHistory: LoginRecord[] }) {
  const [refresh, setRefresh] = useState(0);
  const [users, setUsers] = useState(ALL_USERS);
  const [editId, setEditId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newPass, setNewPass] = useState("");
  const admins = users.filter(u => u.role === "admin");
  const regularUsers = users.filter(u => u.role === "user");

  return (
    <div>
      <PageHeader title="Quản Lý Người Dùng" onRefresh={() => setRefresh(r => r + 1)} />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="Tổng tài khoản" value={users.length} color="blue" />
        <StatCard label="Admin" value={admins.length} color="red" />
        <StatCard label="Người dùng" value={regularUsers.length} color="green" />
        <StatCard label="Đang online" value={loginHistory.filter(l => !l.logoutTime).length} color="yellow" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="font-semibold text-red-700 mb-3 flex items-center gap-2"><Shield size={15} /> Quản Trị Viên ({admins.length})</h3>
          <div className="space-y-2 mb-3">
            {admins.map(u => (
              <div key={u.id} className="p-2 bg-red-50 rounded border border-red-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{u.displayName}</p>
                    <p className="text-xs text-gray-500">@{u.username}</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => { setEditId(u.id); setNewName(u.displayName); setNewPass(""); }} className="p-1 text-blue-600 hover:bg-blue-50 rounded"><Edit2 size={13} /></button>
                    <button onClick={() => setUsers(users.filter(x => x.id !== u.id))} className="p-1 text-red-500 hover:bg-red-50 rounded"><Trash2 size={13} /></button>
                  </div>
                </div>
                {editId === u.id && (
                  <div className="mt-2 space-y-1.5">
                    <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Tên hiển thị" className="w-full px-2 py-1 text-xs border rounded bg-white" />
                    <input type="password" value={newPass} onChange={e => setNewPass(e.target.value)} placeholder="Mật khẩu mới" className="w-full px-2 py-1 text-xs border rounded bg-white" />
                    <div className="flex gap-1">
                      <Btn sm color="blue" onClick={() => { setUsers(users.map(x => x.id === u.id ? { ...x, displayName: newName || x.displayName, password: newPass || x.password } : x)); setEditId(null); }}>Lưu</Btn>
                      <Btn sm color="gray" onClick={() => setEditId(null)}>Hủy</Btn>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
          <Btn sm color="red" onClick={() => { const id = "u" + Date.now(); setUsers([...users, { id, username: "admin" + id.slice(-3), password: "pass123", role: "admin", displayName: "Admin Mới" }]); }}>
            <Plus size={12} className="inline mr-1" />Thêm Admin
          </Btn>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="font-semibold text-green-700 mb-3 flex items-center gap-2"><Users size={15} /> Người Dùng ({regularUsers.length})</h3>
          <div className="space-y-2 mb-3">
            {regularUsers.map(u => (
              <div key={u.id} className="p-2 bg-green-50 rounded border border-green-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{u.displayName}</p>
                    <p className="text-xs text-gray-500">@{u.username}</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => { setEditId(u.id + "u"); setNewName(u.displayName); setNewPass(""); }} className="p-1 text-blue-600 hover:bg-blue-50 rounded"><Edit2 size={13} /></button>
                    <button onClick={() => setUsers(users.filter(x => x.id !== u.id))} className="p-1 text-red-500 hover:bg-red-50 rounded"><Trash2 size={13} /></button>
                  </div>
                </div>
                {editId === u.id + "u" && (
                  <div className="mt-2 space-y-1.5">
                    <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Tên hiển thị" className="w-full px-2 py-1 text-xs border rounded bg-white" />
                    <input type="password" value={newPass} onChange={e => setNewPass(e.target.value)} placeholder="Mật khẩu mới" className="w-full px-2 py-1 text-xs border rounded bg-white" />
                    <div className="flex gap-1">
                      <Btn sm color="blue" onClick={() => { setUsers(users.map(x => x.id === u.id ? { ...x, displayName: newName || x.displayName, password: newPass || x.password } : x)); setEditId(null); }}>Lưu</Btn>
                      <Btn sm color="gray" onClick={() => setEditId(null)}>Hủy</Btn>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
          <Btn sm color="green" onClick={() => { const id = "u" + Date.now(); setUsers([...users, { id, username: "user" + id.slice(-3), password: "pass123", role: "user", displayName: "Người Dùng Mới" }]); }}>
            <Plus size={12} className="inline mr-1" />Thêm Người Dùng
          </Btn>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><Activity size={15} className="text-blue-600" /> Lịch Sử Đăng Nhập</h3>
          <div className="space-y-1.5 max-h-80 overflow-y-auto">
            {loginHistory.map((l, i) => (
              <div key={i} className={`p-2 rounded border text-xs ${!l.logoutTime ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"}`}>
                <div className="flex items-center justify-between mb-0.5">
                  <span className="font-semibold text-gray-800">@{l.username}</span>
                  <Badge color={l.role === "admin" ? "red" : "blue"}>{l.role === "admin" ? "Admin" : "User"}</Badge>
                </div>
                <p className="text-gray-500">🔑 {l.loginTime}</p>
                {l.logoutTime ? <p className="text-gray-500">🚪 {l.logoutTime}</p> : <p className="text-green-600 font-medium">🟢 Đang online</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── ADMIN: PAGE 11 — POWER ────────────────────────────────────────────────────

function PowerPage({ isAdmin = true }: { isAdmin?: boolean }) {
  const [refresh, setRefresh] = useState(0);
  const [tab, setTab] = useState<"day" | "week" | "month">("day");
  const totalDay = POWER_DAILY.reduce((s, d) => s + d.kwh, 0).toFixed(1);
  const totalMonth = POWER_MONTHLY.reduce((s, d) => s + d.curr, 0).toFixed(0);
  const prevMonth = POWER_MONTHLY.reduce((s, d) => s + d.prev, 0).toFixed(0);
  const tier1 = Math.min(+totalMonth, 50) * 1.89;
  const tier2 = Math.max(0, Math.min(+totalMonth - 50, 50)) * 1.99;
  const tier3 = Math.max(0, Math.min(+totalMonth - 100, 100)) * 2.79;
  const tier4 = Math.max(0, +totalMonth - 200) * 3.15;
  const totalCost = (tier1 + tier2 + tier3 + tier4).toFixed(0);

  return (
    <div>
      <PageHeader title={isAdmin ? "Tổng Hợp Điện Tiêu Thụ" : "Báo Cáo Điện Tiêu Thụ"} onRefresh={() => setRefresh(r => r + 1)}>
        {isAdmin && (
          <button onClick={() => alert("Đang xuất PDF... (chức năng demo)")}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 rounded hover:bg-gray-50 text-sm font-medium transition-colors">
            <Download size={14} />Xuất PDF
          </button>
        )}
      </PageHeader>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="Hôm nay" value={`${totalDay} kWh`} color="blue" />
        <StatCard label="Tháng này" value={`${totalMonth} kWh`} color="yellow" />
        <StatCard label="Tháng trước" value={`${prevMonth} kWh`} sub={+totalMonth > +prevMonth ? "▲ Tăng hơn" : "▼ Giảm hơn"} color={+totalMonth > +prevMonth ? "red" : "green"} />
        <StatCard label="Ước tính tiền điện" value={`${Number(totalCost).toLocaleString("vi-VN")}k₫`} color="gray" />
      </div>
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-5">
        <div className="flex items-center gap-2 mb-4">
          {(["day", "week", "month"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${tab === t ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              {t === "day" ? "Trong ngày" : t === "week" ? "Trong tuần" : "Trong tháng"}
            </button>
          ))}
        </div>
        <ResponsiveContainer width="100%" height={240}>
          {tab === "day" ? (
            <AreaChart data={POWER_DAILY}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="t" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} unit=" kWh" />
              <Tooltip formatter={(v: number) => [`${v} kWh`, "Tiêu thụ"]} />
              <Area type="monotone" dataKey="kwh" stroke="#1d4ed8" fill="#dbeafe" strokeWidth={2} />
            </AreaChart>
          ) : tab === "week" ? (
            <BarChart data={POWER_WEEKLY}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="d" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} unit=" kWh" />
              <Tooltip formatter={(v: number) => [`${v} kWh`, "Tiêu thụ"]} />
              <Bar dataKey="kwh" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
            </BarChart>
          ) : (
            <LineChart data={POWER_MONTHLY}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="d" tick={{ fontSize: 9 }} interval={4} />
              <YAxis tick={{ fontSize: 11 }} unit=" kWh" />
              <Tooltip formatter={(v: number) => [`${v} kWh`]} />
              <Legend />
              <Line type="monotone" dataKey="curr" stroke="#1d4ed8" strokeWidth={2} dot={false} name="Tháng này" />
              <Line type="monotone" dataKey="prev" stroke="#9ca3af" strokeWidth={2} dot={false} strokeDasharray="5 5" name="Tháng trước" />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      {isAdmin && (
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><Zap size={15} className="text-yellow-500" /> Bậc Tính Tiền Điện (EVN 2026)</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              { label: "Bậc 1: 0 – 50 kWh", rate: "1.893đ/kWh", amount: tier1.toFixed(0), color: "green" },
              { label: "Bậc 2: 51 – 100 kWh", rate: "1.993đ/kWh", amount: tier2.toFixed(0), color: "green" },
              { label: "Bậc 3: 101 – 200 kWh", rate: "2.793đ/kWh", amount: tier3.toFixed(0), color: "yellow" },
              { label: "Bậc 4: Trên 200 kWh", rate: "3.154đ/kWh", amount: tier4.toFixed(0), color: "red" },
            ].map((b, i) => (
              <div key={i} className={`p-3 rounded-lg border ${b.color === "green" ? "bg-green-50 border-green-200" : b.color === "yellow" ? "bg-yellow-50 border-yellow-200" : "bg-red-50 border-red-200"}`}>
                <p className="text-xs font-bold text-gray-700">{b.label}</p>
                <p className="text-xs text-gray-500">{b.rate}</p>
                <p className="text-sm font-bold text-gray-900 mt-1">{Number(b.amount).toLocaleString("vi-VN")}đ</p>
              </div>
            ))}
          </div>
          <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between">
            <p className="text-sm font-semibold text-blue-800">Tổng ước tính tháng này:</p>
            <p className="text-xl font-bold text-blue-700">{Number(totalCost).toLocaleString("vi-VN")}k₫</p>
          </div>
          <p className="text-xs text-gray-400 mt-2">* Chưa bao gồm VAT 8%. Giá điện theo bảng giá EVN hiện hành.</p>
        </div>
      )}
    </div>
  );
}

// ── USER: PAGE 13 — OVERVIEW (reuses same structure, restricted) ───────────────

function UserOverview({ rooms, devices, currentUser }: { rooms: Room[]; devices: Device[]; currentUser: UserAccount }) {
  const [refresh, setRefresh] = useState(0);
  const running = devices.filter(d => d.status === "on");
  const errored = devices.filter(d => d.status === "error");

  return (
    <div>
      <PageHeader title="Tổng Quan Hệ Thống" onRefresh={() => setRefresh(r => r + 1)} />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="Tổng thiết bị" value={devices.length} color="blue" />
        <StatCard label="Đang chạy" value={running.length} color="yellow" />
        <StatCard label="Có lỗi" value={errored.length} color="red" />
        <StatCard label="Phòng có người" value={rooms.filter(r => r.hasCamera && r.occupied).length} sub="(có camera)" color="green" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Thiết Bị Đang Chạy</h3>
          {running.length === 0 ? <p className="text-sm text-gray-400">Không có thiết bị nào đang chạy</p> : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {running.map(d => {
                const room = rooms.find(r => r.id === d.roomId);
                return (
                  <div key={d.id} className="flex items-center gap-2 p-2.5 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <span className="text-xl">{DEVICE_ICON[d.type]}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800">{d.name}</p>
                      <p className="text-xs text-gray-500">{room?.nameVi}</p>
                    </div>
                    <div className="text-right">
                      {d.temperature && <p className="text-xs font-mono text-blue-600">{d.temperature}°C</p>}
                      {d.timeRemaining && <p className="text-xs text-gray-500">{d.timeRemaining}p</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Tình Trạng Phòng</h3>
          <div className="space-y-1.5">
            {rooms.map(r => {
              const rDevs = devices.filter(d => d.roomId === r.id);
              const rOn = rDevs.filter(d => d.status === "on").length;
              return (
                <div key={r.id} className={`flex items-center gap-2 p-2 rounded border ${r.occupied ? "bg-blue-50 border-blue-200" : "bg-gray-50 border-gray-200"}`}>
                  <span className="text-sm flex-1 font-medium text-gray-700">{r.nameVi}</span>
                  <span className="text-xs text-gray-400">Lầu {r.floor}</span>
                  {r.hasCamera ? (
                    <Badge color={r.occupied ? "blue" : "gray"}>{r.occupied ? "Có người" : "Trống"}</Badge>
                  ) : (
                    <Badge color="gray">Không có camera</Badge>
                  )}
                  {rOn > 0 && <Badge color="yellow">{rOn} đang chạy</Badge>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── USER: PAGE 14 — ROOM CONTROL ──────────────────────────────────────────────

function UserRooms({ rooms, devices, setDevices }: { rooms: Room[]; devices: Device[]; setDevices: (d: Device[]) => void }) {
  const [selRoom, setSelRoom] = useState(rooms[0]?.id || "");
  const [refresh, setRefresh] = useState(0);
  const room = rooms.find(r => r.id === selRoom);
  const roomDevices = devices.filter(d => d.roomId === selRoom);

  function toggle(id: string) {
    setDevices(devices.map(d => d.id === id ? { ...d, status: d.status === "on" ? "off" : "on", timeRemaining: d.status === "off" ? 60 : undefined } : d));
  }
  function setTemp(id: string, temp: number) { setDevices(devices.map(d => d.id === id ? { ...d, temperature: temp } : d)); }
  function setFridgeLevel(id: string, level: number) { setDevices(devices.map(d => d.id === id ? { ...d, fridgeLevel: level } : d)); }
  function setTimer(id: string, mins: number) { setDevices(devices.map(d => d.id === id ? { ...d, timeRemaining: mins } : d)); }

  return (
    <div>
      <PageHeader title="Điều Khiển Thiết Bị" onRefresh={() => setRefresh(r => r + 1)} />
      <div className="flex flex-wrap gap-2 mb-4">
        {rooms.map(r => (
          <button key={r.id} onClick={() => setSelRoom(r.id)}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-colors border ${selRoom === r.id ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-700 border-gray-300 hover:bg-blue-50 hover:border-blue-300"}`}>
            {r.nameVi} <span className="text-xs opacity-70">(L{r.floor})</span>
          </button>
        ))}
      </div>
      {room && (
        <div>
          <div className="flex items-center gap-3 mb-4 p-3 bg-white rounded-lg border border-gray-200">
            <div>
              <h3 className="font-bold text-gray-900">{room.nameVi}</h3>
              <p className="text-xs text-gray-500">Lầu {room.floor} · {roomDevices.length} thiết bị · {roomDevices.filter(d => d.status === "on").length} đang chạy</p>
            </div>
            <div className="ml-auto flex gap-2">
              {room.hasCamera && <Badge color="blue">📷 Camera</Badge>}
              <Badge color={room.occupied ? "blue" : "gray"}>{room.occupied ? "Có người" : "Trống"}</Badge>
            </div>
          </div>
          {roomDevices.length === 0 ? <p className="text-sm text-gray-400 bg-white rounded-lg border border-gray-200 p-8 text-center">Không có thiết bị nào trong phòng này</p> : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {roomDevices.map(d => (
                <div key={d.id} className={`bg-white rounded-xl border-2 p-4 transition-all ${d.status === "on" ? "border-yellow-400 shadow-md shadow-yellow-100" : d.status === "error" ? "border-red-400 shadow-md shadow-red-50" : d.status === "unknown" ? "border-gray-300" : "border-gray-200"}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{DEVICE_ICON[d.type]}</span>
                      <div>
                        <p className="text-sm font-bold text-gray-900 leading-tight">{d.name}</p>
                        <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${statusBadge(d.status)}`}>{statusLabel(d.status)}</span>
                      </div>
                    </div>
                    {d.status !== "error" && d.status !== "unknown" && (
                      <button onClick={() => toggle(d.id)}
                        className={`w-10 h-6 rounded-full transition-all relative flex-shrink-0 ${d.status === "on" ? "bg-yellow-400" : "bg-gray-300"}`}>
                        <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all ${d.status === "on" ? "left-4" : "left-0.5"}`} />
                      </button>
                    )}
                  </div>
                  {/* AC controls */}
                  {d.type === "ac" && d.status === "on" && (
                    <div className="mt-2 pt-2 border-t border-gray-100">
                      <p className="text-xs text-gray-500 mb-1.5">Nhiệt độ: <span className="font-bold text-blue-700">{d.temperature}°C</span></p>
                      <div className="flex items-center gap-2">
                        <button onClick={() => setTemp(d.id, Math.max(16, (d.temperature || 24) - 1))} className="w-7 h-7 rounded bg-blue-100 text-blue-700 font-bold text-sm hover:bg-blue-200 transition-colors">−</button>
                        <div className="flex-1 bg-gray-100 rounded-full h-2">
                          <div className="bg-blue-500 h-2 rounded-full transition-all" style={{ width: `${((d.temperature || 24) - 16) / (30 - 16) * 100}%` }} />
                        </div>
                        <button onClick={() => setTemp(d.id, Math.min(30, (d.temperature || 24) + 1))} className="w-7 h-7 rounded bg-red-100 text-red-700 font-bold text-sm hover:bg-red-200 transition-colors">+</button>
                      </div>
                    </div>
                  )}
                  {/* Fridge controls */}
                  {d.type === "fridge" && (
                    <div className="mt-2 pt-2 border-t border-gray-100">
                      <p className="text-xs text-gray-500 mb-1.5">Mức lạnh: <span className="font-bold text-blue-700">{d.fridgeLevel}/5</span> · Chế độ: <span className="font-bold">{d.fridgeMode === "cold" ? "Lạnh" : "Đông"}</span></p>
                      <div className="flex gap-1 mb-2">
                        {[1, 2, 3, 4, 5].map(lvl => (
                          <button key={lvl} onClick={() => setFridgeLevel(d.id, lvl)}
                            className={`flex-1 h-4 rounded transition-colors ${lvl <= (d.fridgeLevel || 3) ? "bg-blue-500" : "bg-gray-200"}`} />
                        ))}
                      </div>
                      <div className="flex gap-1">
                        {(["cold", "freeze"] as const).map(m => (
                          <button key={m} onClick={() => setDevices(devices.map(x => x.id === d.id ? { ...x, fridgeMode: m } : x))}
                            className={`flex-1 text-xs py-1 rounded font-medium transition-colors ${d.fridgeMode === m ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                            {m === "cold" ? "❄ Lạnh" : "🧊 Đông"}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {/* TV controls */}
                  {d.type === "tv" && d.status === "on" && (
                    <div className="mt-2 pt-2 border-t border-gray-100">
                      <div className="flex gap-2 justify-center">
                        {["◀◀", "❚❚", "▶▶", "🔇", "🔊"].map(ctrl => (
                          <button key={ctrl} className="w-8 h-8 bg-gray-100 hover:bg-gray-200 rounded text-sm transition-colors">{ctrl}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {/* Timer */}
                  {d.status === "on" && d.type !== "camera" && (
                    <div className="mt-2 pt-2 border-t border-gray-100">
                      <p className="text-xs text-gray-500 mb-1">Hẹn giờ tắt</p>
                      <div className="flex gap-1.5">
                        {[30, 60, 120].map(m => (
                          <button key={m} onClick={() => setTimer(d.id, m)}
                            className={`flex-1 text-xs py-1 rounded transition-colors ${d.timeRemaining === m ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                            {m}p
                          </button>
                        ))}
                      </div>
                      {d.timeRemaining && <p className="text-xs text-gray-400 mt-1 text-center">⏱ Còn {d.timeRemaining} phút</p>}
                    </div>
                  )}
                  <div className="mt-2 text-xs text-gray-400">⚡ {d.powerWatts}W</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}


// ── MAIN APP ──────────────────────────────────────────────────────────────────

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [lastUsername, setLastUsername] = useState<string>("");
  const [page, setPage] = useState<Page>("login");
  const [rooms, setRooms] = useState<Room[]>(INITIAL_ROOMS);
  const [devices, setDevices] = useState<Device[]>(INITIAL_DEVICES);
  const [logs, setLogs] = useState<LogEntry[]>(INITIAL_LOGS);
  const [errors, setErrors] = useState<ErrorReport[]>(INITIAL_ERRORS);
  const savedUsername = typeof window !== "undefined" ? localStorage.getItem("sh_saved_user") || "" : "";

  function handleLogin(user: UserAccount | null, username: string) {
    setLastUsername(username);
    if (user) {
      setCurrentUser(user);
      setPage("login-success");
    } else {
      setPage("login-failed");
    }
  }

  function handleLoginSuccess() {
    if (!currentUser) return;
    setPage(currentUser.role === "admin" ? "admin-overview" : "user-overview");
  }

  function handleLogout() {
    setCurrentUser(null);
    setPage("login");
  }

  function toggleDevice(id: string) {
    setDevices(prev => prev.map(d => d.id === id
      ? { ...d, status: d.status === "on" ? "off" : "on", timeRemaining: d.status === "off" ? 60 : undefined, runBy: currentUser?.username }
      : d));
    if (currentUser) {
      const d = devices.find(x => x.id === id);
      const room = rooms.find(r => r.id === d?.roomId);
      if (d && room) {
        const newLog: LogEntry = { id: "l" + Date.now(), deviceName: d.name, roomName: room.nameVi, action: d.status === "on" ? "off" : "on", by: currentUser.username, time: new Date().toLocaleString("vi-VN").slice(0, 14) };
        setLogs(prev => [newLog, ...prev]);
      }
    }
  }

  // Auth pages — no layout wrapper
  if (page === "login") return <LoginPage onLogin={handleLogin} onForgot={() => setPage("reset-password")} onRegister={() => setPage("register")} savedUsername={savedUsername} />;
  if (page === "register") return <RegisterPage onBack={() => setPage("login")} />;
  if (page === "login-failed") return <LoginFailedPage username={lastUsername} onRetry={() => setPage("login")} />;
  if (page === "reset-password") return <ResetPasswordPage onBack={() => setPage("login")} />;
  if (page === "login-success" && currentUser) return <LoginSuccessPage user={currentUser} onContinue={handleLoginSuccess} />;

  // Authenticated pages
  if (!currentUser) { setPage("login"); return null; }

  const layoutProps = { currentPage: page, onNavigate: setPage, role: currentUser.role, displayName: currentUser.displayName, onLogout: handleLogout };

  if (currentUser.role === "admin") {
    return (
      <AppLayout {...layoutProps}>
        {page === "admin-overview" && <AdminOverview rooms={rooms} devices={devices} />}
        {page === "admin-rooms" && <AdminRooms rooms={rooms} devices={devices} onToggle={toggleDevice} />}
        {page === "admin-manage" && <AdminManage rooms={rooms} setRooms={setRooms} devices={devices} setDevices={setDevices} />}
        {page === "admin-log" && <AdminLog logs={logs} />}
        {page === "admin-schedule" && <AdminSchedule rooms={rooms} devices={devices} />}
        {page === "admin-users" && <AdminUsers loginHistory={LOGIN_HISTORY} />}

        {page === "admin-power" && <PowerPage isAdmin={true} />}
      </AppLayout>
    );
  }

  return (
    <AppLayout {...layoutProps}>
      {page === "user-overview" && <UserOverview rooms={rooms} devices={devices} currentUser={currentUser} />}
      {page === "user-rooms" && <UserRooms rooms={rooms} devices={devices} setDevices={setDevices} />}

      {page === "user-power" && <PowerPage isAdmin={false} />}
    </AppLayout>
  );
}
