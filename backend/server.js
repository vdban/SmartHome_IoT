require('dotenv').config();
const admin = require('firebase-admin');
const serviceAccount = require("./serviceAccountKey.json");
const mqtt = require('mqtt');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: "https://smarthome-iot-a2465-default-rtdb.firebaseio.com"
});

const db = admin.firestore();
const rtdb = admin.database();
console.log("🚀 Firebase Admin & Realtime Database đã sẵn sàng!");

// --- CẤU HÌNH ADAFRUIT IO MQTT CENTRAL ---
const AIO_USERNAME = process.env.AIO_USERNAME || "vuducbinhan08052005";
const AIO_KEY = process.env.AIO_KEY || "YOUR_ADAFRUIT_IO_KEY";
const FEED_CONTROL = "pomodoro-control";

const mqttClient = mqtt.connect("mqtts://io.adafruit.com", {
  username: AIO_USERNAME,
  password: AIO_KEY,
  port: 8883
});

mqttClient.on('connect', () => {
  console.log("🟢 Đã kết nối tới Adafruit IO MQTT Broker thành công!");
  // Đăng ký các feeds cảm biến và điều khiển thực tế từ ESP32 / Adafruit IO
  mqttClient.subscribe(`${AIO_USERNAME}/feeds/bbc-temp`);
  mqttClient.subscribe(`${AIO_USERNAME}/feeds/bbc-humi`);
  mqttClient.subscribe(`${AIO_USERNAME}/feeds/bbc-light`);
  mqttClient.subscribe(`${AIO_USERNAME}/feeds/bbc-led`);
});

mqttClient.on('message', async (topic, message) => {
  const payload = message.toString().trim();
  console.log(`📩 Nhận tin nhắn từ MQTT [${topic}]: ${payload}`);

  try {
    const sensorRef = db.collection('sensor_data').doc('current');
    
    if (topic.endsWith('bbc-temp')) {
      const value = parseInt(payload);
      if (isNaN(value)) return;
      await sensorRef.set({
        temperature: value,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      console.log(`🌡️  Cập nhật nhiệt độ thực tế vào Firestore: ${value}°C`);
    } else if (topic.endsWith('bbc-humi')) {
      const value = parseInt(payload);
      if (isNaN(value)) return;
      await sensorRef.set({
        humidity: value,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      console.log(`💧 Cập nhật độ ẩm thực tế vào Firestore: ${value}%`);
    } else if (topic.endsWith('bbc-light')) {
      const value = parseInt(payload);
      if (isNaN(value)) return;
      await sensorRef.set({
        light: value,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      console.log(`💡 Cập nhật độ sáng thực tế vào Firestore: ${value}%`);
    } else if (topic.endsWith('bbc-led')) {
      const statusStr = payload === '1' ? 'on' : 'off';
      
      // Kiểm tra trạng thái gần nhất để tránh lặp vô hạn
      const lastCmdSnap = await db.collection('light_commands')
        .orderBy('timestamp', 'desc')
        .limit(1)
        .get();
        
      let lastStatus = null;
      if (!lastCmdSnap.empty) {
        lastStatus = lastCmdSnap.docs[0].data().status;
      }
      
      if (lastStatus !== statusStr) {
        await db.collection('light_commands').add({
          status: statusStr,
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          note: "Synced from Adafruit IO"
        });
        console.log(`💡 Đồng bộ trạng thái Đèn từ Adafruit IO: ${statusStr.toUpperCase()}`);
      }
    }
  } catch (err) {
    console.error("❌ Lỗi khi lưu tin nhắn MQTT vào Firestore:", err);
  }
});

mqttClient.on('error', (err) => {
  console.error("❌ Lỗi kết nối Adafruit IO MQTT:", err);
});


// --- CẤU HÌNH MẶC ĐỊNH ---
let currentSettings = {
  fanMode: 'manual',
  tempThreshold: 30,
  lightMode: 'manual',
  lightSchedule: { on: "18:00", off: "06:00" }
};

// --- KHỞI TẠO CÁC DOCUMENT MẶC ĐỊNH ---
const initDatabase = async () => {
  // Init Pomodoro
  const pomoRef = db.collection('settings').doc('pomodoro');
  const pomoDoc = await pomoRef.get();
  if (!pomoDoc.exists) {
    await pomoRef.set({ isRunning: false, endTime: null, type: 'focus', duration: 25 });
    console.log("📝 Đã khởi tạo cấu hình Pomodoro trên Firebase");
  }

  //Init Security Door 
  const doorRef = db.collection('security').doc('door');
  const doorDoc = await doorRef.get();
  if (!doorDoc.exists) {
    await doorRef.set({ 
      status: 'closed', 
      lastChanged: admin.firestore.FieldValue.serverTimestamp() 
    });
    console.log("📝 Đã khởi tạo cấu hình Security Door trên Firebase");
  }
};
initDatabase();

// --- LẮNG NGHE CẤU HÌNH HỆ THỐNG (DEVICES) ---
db.collection('settings').doc('devices').onSnapshot(doc => {
  if (doc.exists) {
    currentSettings = doc.data();
    console.log("⚙️ Đã cập nhật cấu hình thiết bị (Fan/Light)");
  }
}, err => console.error("Lỗi nghe settings:", err));

// --- LẮNG NGHE POMODORO ---
let lastPomoSignal = null;
db.collection('settings').doc('pomodoro').onSnapshot(doc => {
  if (doc.exists) {
    const data = doc.data();
    console.log("🔥 [onSnapshot Pomodoro] data:", JSON.stringify(data), "Date.now():", Date.now(), "endTime - Date.now():", data.endTime ? data.endTime - Date.now() : 'N/A');
    let currentSignal = 2; 

    if (data.isRunning && data.endTime && (data.endTime - Date.now() > 0)) {
      currentSignal = (data.type === 'focus') ? 1 : 0;
    }

    if (currentSignal !== lastPomoSignal) {
      console.log(`📡 [IoT POMODORO] Gửi tín hiệu mới: ${currentSignal}`);
      lastPomoSignal = currentSignal;

      // 1. Đồng bộ lên Firebase Realtime Database để ESP32 (IoT_Lab.cpp) nhận lệnh
      try {
        const rtdbRef = rtdb.ref('yolo_home/actuators');
        if (currentSignal === 1 || currentSignal === 0) {
          rtdbRef.update({ pomodoroCmd: "start" });
          console.log("📤 [RTDB] Đã gửi pomodoroCmd: 'start'");
        } else {
          rtdbRef.update({ pomodoroCmd: "stop" });
          console.log("📤 [RTDB] Đã gửi pomodoroCmd: 'stop'");
        }
      } catch (rtdbErr) {
        console.error("❌ Lỗi ghi Realtime Database:", rtdbErr);
      }

      // 2. Gửi tín hiệu tới Adafruit IO qua MQTT để Python/IoT_Lab_ESP32 nhận diện
      let payload = "RESET";
      if (currentSignal === 1) {
        payload = `START:${data.duration || 25}`;
      } else if (currentSignal === 0) {
        payload = `START:${data.duration || 5}`;
      }

      mqttClient.publish(`${AIO_USERNAME}/feeds/${FEED_CONTROL}`, payload, { qos: 1 }, (err) => {
        if (err) {
          console.error("❌ Lỗi gửi tin lên Adafruit IO:", err);
        } else {
          console.log(`📤 Đã gửi payload: ${payload} tới feed ${FEED_CONTROL}`);
        }
      });
    }
  }
}, err => console.error("Lỗi nghe Pomodoro:", err));

// --- LẮNG NGHE LỆNH THIẾT BỊ ---
// Lắng nghe lệnh điều khiển Quạt từ Web
const fanRef = db.collection('fan_commands');
fanRef.onSnapshot((snapshot) => {
  snapshot.docChanges().forEach((change) => {
    if (change.type === 'added') {
      const data = change.doc.data();
      const status = data.status === 'on' ? '1' : '0';
      // Quạt kết nối chân D9 (Thực tế là điều khiển qua logic ESP32)
      // MQTT: bbc-fan (Nếu có, ở đây có thể publish nếu cần thiết cho phần mềm khác, nhưng ESP tự check)
      console.log(`🌬️ [FIREBASE -> MQTT] Lệnh điều khiển Quạt: ${status}`);
    }
  });
});

// Lắng nghe lệnh Yêu cầu đo nhiệt độ ngay lập tức từ Web
const sensorCmdRef = db.collection('sensor_commands');
sensorCmdRef.onSnapshot((snapshot) => {
  snapshot.docChanges().forEach((change) => {
    if (change.type === 'added') {
      const data = change.doc.data();
      if (data.command === 'measure_now') {
        mqttClient.publish(`${AIO_USERNAME}/feeds/bbc-temp-req`, '1');
        console.log('🌡️ [FIREBASE -> MQTT] Yêu cầu ESP32 đo nhiệt độ ngay lập tức!');
      }
    }
  });
});

const listenToCommands = (collectionName, label) => {
  db.collection(collectionName)
    .orderBy('timestamp', 'desc')
    .limit(1)
    .onSnapshot(snapshot => {
      snapshot.docChanges().forEach(change => {
        if (change.type === 'added') {
          const cmd = change.doc.data();
          const mode = collectionName.includes('fan') ? currentSettings.fanMode : currentSettings.lightMode;
          
          console.log(`🌀 [${label} COMMAND] Thực thi: ${cmd.status.toUpperCase()} (${cmd.note || 'Manual'})`);
          
          // Gửi lệnh xuống Adafruit IO MQTT để ESP32 nhận (cả tự động lẫn thủ công)
          if (collectionName.includes('light')) {
            const payload = cmd.status === 'on' ? '1' : '0';
            mqttClient.publish(`${AIO_USERNAME}/feeds/bbc-led`, payload);
            console.log(`📤 [MQTT] Đã gửi lệnh Đèn: ${payload} tới feed bbc-led`);
          } else if (collectionName.includes('fan')) {
            const payload = cmd.status === 'on' ? '1' : '0';
            mqttClient.publish(`${AIO_USERNAME}/feeds/bbc-fan`, payload);
            console.log(`📤 [MQTT] Đã gửi lệnh Quạt: ${payload} tới feed bbc-fan`);
          }
        }
      });
    });
};
listenToCommands('fan_commands', 'FAN');
listenToCommands('light_commands', 'LIGHT');


// --- CÁC HÀM HỖ TRỢ LOGIC ---
const checkSchedule = (nowStr, onTime, offTime) => {
  if (onTime < offTime) return nowStr >= onTime && nowStr < offTime;
  return nowStr >= onTime || nowStr < offTime;
};

// --- LOGIC XỬ LÝ CỬA (SECURITY) ---
let lastDoorStatus = 'closed';
const updateDoorSecurity = async (distance) => {
  // Ngưỡng: > 15cm được coi là cửa mở 
  const currentStatus = distance > 15 ? 'open' : 'closed';

  // Xử lý khi trạng thái thay đổi để tránh spam database
  if (currentStatus !== lastDoorStatus) {
    console.log(`🛡️ [SECURITY] Cảnh báo: Cửa đang ${currentStatus === 'open' ? 'MỞ 🔴' : 'ĐÓNG 🟢'}`);
    
    // Cập nhật trạng thái tức thời để Web hiển thị
    await db.collection('security').doc('door').set({
      status: currentStatus,
      lastChanged: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    // Ghi vào lịch sử sự kiện (Activity Log)
    await db.collection('door_events').add({
      event: currentStatus === 'open' ? 'Cửa bị mở' : 'Cửa đã đóng',
      status: currentStatus,
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });

    lastDoorStatus = currentStatus;
  }
};

let logCounter = 0;
let lastAutoFanStatus = null;
let lastAutoLightStatus = null;
let lastNotifyDoorStatus = 'closed';
let lastNotifyTempStatus = 'normal';

// --- VÒNG LẶP HỆ THỐNG ---
const runSystemLoop = async () => {
  try {
    // 1. LẤY THỜI GIAN CHUẨN VIỆT NAM 
    const now = new Date(new Date().toLocaleString("en-US", {timeZone: "Asia/Ho_Chi_Minh"}));
    const currentTimeStr = now.getHours().toString().padStart(2, '0') + ":" + 
                           now.getMinutes().toString().padStart(2, '0');
    const sessionLogs = []; 

    // 1. ĐỌC DỮ LIỆU THẬT TỪ FIREBASE (Do ESP32 cập nhật lên)
    const sensorSnap = await db.collection('sensor_data').doc('current').get();
    let temp = 25; // Giá trị mặc định nếu chưa có
    let hum = 60;
    if (sensorSnap.exists) {
      const sensorData = sensorSnap.data();
      if (sensorData.temperature !== undefined) temp = sensorData.temperature;
      if (sensorData.humidity !== undefined) hum = sensorData.humidity;
    }

    // 1. GIẢ LẬP DỮ LIỆU CỬA (Vì hệ thống phần cứng không gửi trạng thái cửa)
    // Tạm thời tắt giả lập Nhiệt độ và Độ ẩm vì đã có DHT11 thật từ ESP32 gửi lên
    const doorDistance = Math.random() > 0.8 ? 50 : 5; 
    const currentDoorStatus = doorDistance > 15 ? 'open' : 'closed';

    // 2. LOGIC ĐỒNG BỘ CỬA 
    if (currentDoorStatus !== lastNotifyDoorStatus) {
      const batch = db.batch();
      
      // Tạo bản ghi cho tab Notification
      const notifyRef = db.collection('notifications').doc();
      batch.set(notifyRef, {
        title: currentDoorStatus === 'open' ? 'doorOpened' : 'doorClosed',
        message: currentDoorStatus === 'open' ? 'doorOpenedAt' : 'doorClosedAt',
        type: 'door',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        read: false,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      // Tạo bản ghi cho tab Security (door_events)
      const eventRef = db.collection('door_events').doc();
      batch.set(eventRef, {
        status: currentDoorStatus,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      // Cập nhật trạng thái tức thời cho trang Security 
      const doorDocRef = db.collection('security').doc('door');
      batch.set(doorDocRef, {
        status: currentDoorStatus,
        lastChanged: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      await batch.commit();
      
      sessionLogs.push(`📢 [SECURITY] Cửa vừa chuyển sang trạng thái: ${currentDoorStatus.toUpperCase()}`);
      lastNotifyDoorStatus = currentDoorStatus;
    }

    // 3. LOGIC NHIỆT ĐỘ (Tạm thời vô hiệu hóa phần Auto cảnh báo nhiệt độ ảo, hoặc có thể đọc từ DB ra)
    // Vì nhiệt độ thật được cập nhật qua MQTT ở phần trên, ta sẽ không ghi đè giá trị ngẫu nhiên vào DB nữa.

    // 4. CẬP NHẬT SENSOR DATA
    // Đã xóa phần ghi đè temperature và humidity ảo vào Database để giữ lại giá trị thật từ ESP32.

    // 5. LOGIC AUTO FAN 
    if (currentSettings.fanMode === 'auto') {
      const shouldBeOn = temp > dynamicThreshold;
      const newStatus = shouldBeOn ? 'on' : 'off';
      
      if (newStatus !== lastAutoFanStatus) {
        await db.collection('fan_commands').add({
          status: newStatus,
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          note: `Auto (Threshold: ${dynamicThreshold}°C)`
        });
        lastAutoFanStatus = newStatus;
        sessionLogs.push(`🌀 [AUTO] Quạt ${newStatus.toUpperCase()} do ngưỡng ${dynamicThreshold}°C`);
      }
    }

    // 6. LOGIC AUTO LIGHT (Bổ sung vào vòng lặp)
    if (currentSettings.lightMode === 'auto' && currentSettings.lightSchedule) {
      const { on, off } = currentSettings.lightSchedule;
      const shouldLightOn = checkSchedule(currentTimeStr, on, off);
      const newStatus = shouldLightOn ? 'on' : 'off';

      // Chỉ thực hiện lệnh nếu trạng thái thay đổi để tránh spam Firebase
      if (newStatus !== lastAutoLightStatus) {
        await db.collection('light_commands').add({
          status: newStatus,
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          note: "Auto by Schedule"
        });
        lastAutoLightStatus = newStatus;
        sessionLogs.push(`💡 [AUTO LIGHT] Giờ: ${currentTimeStr} -> Chuyển đèn: ${newStatus.toUpperCase()}`);
      }
    }
    
    // --- HIỂN THỊ TERMINAL ---
    console.clear(); 
    console.log("=========================================");
    console.log("   🏠 SMART HOME CENTRAL CONTROLLER      ");
    console.log(`   Time: ${new Date().toLocaleTimeString()}               `);
    console.log("=========================================");
    console.log(`🌡️  TEMP:  ${temp}°C | 💧 HUM: ${hum}%`);
    console.log(`🚪 DOOR:  [ ${currentDoorStatus.toUpperCase()} ]`);
    console.log("-----------------------------------------");
    console.log(`🌀 FAN:   MODE: ${((currentSettings && currentSettings.fanMode) || 'manual').toUpperCase()} | STATUS: ${lastAutoFanStatus || 'OFF'}`);
    console.log(`💡 LIGHT: MODE: ${((currentSettings && currentSettings.lightMode) || 'manual').toUpperCase()} | STATUS: ${lastAutoLightStatus || 'OFF'}`);
    
    if (lastPomoSignal !== null) {
        const pStatus = lastPomoSignal === 1 ? "🔥 FOCUS" : (lastPomoSignal === 0 ? "☕ BREAK" : "💤 IDLE");
        console.log(`⏳ POMO:  ${pStatus}`);
    }
    console.log("=========================================");
    
    // IN CÁC SỰ KIỆN PHÁT SINH TRONG PHIÊN NÀY
    if (sessionLogs.length > 0) {
        console.log("\n📝 [SỰ KIỆN MỚI]:");
        sessionLogs.forEach(log => console.log(log));
    } else {
        console.log("\n🟢 Hệ thống hoạt động bình thường...");
    }

  } catch (error) {
    console.error("❌ Lỗi System Loop:", error);
  }
};

setInterval(runSystemLoop, 20000);
console.log("🌟 Backend Smart Home (Security Door Integrated) đã sẵn sàng!");