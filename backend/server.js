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

// --- CẤU HÌNH AWS IOT CORE MQTT CENTRAL ---
const awsIot = require('aws-iot-device-sdk');
const path = require('path');

const mqttClient = awsIot.device({
  keyPath: path.join(__dirname, 'certs', 'private.pem.key'),
  certPath: path.join(__dirname, 'certs', 'device.pem.crt'),
  caPath: path.join(__dirname, 'certs', 'root-CA.crt'),
  clientId: 'YoloHomeBackend',
  host: 'a13aqcje9en9pq-ats.iot.us-east-1.amazonaws.com'
});

mqttClient.on('connect', () => {
  console.log("🟢 Đã kết nối tới AWS IoT Core MQTT Broker thành công!");
  // Đăng ký các feeds cảm biến và điều khiển thực tế từ ESP32
  mqttClient.subscribe(`device/bbc-temp`);
  mqttClient.subscribe(`device/bbc-humi`);
  mqttClient.subscribe(`device/bbc-light`);
  mqttClient.subscribe(`device/bbc-led`);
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
          note: "Synced from AWS IoT"
        });
        console.log(`💡 Đồng bộ trạng thái Đèn từ AWS IoT: ${statusStr.toUpperCase()}`);
      }
    }
  } catch (err) {
    console.error("❌ Lỗi khi lưu tin nhắn MQTT vào Firestore:", err);
  }
});

mqttClient.on('error', (err) => {
  console.error("❌ Lỗi kết nối AWS IoT MQTT:", err);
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
let lastPomoAction = null;
db.collection('settings').doc('pomodoro').onSnapshot(doc => {
  if (doc.exists) {
    const data = doc.data();
    console.log("🔥 [onSnapshot Pomodoro] data:", JSON.stringify(data), "Date.now():", Date.now());
    
    let currentAction = "RESET";
    if (data.isRunning) {
      if (data.endTime && data.endTime > Date.now()) {
        currentAction = data.type === 'focus' ? "START_FOCUS" : "START_BREAK";
      } else {
        currentAction = "RESET";
      }
    } else {
      if (data.endTime) {
        currentAction = "PAUSE";
      } else {
        currentAction = "RESET";
      }
    }

    if (currentAction !== lastPomoAction) {
      console.log(`📡 [IoT POMODORO] Hành động mới: ${currentAction} (Trước đó: ${lastPomoAction})`);
      
      let payload = "RESET";
      let rtdbCmd = "stop";

      if (currentAction === "START_FOCUS") {
        if (lastPomoAction === "PAUSE") {
          payload = "RESUME";
        } else {
          payload = `START:${data.duration || 25}`;
        }
        rtdbCmd = "start";
      } else if (currentAction === "START_BREAK") {
        if (lastPomoAction === "PAUSE") {
          payload = "RESUME";
        } else {
          payload = `START:${data.duration || 5}`;
        }
        rtdbCmd = "start";
      } else if (currentAction === "PAUSE") {
        payload = "PAUSE";
        rtdbCmd = "pause";
      } else {
        payload = "RESET";
        rtdbCmd = "stop";
      }

      lastPomoAction = currentAction;

      // 1. Đồng bộ lên Firebase Realtime Database
      try {
        const rtdbRef = rtdb.ref('yolo_home/actuators');
        rtdbRef.update({ pomodoroCmd: rtdbCmd });
        console.log(`📤 [RTDB] Đã gửi pomodoroCmd: '${rtdbCmd}'`);
      } catch (rtdbErr) {
        console.error("❌ Lỗi ghi Realtime Database:", rtdbErr);
      }

      // 2. Gửi tín hiệu tới AWS IoT qua MQTT
      mqttClient.publish(`device/pomodoro-control`, payload, { qos: 1 }, (err) => {
        if (err) {
          console.error("❌ Lỗi gửi tin lên AWS IoT:", err);
        } else {
          console.log(`📤 Đã gửi payload: ${payload} tới topic device/pomodoro-control`);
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
        mqttClient.publish(`device/bbc-temp-req`, '1');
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
          
          console.log(`🌀 [${label} COMMAND] Thực thi: ${cmd.status.toUpperCase()} (${cmd.note || 'Manual'})`);
          
          if (collectionName.includes('light')) {
            const payload = cmd.status === 'on' ? '1' : '0';
            mqttClient.publish(`device/bbc-led`, payload);
            console.log(`📤 [MQTT] Đã gửi lệnh Đèn: ${payload} tới topic device/bbc-led`);
          } else if (collectionName.includes('fan')) {
            const payload = cmd.status === 'on' ? '1' : '0';
            mqttClient.publish(`device/bbc-fan`, payload);
            console.log(`📤 [MQTT] Đã gửi lệnh Quạt: ${payload} tới topic device/bbc-fan`);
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
  const currentStatus = distance > 15 ? 'open' : 'closed';

  if (currentStatus !== lastDoorStatus) {
    console.log(`🛡️ [SECURITY] Cảnh báo: Cửa đang ${currentStatus === 'open' ? 'MỞ 🔴' : 'ĐÓNG 🟢'}`);
    
    await db.collection('security').doc('door').set({
      status: currentStatus,
      lastChanged: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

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
    const now = new Date(new Date().toLocaleString("en-US", {timeZone: "Asia/Ho_Chi_Minh"}));
    const currentTimeStr = now.getHours().toString().padStart(2, '0') + ":" + 
                           now.getMinutes().toString().padStart(2, '0');
    const sessionLogs = []; 

    const sensorSnap = await db.collection('sensor_data').doc('current').get();
    let temp = 25; 
    let hum = 60;
    if (sensorSnap.exists) {
      const sensorData = sensorSnap.data();
      if (sensorData.temperature !== undefined) temp = sensorData.temperature;
      if (sensorData.humidity !== undefined) hum = sensorData.humidity;
    }

    const doorDistance = Math.random() > 0.8 ? 50 : 5; 
    const currentDoorStatus = doorDistance > 15 ? 'open' : 'closed';

    if (currentDoorStatus !== lastNotifyDoorStatus) {
      const batch = db.batch();
      
      const notifyRef = db.collection('notifications').doc();
      batch.set(notifyRef, {
        title: currentDoorStatus === 'open' ? 'doorOpened' : 'doorClosed',
        message: currentDoorStatus === 'open' ? 'doorOpenedAt' : 'doorClosedAt',
        type: 'door',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        read: false,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      const eventRef = db.collection('door_events').doc();
      batch.set(eventRef, {
        status: currentDoorStatus,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      const doorDocRef = db.collection('security').doc('door');
      batch.set(doorDocRef, {
        status: currentDoorStatus,
        lastChanged: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      await batch.commit();
      
      sessionLogs.push(`📢 [SECURITY] Cửa vừa chuyển sang trạng thái: ${currentDoorStatus.toUpperCase()}`);
      lastNotifyDoorStatus = currentDoorStatus;
    }

    if (currentSettings.fanMode === 'auto') {
      const dynamicThreshold = currentSettings.tempThreshold || 30;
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

    if (currentSettings.lightMode === 'auto' && currentSettings.lightSchedule) {
      const { on, off } = currentSettings.lightSchedule;
      const shouldLightOn = checkSchedule(currentTimeStr, on, off);
      const newStatus = shouldLightOn ? 'on' : 'off';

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
    console.log(`🚀 API Auth Server đang chạy tại port 5000`);
    console.log("-----------------------------------------");
    console.log(`🌡️  TEMP:  ${temp}°C | 💧 HUM: ${hum}%`);
    console.log(`🚪 DOOR:  [ ${currentDoorStatus.toUpperCase()} ]`);
    console.log(`🌀 FAN:   MODE: ${((currentSettings && currentSettings.fanMode) || 'manual').toUpperCase()} | STATUS: ${lastAutoFanStatus || 'OFF'}`);
    console.log(`💡 LIGHT: MODE: ${((currentSettings && currentSettings.lightMode) || 'manual').toUpperCase()} | STATUS: ${lastAutoLightStatus || 'OFF'}`);
    
    if (typeof lastPomoSignal !== 'undefined' && lastPomoSignal !== null) {
        const pStatus = lastPomoSignal === 1 ? "🔥 FOCUS" : (lastPomoSignal === 0 ? "☕ BREAK" : "💤 IDLE");
        console.log(`⏳ POMO:  ${pStatus}`);
    }
    console.log("=========================================");
    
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

// =========================================================================
// --- TÍCH HỢP EXPRESS API BẢO MẬT: THÊM & XÓA TÀI KHOẢN (FIRESTORE VĨNH VIỄN) ---
// =========================================================================
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const { logToCloudWatch } = require('./logger');

const app = express(); 
app.use(express.json());
app.use(cors());

// --- 1. API ĐĂNG NHẬP ---
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const clientIp = req.ip || req.headers['x-forwarded-for'] || "127.0.0.1";

  try {
    const userSnap = await db.collection('users').doc(username).get();
    
    let user;
    if (userSnap.exists) {
      user = userSnap.data();
    } else if (username === 'admin') {
      user = {
        username: "admin",
        displayName: "Nguyễn Văn Admin",
        role: "admin",
        passwordHash: "$2b$10$wR28MvXb7d7iJ0v71e9UbuHjS1qR69oHh9P3i7hWJ5K.Wn4kE7WJ2" // admin123
      };
    } else {
      await logToCloudWatch({
        event: "LOGIN_FAILED",
        username: username,
        reason: "Tài khoản không tồn tại",
        ip: clientIp,
        timestamp: new Date().toISOString()
      });
      return res.status(400).json({ success: false, message: "Tài khoản hoặc mật khẩu không đúng!" });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      await logToCloudWatch({
        event: "LOGIN_FAILED",
        username: username,
        reason: "Sai mật khẩu",
        ip: clientIp,
        timestamp: new Date().toISOString()
      });
      return res.status(400).json({ success: false, message: "Tài khoản hoặc mật khẩu không đúng!" });
    }

    await logToCloudWatch({
      event: "LOGIN_SUCCESS",
      username: user.username,
      role: user.role,
      ip: clientIp,
      timestamp: new Date().toISOString()
    });

    return res.json({
      success: true,
      user: { username: user.username, displayName: user.displayName, role: user.role }
    });

  } catch (dbError) {
    console.error("❌ Lỗi Firestore khi Login:", dbError);
    return res.status(500).json({ success: false, message: "Lỗi kết nối cơ sở dữ liệu." });
  }
});

// --- 2. API THÊM TÀI KHOẢN MỚI (ADMIN & USER) ---
app.post('/api/users/add', async (req, res) => {
  const { username, password, displayName, role } = req.body;
  const clientIp = req.ip || req.headers['x-forwarded-for'] || "127.0.0.1";

  try {
    if (!username || !password || !displayName || !role) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập đầy đủ thông tin!" });
    }

    const userSnap = await db.collection('users').doc(username).get();
    if (userSnap.exists || username === 'admin') {
      return res.status(400).json({ success: false, message: "Tên tài khoản này đã tồn tại!" });
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    const newUserData = {
      username,
      displayName,
      role: role === 'admin' ? 'admin' : 'user', // Nhận diện nút 'Thêm Admin' hay 'Thêm Người Dùng'
      passwordHash,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };
    
    await db.collection('users').doc(username).set(newUserData);

    await logToCloudWatch({
      event: "USER_CREATED",
      creator: "admin", 
      targetUser: username,
      targetRole: newUserData.role,
      ip: clientIp,
      timestamp: new Date().toISOString()
    });

    console.log(`💾 Đã thêm tài khoản: ${username} [${newUserData.role.toUpperCase()}]`);

    return res.json({ 
      success: true, 
      message: `Đã thêm thành công tài khoản ${newUserData.role === 'admin' ? 'Admin' : 'Người dùng'}!`,
      user: { username: newUserData.username, displayName: newUserData.displayName, role: newUserData.role }
    });

  } catch (error) {
    console.error("❌ Lỗi khi thêm tài khoản vào Firestore:", error);
    return res.status(500).json({ success: false, message: "Lỗi hệ thống cơ sở dữ liệu." });
  }
});

// --- 3. API XÓA TÀI KHOẢN (KHI BẤM ICON THÙNG RÁC TRÊN FIGMA) ---
app.delete('/api/users/delete/:username', async (req, res) => {
  const { username } = req.params;
  const clientIp = req.ip || req.headers['x-forwarded-for'] || "127.0.0.1";

  try {
    if (!username) {
      return res.status(400).json({ success: false, message: "Thiếu tên tài khoản cần xóa!" });
    }

    // Không cho phép xóa tài khoản admin gốc để tránh mất quyền quản trị hệ thống
    if (username === 'admin') {
      return res.status(403).json({ success: false, message: "Không được phép xóa tài khoản Admin gốc!" });
    }

    const userRef = db.collection('users').doc(username);
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      return res.status(404).json({ success: false, message: "Tài khoản không tồn tại trên hệ thống!" });
    }

    const userData = userSnap.data();

    // Thực hiện xóa vĩnh viễn khỏi Firestore
    await userRef.delete();

    // Đẩy log xóa tài khoản lên AWS CloudWatch để giám sát an ninh
    await logToCloudWatch({
      event: "USER_DELETED",
      deletedBy: "admin",
      targetUser: username,
      targetRole: userData.role,
      ip: clientIp,
      timestamp: new Date().toISOString()
    });

    console.log(`🗑️ Đã xóa tài khoản khỏi Firestore: ${username} [${userData.role.toUpperCase()}]`);

    return res.json({
      success: true,
      message: `Đã xóa tài khoản ${userData.role === 'admin' ? 'Admin' : 'Người dùng'} (${username}) thành công!`
    });

  } catch (error) {
    console.error("❌ Lỗi khi xóa tài khoản trên Firestore:", error);
    return res.status(500).json({ success: false, message: "Lỗi hệ thống khi thực hiện xóa." });
  }
});

const API_PORT = process.env.PORT || 5000;
app.listen(API_PORT, () => {
  console.log("🌟 Toàn bộ hệ thống Smart Home và API Auth đám mây đã sẵn sàng hoạt động!");
});
// =========================================================================