/**
 * IoT_Lab_ESP32.ino - Phiên bản C++ (Arduino sketch) chạy trực tiếp trên Yolo
 * UNO (ESP32)
 *
 * Phiên bản này giúp chuyển đổi hoàn toàn mô hình từ "Chạy qua Gateway Python"
 * sang "Chạy trực tiếp độc lập trên ESP32". Yolo UNO sẽ tự kết nối Wi-Fi, kết
 * nối trực tiếp tới Adafruit IO MQTT Broker, tự chạy bộ đếm Pomodoro bằng Class
 * PomodoroTimer C++ và cập nhật màn hình LCD cùng với việc đẩy thông số nhiệt
 * độ lên MQTT.
 */

#include "Adafruit_MQTT.h"
#include "Adafruit_MQTT_Client.h"
#include <LiquidCrystal_I2C.h>
#include <WiFi.h>
#include <Wire.h>

// Nhúng Class Pomodoro C++ dùng chung
#include "pomodoro.h"

// Định nghĩa chân đọc cảm biến ánh sáng LDR
#define PIN_LDR 1
// Định nghĩa chân điều khiển Đèn LED Xanh lá (Kết nối chân D10 / GPIO 21)
#define PIN_GREEN_LED 21

// =========================================================================
// CẤU HÌNH PHƯƠNG THỨC HOẠT ĐỘNG
// Mở comment dòng dưới đây nếu muốn chạy ONLINE (Kết nối Wi-Fi và Adafruit IO
// MQTT) Đóng comment dòng dưới đây nếu muốn chạy OFFLINE (Chạy offline cục bộ
// qua LCD, không cần Wi-Fi)
// =========================================================================
#define USE_WIFI_AND_MQTT

// Các biến cấu hình thời gian Pomodoro toàn cục
int pomoWorkSec = 25 * 60;
int pomoBreakSec = 5 * 60;

// --- KHỞI TẠO MÀN HÌNH LCD 1602 DÙNG RIÊNG CHO SKETCH ---
static LiquidCrystal_I2C lcd(0x27, 16, 2);

void lcdInit() {
  Wire.begin(); // Sử dụng I2C mặc định của Yolo UNO
  lcd.init();
  lcd.backlight();
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print(" Smart Pomodoro ");
  lcd.setCursor(0, 1);
  lcd.print("  Initializing  ");
}

void lcdShowPomodoro(int minLeft, int secLeft, bool isWork) {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print(isWork ? "  FOCUS TIME   " : "  BREAK TIME   ");
  lcd.setCursor(0, 1);
  char buf[17];
  snprintf(buf, sizeof(buf), "     %02d:%02d     ", minLeft, secLeft);
  lcd.print(buf);
}

#include "../secrets.h"

#ifdef USE_WIFI_AND_MQTT
// --- CẤU HÌNH WI-FI ---
#define WLAN_SSID SECRET_WLAN_SSID // Tên Wi-Fi của bạn
#define WLAN_PASS SECRET_WLAN_PASS // Mật khẩu Wi-Fi của bạn

// --- CẤU HÌNH ADAFRUIT IO ---
#define AIO_SERVER "io.adafruit.com"
#define AIO_SERVERPORT 1883 // Cổng MQTT không mã hóa để tối ưu hóa bộ nhớ
#define AIO_USERNAME SECRET_AIO_USERNAME
#define AIO_KEY      SECRET_AIO_KEY // Khóa AIO Key thực tế của bạn

// --- KHỞI TẠO ĐỐI TƯỢNG HỆ THỐNG ---
WiFiClient client;
Adafruit_MQTT_Client mqtt(&client, AIO_SERVER, AIO_SERVERPORT, AIO_USERNAME,
                          AIO_KEY);

// Các Feeds MQTT:
// 1. Nhận lệnh từ Dashboard xuống: pomodoro-control
Adafruit_MQTT_Subscribe pomoControlSub =
    Adafruit_MQTT_Subscribe(&mqtt, AIO_USERNAME "/feeds/pomodoro-control");
// Nhận lệnh bật/tắt đèn từ Dashboard: bbc-led
Adafruit_MQTT_Subscribe lightSub =
    Adafruit_MQTT_Subscribe(&mqtt, AIO_USERNAME "/feeds/bbc-led");
// 2. Gửi trạng thái đếm ngược lên Dashboard: pomodoro-status
Adafruit_MQTT_Publish pomoStatusPub =
    Adafruit_MQTT_Publish(&mqtt, AIO_USERNAME "/feeds/pomodoro-status");
// 3. Gửi nhiệt độ ngẫu nhiên giả lập từ IoT_Lab: bbc-temp
Adafruit_MQTT_Publish tempPub =
    Adafruit_MQTT_Publish(&mqtt, AIO_USERNAME "/feeds/bbc-temp");
// 4. Gửi cường độ ánh sáng từ cảm biến LDR: bbc-light
Adafruit_MQTT_Publish lightPub =
    Adafruit_MQTT_Publish(&mqtt, AIO_USERNAME "/feeds/bbc-light");
#endif

// Biến điều khiển gửi nhiệt độ ngẫu nhiên và LDR
unsigned long lastTempUpdate = 0;
unsigned long lastLdrUpdate = 0;

#ifdef USE_WIFI_AND_MQTT
// Hàm kết nối MQTT Broker
void MQTT_connect();

// Callback của Pomodoro gửi thông báo trạng thái lên Adafruit IO
void publishStatus(const String &statusStr) {
  Serial.println("[MQTT] Gửi trạng thái: " + statusStr);
  pomoStatusPub.publish(statusStr.c_str());
}
#else
// Bỏ qua gửi MQTT khi offline
void publishStatus(const String &statusStr) {
  Serial.println("[POMODORO PUB] " + statusStr);
}
#endif

// Callback của Pomodoro cập nhật LCD phần cứng
void hardwareControl(const String &state, const String &timeStr) {
  int mins = 0, secs = 0;
  int colonIdx = timeStr.indexOf(':');
  if (colonIdx != -1) {
    mins = timeStr.substring(0, colonIdx).toInt();
    secs = timeStr.substring(colonIdx + 1).toInt();
  }
  lcdShowPomodoro(mins, secs, (state == "FOCUS"));
}

void setup() {
  Serial.begin(115200);
  delay(10);

  // Cấu hình chân Đèn LED Xanh lá làm Output
  pinMode(PIN_GREEN_LED, OUTPUT);
  digitalWrite(PIN_GREEN_LED, LOW);

  // 1. Khởi tạo LCD 1602
  lcdInit();

#ifdef USE_WIFI_AND_MQTT
  Serial.println("Đang kết nối Wi-Fi...");

  // 2. Bắt đầu kết nối Wi-Fi
  WiFi.begin(WLAN_SSID, WLAN_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi connected!");
  Serial.print("IP Address: ");
  Serial.println(WiFi.localIP());

  // 3. Subscribe vào các feed điều khiển
  mqtt.subscribe(&pomoControlSub);
  mqtt.subscribe(&lightSub);
#else
  Serial.println("CHẾ ĐỘ OFFLINE: Đã bỏ qua kết nối Wi-Fi & MQTT!");
#endif

  // 4. Khởi tạo lớp đếm giờ Pomodoro
  pomodoroTimer.init(publishStatus, hardwareControl);

  // Đưa LCD về trạng thái chờ ban đầu
  hardwareControl("IDLE", "00:00");
}

void loop() {
#ifdef USE_WIFI_AND_MQTT
  // Đảm bảo kết nối MQTT ổn định
  MQTT_connect();

  // 1. Đọc và xử lý lệnh nhận từ MQTT Broker (non-blocking)
  Adafruit_MQTT_Subscribe *subscription;
  while ((subscription = mqtt.readSubscription(50))) {
    if (subscription == &pomoControlSub) {
      String payload = (char *)pomoControlSub.lastread;
      payload.trim();
      Serial.println("--> Nhận lệnh Pomodoro từ Adafruit IO: " + payload);

      // Xử lý lệnh qua PomodoroTimer
      pomodoroTimer.handleCommand(payload);
    } else if (subscription == &lightSub) {
      String payload = (char *)lightSub.lastread;
      payload.trim();
      Serial.println("--> Nhận lệnh Đèn từ Adafruit IO: " + payload);

      if (payload == "1") {
        digitalWrite(PIN_GREEN_LED, HIGH);
        Serial.println("💡 BAT DEN XANH LA");
      } else if (payload == "0") {
        digitalWrite(PIN_GREEN_LED, LOW);
        Serial.println("💡 TAT DEN XANH LA");
      }
    }
  }
#endif

  // 2. Chạy đếm giờ Pomodoro liên tục
  pomodoroTimer.update();

#ifdef USE_WIFI_AND_MQTT
  // 3. Đẩy nhiệt độ ngẫu nhiên giả lập lên MQTT mỗi 30 giây (non-blocking)
  unsigned long currentMillis = millis();
  if (currentMillis - lastTempUpdate >= 30000) {
    int tempVal = random(20, 40); // Random trong khoảng 20 - 40 độ C
    Serial.printf("Cập nhật bbc-temp: %d\n", tempVal);
    tempPub.publish((int32_t)tempVal);
    lastTempUpdate = currentMillis;
  }

  // 4. Đọc LDR và đẩy lên MQTT mỗi 15 giây (non-blocking)
  if (currentMillis - lastLdrUpdate >= 15000) {
    int ldrRaw = analogRead(PIN_LDR);
    int lightPercent = map(ldrRaw, 0, 4095, 0, 100);
    Serial.printf("LDR Raw: %d | Cuong do sang: %d%%\n", ldrRaw, lightPercent);
    lightPub.publish((int32_t)lightPercent);
    lastLdrUpdate = currentMillis;
  }
#endif

  delay(10); // Sleep nhẹ để ổn định luồng chạy vi điều khiển
}

#ifdef USE_WIFI_AND_MQTT
// Hàm kết nối MQTT và tự động kết nối lại
void MQTT_connect() {
  int8_t ret;
  if (mqtt.connected()) {
    return;
  }

  Serial.print("Connecting to MQTT... ");
  uint8_t retries = 3;
  while ((ret = mqtt.connect()) != 0) {
    Serial.println(mqtt.connectErrorString(ret));
    Serial.println("Thử lại kết nối MQTT sau 5 giây...");
    mqtt.disconnect();
    delay(5000);
    retries--;
    if (retries == 0) {
      Serial.println(
          "Kết nối MQTT thất bại quá nhiều lần! Đang reset ESP32...");
      delay(1000);
      ESP.restart();
    }
  }
  Serial.println("MQTT Connected!");
}
#endif
