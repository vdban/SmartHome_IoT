#include "Adafruit_MQTT.h"
#include "Adafruit_MQTT_Client.h"
#include <LiquidCrystal_I2C.h>
#include <WiFi.h>
#include <Wire.h>

// --- CẤU HÌNH WI-FI ---
// Thay đổi tên và mật khẩu Wi-Fi nhà bạn tại đây
#define WLAN_SSID "H3-411"
#define WLAN_PASS "12345679"

// --- CẤU HÌNH ADAFRUIT IO ---
#define AIO_SERVER "io.adafruit.com"
#define AIO_SERVERPORT                                                         \
  1883 // Cổng MQTT không mã hóa để tối ưu hóa bộ nhớ vi điều khiển
#define AIO_USERNAME "vuducbinhan08052005"
#define AIO_KEY "YOUR_ADAFRUIT_IO_KEY"

// --- KHỞI TẠO ĐỐI TƯỢNG ---
LiquidCrystal_I2C lcd(0x27, 16, 2); // Khởi tạo LCD 1602 với địa chỉ I2C 0x27

// Thiết lập kết nối WiFi Client
WiFiClient client;

// Thiết lập Adafruit MQTT Client
Adafruit_MQTT_Client mqtt(&client, AIO_SERVER, AIO_SERVERPORT, AIO_USERNAME,
                          AIO_KEY);

// Khởi tạo các Feeds:
// 1. Subscribe vào feed "pomodoro-control" để nhận lệnh từ Dashboard
Adafruit_MQTT_Subscribe pomoControlSub =
    Adafruit_MQTT_Subscribe(&mqtt, AIO_USERNAME "/feeds/pomodoro-control");
// 2. Publish vào feed "pomodoro-status" để cập nhật trạng thái đếm ngược lên
// Web
Adafruit_MQTT_Publish pomoStatusPub =
    Adafruit_MQTT_Publish(&mqtt, AIO_USERNAME "/feeds/pomodoro-status");

// --- BIẾN TRẠNG THÁI POMODORO ---
String currentState =
    "IDLE"; // Trạng thái: IDLE, FOCUS, SHORT_BREAK, LONG_BREAK
unsigned long remainingSeconds = 0;
bool timerRunning = false;
unsigned long lastTickMillis = 0;
unsigned long lastStatusPublishMillis = 0;

// Hàm kết nối MQTT Broker
void MQTT_connect();

// Hàm in địa chỉ IP thủ công để tránh lỗi compiler trên các core khác nhau
void printIPAddress(IPAddress ip) {
  lcd.print(String(ip[0]) + "." + String(ip[1]) + "." + String(ip[2]) + "." +
            String(ip[3]));
}

void setup() {
  Serial.begin(115200);
  delay(10);

  // Khởi tạo I2C và màn hình LCD
  Wire.begin();
  lcd.init();
  lcd.backlight();

  // Hiển thị trạng thái khởi động
  lcd.setCursor(0, 0);
  lcd.print("Connecting WiFi");
  Serial.println();
  Serial.print("Connecting to ");
  Serial.println(WLAN_SSID);

  // Bắt đầu kết nối Wi-Fi
  WiFi.begin(WLAN_SSID, WLAN_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
    lcd.setCursor(0, 1);
    lcd.print(".");
  }
  Serial.println();
  Serial.println("WiFi connected!");
  Serial.print("IP address: ");
  Serial.println(WiFi.localIP());

  // Hiển thị IP đã kết nối lên LCD trong 2 giây
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("WiFi Connected!");
  lcd.setCursor(0, 1);
  printIPAddress(WiFi.localIP());
  delay(2000);

  // Đăng ký nhận bản tin từ feed control
  mqtt.subscribe(&pomoControlSub);

  // Trạng thái sẵn sàng
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("   STANDBY   ");
  lcd.setCursor(0, 1);
  lcd.print("Ready to start!");
}

void loop() {
  // Đảm bảo luôn giữ kết nối với MQTT Broker
  MQTT_connect();

  // Đọc các tin nhắn mới từ Adafruit IO MQTT Broker (non-blocking)
  Adafruit_MQTT_Subscribe *subscription;
  while ((subscription = mqtt.readSubscription(50))) {
    if (subscription == &pomoControlSub) {
      String payload = (char *)pomoControlSub.lastread;
      payload.trim();
      Serial.print("-> Nhan tin nhan MQTT: ");
      Serial.println(payload);

      // Xử lý lệnh START (Ví dụ: START:25 hoặc START:5)
      if (payload.startsWith("START")) {
        int colonIdx = payload.indexOf(':');
        int durationMins = 25; // Thời gian mặc định
        if (colonIdx != -1) {
          durationMins = payload.substring(colonIdx + 1).toInt();
        }

        remainingSeconds = durationMins * 60;
        timerRunning = true;
        lastTickMillis = millis();

        // Tự động phân chia trạng thái: Dưới hoặc bằng 5 phút là nghỉ (Break),
        // trên 5 phút là Focus
        if (durationMins <= 5) {
          currentState = "SHORT_BREAK";
          lcd.clear();
          lcd.setCursor(0, 0);
          lcd.print("  SHORT BREAK ");
        } else {
          currentState = "FOCUS";
          lcd.clear();
          lcd.setCursor(0, 0);
          lcd.print("   FOCUSING   ");
        }

        Serial.print("Bat dau Pomodoro: ");
        Serial.print(currentState);
        Serial.print(" trong ");
        Serial.print(durationMins);
        Serial.println(" phut.");
      }
      // Xử lý lệnh RESET
      else if (payload == "RESET") {
        timerRunning = false;
        currentState = "IDLE";
        remainingSeconds = 0;

        lcd.clear();
        lcd.setCursor(0, 0);
        lcd.print("   STANDBY   ");
        lcd.setCursor(0, 1);
        lcd.print("Ready to start!");
        Serial.println("Da reset Pomodoro ve IDLE.");
        pomoStatusPub.publish("IDLE");
      }
    }
  }

  // --- LOGIC ĐẾM NGƯỢC THỜI GIAN LOCALLY ---
  if (timerRunning) {
    unsigned long currentMillis = millis();

    // Mỗi 1 giây (1000ms) trôi qua
    if (currentMillis - lastTickMillis >= 1000) {
      lastTickMillis = currentMillis;

      if (remainingSeconds > 0) {
        remainingSeconds--;

        int mins = remainingSeconds / 60;
        int secs = remainingSeconds % 60;

        // Cập nhật lên LCD 1602
        lcd.setCursor(0, 0);
        if (currentState == "FOCUS") {
          lcd.print("   FOCUSING   ");
        } else if (currentState == "SHORT_BREAK") {
          lcd.print("  SHORT BREAK ");
        } else if (currentState == "LONG_BREAK") {
          lcd.print("  LONG BREAK  ");
        }

        lcd.setCursor(0, 1);
        lcd.print("  Time: ");
        if (mins < 10)
          lcd.print("0");
        lcd.print(mins);
        lcd.print(":");
        if (secs < 10)
          lcd.print("0");
        lcd.print(secs);
        lcd.print("  ");

        // Đồng bộ trạng thái lên feed status mỗi 5 giây
        if (remainingSeconds % 5 == 0) {
          String statusStr = currentState + " - " + (mins < 10 ? "0" : "") +
                             String(mins) + ":" + (secs < 10 ? "0" : "") +
                             String(secs);
          pomoStatusPub.publish(statusStr.c_str());
        }
      }
      // Khi đếm ngược kết thúc
      else {
        timerRunning = false;
        lcd.clear();

        if (currentState == "FOCUS") {
          lcd.setCursor(0, 0);
          lcd.print("   COMPLETED!   ");
          lcd.setCursor(0, 1);
          lcd.print("   Great Job!   ");
          pomoStatusPub.publish("COMPLETED");
        } else {
          lcd.setCursor(0, 0);
          lcd.print("   BREAK OVER   ");
          lcd.setCursor(0, 1);
          lcd.print(" Ready to focus ");
          pomoStatusPub.publish("BREAK OVER");
        }

        currentState = "IDLE";
      }
    }
  }
}

// Hàm xử lý kết nối và tự động kết nối lại MQTT
void MQTT_connect() {
  int8_t ret;

  // Dừng lại nếu đã kết nối
  if (mqtt.connected()) {
    return;
  }

  Serial.print("Connecting to MQTT... ");
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Connecting MQTT");

  uint8_t retries = 3;
  while ((ret = mqtt.connect()) != 0) { // connect() trả về 0 nếu thành công
    Serial.println(mqtt.connectErrorString(ret));
    Serial.println("Retrying MQTT connection in 5 seconds...");
    lcd.setCursor(0, 1);
    lcd.print("Retrying in 5s...");
    mqtt.disconnect();
    delay(5000); // Đợi 5 giây trước khi thử lại
    retries--;
    if (retries == 0) {
      // Nếu thất bại quá 3 lần, reset chip để thử lại toàn bộ
      Serial.println("MQTT connection failed! Restarting ESP...");
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Restarting ESP...");
      delay(2000);
#ifdef ESP32
      ESP.restart();
#endif
    }
  }
  Serial.println("MQTT Connected!");
  lcd.clear();
  lcd.setCursor(0, 0);
  if (timerRunning) {
    if (currentState == "FOCUS")
      lcd.print("   FOCUSING   ");
    else
      lcd.print("  SHORT BREAK ");
  } else {
    lcd.print("   STANDBY   ");
    lcd.setCursor(0, 1);
    lcd.print("Ready to start!");
  }
}
