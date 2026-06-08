/**
 * IoT_Lab.cpp - Trung tâm điều khiển tích hợp hệ thống SmartHome & Pomodoro trên ESP32
 * 
 * File này đóng vai trò là "Bộ não" chính (Main Entry Point) chạy trực tiếp trên vi điều khiển ESP32.
 * Nó kết nối và điều phối nhịp nhàng tất cả các module chức năng trong hệ thống:
 * 1. wifi_setup.h: Kết nối Wi-Fi thông minh qua WiFiManager.
 * 2. sensors.h: Thu thập thông tin từ cảm biến DHT11 (Nhiệt độ/Độ ẩm), LDR (Ánh sáng), LDR Phone Dock và HC-SR04 (Cửa).
 * 3. phone_dock.h: Giám sát điện thoại trên dock trong chu kỳ Pomodoro Work để cảnh báo chống xao nhãng.
 * 4. lcd.h: Hiển thị thông số cảm biến, màn hình đếm ngược Pomodoro hoặc cảnh báo đột nhập.
 * 5. actuators.h: Điều khiển Đèn (Tự động theo lịch hẹn giờ) và Quạt (Tự động theo ngưỡng nhiệt độ).
 * 6. firebase.h: Đồng bộ hai chiều trạng thái thiết bị lên cơ sở dữ liệu Firebase Realtime Database.
 * 7. pomodoro.h: Quản lý đếm ngược các chu kỳ Focus/Nghỉ ngơi.
 */

#include <Arduino.h>
#include "network/wifi_setup.h"
#include "sensors/sensors.h"
#include "actuators/actuators.h"
#include "pomodoro/lcd.h"
#include "phone_dock/phone_dock.h"
#include "network/firebase.h"
#include "pomodoro/pomodoro.h"

// =========================================================================
// CẤU HÌNH PHƯƠNG THỨC HOẠT ĐỘNG
// Mở comment dòng dưới đây nếu muốn chạy ONLINE (Tự kết nối Wi-Fi và đồng bộ Firebase)
// =========================================================================
//#define USE_WIFI_AND_FIREBASE

// --- BIẾN QUẢN LÝ THỜI GIAN (NON-BLOCKING TIMERS) ---
unsigned long lastSensorRead     = 0;
unsigned long lastPhoneDockCheck = 0;
unsigned long lastActuatorCheck  = 0;
unsigned long lastPomoUpdate     = 0;
unsigned long lastFirebasePull   = 0;
unsigned long lastFirebasePush   = 0;
unsigned long lastLcdUpdate      = 0;

// Trạng thái lưu trữ để kiểm soát đổi cảnh báo đột nhập
bool wasDoorOpen = false;

void setup() {
    // 1. Khởi tạo Serial Debug
    Serial.begin(115200);
    delay(1000);
    Serial.println("\n==================================================");
    Serial.println("[MAIN] KHI ĐỒNG HỒ THÔNG MINH SMARTHOME BẮT ĐẦU...");
    Serial.println("==================================================");

    // 2. Khởi tạo màn hình LCD 1602 (Hiển thị trạng thái khởi động)
    lcdInit();

#ifdef USE_WIFI_AND_FIREBASE
    // 3. Kết nối Wi-Fi (Sử dụng cấu hình thông minh WiFiManager)
    Serial.println("[MAIN] Khởi động kết nối Wi-Fi...");
    if (!wifiConnect()) {
        Serial.println("[MAIN] LỖI: Không thể kết nối Wi-Fi. Đang khởi động lại...");
        delay(3000);
        ESP.restart();
    }
    Serial.println("[MAIN] Wi-Fi đã kết nối thành công!");
#else
    Serial.println("[MAIN] CHẾ ĐỘ OFFLINE: Đã bỏ qua kết nối Wi-Fi!");
#endif

    // 4. Khởi tạo phần cứng các cảm biến và cơ cấu chấp hành
    Serial.println("[MAIN] Đang cấu hình các cảm biến...");
    sensorsInit();

    Serial.println("[MAIN] Đang cấu hình các thiết bị cơ cấu...");
    actuatorsInit();

    Serial.println("[MAIN] Khởi tạo hệ thống giám sát Phone Dock...");
    phoneDockInit();

    Serial.println("[MAIN] Khởi tạo bộ đếm Pomodoro...");
    pomodoroInit();

#ifdef USE_WIFI_AND_FIREBASE
    // 5. Đăng nhập ẩn danh vào Firebase và lấy cấu hình ban đầu
    Serial.println("[MAIN] Đang kết nối xác thực vào Firebase...");
    if (firebaseAnonSignIn()) {
        Serial.println("[MAIN] Kết nối Firebase thành công!");
        
        // Tải các cấu hình ngưỡng ban đầu (Ngưỡng nhiệt độ, Giờ tắt/bật đèn, Thời gian pomodoro...)
        firebasePullConfig();
        
        // Lấy lệnh điều khiển các thiết bị ban đầu từ Dashboard
        firebasePullActuators();
        
        // Đồng bộ đẩy trạng thái khởi tạo đầu tiên lên Firebase
        firebasePatchAll();
    } else {
        Serial.println("[MAIN] CẢNH BÁO: Kết nối Firebase thất bại! Chạy ở chế độ Offline.");
    }
#else
    Serial.println("[MAIN] CHẾ ĐỘ OFFLINE: Đã bỏ qua kết nối Firebase!");
#endif

    Serial.println("[MAIN] Hệ thống đã thiết lập và hoạt động sẵn sàng!\n");
    
    // Giữ màn hình khởi động thêm 2 giây để người dùng kịp đọc chữ "SMART POMODORO"
    delay(2000);
}

void loop() {
    unsigned long now = millis();

    // Lắng nghe lệnh từ Serial (Vì đã tắt Wi-Fi, dùng cách này để test Pomodoro)
    if (Serial.available()) {
        String cmd = Serial.readStringUntil('\n');
        cmd.trim();
        if (cmd == "START") {
            Serial.println("[MAIN] Nhận lệnh START từ Serial. Bắt đầu Pomodoro!");
            pomodoroStart();
        } else if (cmd == "STOP") {
            Serial.println("[MAIN] Nhận lệnh STOP từ Serial. Dừng Pomodoro!");
            pomodoroStop();
        }
    }

    // ==========================================
    // 1. THU THẬP DỮ LIỆU CẢM BIẾN (Mỗi 2 giây)
    // ==========================================
    if (now - lastSensorRead >= 2000 || lastSensorRead == 0) {
        readSensors();
        lastSensorRead = now;
    }

    // ==========================================
    // 2. GIÁM SÁT PHONE DOCK CHỐNG XAO NHÃNG (Mỗi 1 giây)
    // ==========================================
    if (now - lastPhoneDockCheck >= 1000 || lastPhoneDockCheck == 0) {
        phoneDockUpdate();
        lastPhoneDockCheck = now;
    }

    // ==========================================
    // 3. ĐIỀU KHIỂN THIẾT BỊ TỰ ĐỘNG (Mỗi 100ms)
    // ==========================================
    if (now - lastActuatorCheck >= 100 || lastActuatorCheck == 0) {
        // Tự động kiểm tra quạt theo nhiệt độ và đèn theo lịch hẹn giờ
        actuatorsStateMachineUpdate(now / 1000);
        lastActuatorCheck = now;
    }

    // ==========================================
    // 4. CẬP NHẬT ĐẾM NGƯỢC POMODORO (Mỗi 1 giây)
    // ==========================================
    if (now - lastPomoUpdate >= 1000 || lastPomoUpdate == 0) {
        pomodoroUpdate();
        lastPomoUpdate = now;
    }

    // ==========================================
    // 5. PHÁT HIỆN ĐỘT NHẬP & BÁO ĐỘNG
    // ==========================================
    if (v_doorOpen) {
        if (!wasDoorOpen) {
            wasDoorOpen = true;
            Serial.println("[SECURITY] CẢNH BÁO ĐỘT NHẬP: Cửa đang mở!");
            
            // 1. Hiển thị ngay lên màn hình LCD
            lcdShowDoorAlert();
            
            // 2. Kích hoạt còi báo động (buzzer)
            setBuzzer(true);
            
#ifdef USE_WIFI_AND_FIREBASE
            // 3. Gửi cảnh báo Gmail thông qua Webhook Firebase
            firebaseSendDoorAlert();
#endif
        }
    } else {
        if (wasDoorOpen) {
            wasDoorOpen = false;
            Serial.println("[SECURITY] Cửa đã đóng an toàn.");
            // Tắt còi báo động đột nhập khi cửa đóng lại
            setBuzzer(false);
        }
    }

    // ==========================================
    // 6. HIỂN THỊ THÔNG TIN LÊN MÀN HÌNH LCD 1602 (Mỗi 1 giây)
    // ==========================================
    if (now - lastLcdUpdate >= 1000 || lastLcdUpdate == 0) {
        if (v_doorOpen) {
            // Ưu tiên 1: Hiển thị cảnh báo đột nhập khẩn cấp
            lcdShowDoorAlert();
        } 
        else if (pomodoroIsWork() || pomoState == POMO_BREAK) {
            // Ưu tiên 2: Hiển thị đếm ngược thời gian Pomodoro (Focus / Break)
            int minLeft, secLeft;
            pomodoroGetTimeLeft(minLeft, secLeft);
            lcdShowPomodoro(minLeft, secLeft, pomodoroIsWork());
        } 
        else {
            // Bình thường: Hiển thị xoay vòng các chỉ số cảm biến (T, H, L, Cửa)
            lcdShowSensors();
        }
        lastLcdUpdate = now;
    }

#ifdef USE_WIFI_AND_FIREBASE
    // ==========================================
    // 7. ĐỒNG BỘ HAI CHIỀU VỚI CLOUD FIREBASE
    // ==========================================
    
    // A. Lấy lệnh điều khiển từ App/Web Dashboard xuống (Mỗi 3 giây)
    if (now - lastFirebasePull >= 3000 || lastFirebasePull == 0) {
        firebasePullActuators();
        
        // Cứ mỗi 15 giây thì kéo lại cấu hình để cập nhật lịch hẹn giờ / ngưỡng mới nếu có thay đổi
        static unsigned long lastConfigPull = 0;
        if (now - lastConfigPull >= 15000 || lastConfigPull == 0) {
            firebasePullConfig();
            lastConfigPull = now;
        }
        
        lastFirebasePull = now;
    }

    // B. Đẩy toàn bộ trạng thái cảm biến và trạng thái thực của thiết bị lên Cloud (Mỗi 10 giây)
    if (now - lastFirebasePush >= 10000 || lastFirebasePush == 0) {
        firebasePatchAll();
        lastFirebasePush = now;
    }
#endif

    // Nghỉ nhẹ 5ms trong mỗi vòng lặp để đảm bảo độ ổn định cho vi điều khiển
    delay(5);
}
