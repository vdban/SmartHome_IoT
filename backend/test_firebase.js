const admin = require('firebase-admin');
const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function checkPomoDoc() {
  console.log("=== KIỂM TRA DỮ LIỆU FIREBASE FIRESTORE ===");
  try {
    const pomoRef = db.collection('settings').doc('pomodoro');
    const doc = await pomoRef.get();
    if (doc.exists) {
      console.log("Document settings/pomodoro tồn tại!");
      console.log("Dữ liệu hiện tại:", JSON.stringify(doc.data(), null, 2));
    } else {
      console.log("Document settings/pomodoro KHÔNG tồn tại!");
    }
  } catch (error) {
    console.error("Lỗi truy vấn Firestore:", error);
  }
  process.exit(0);
}

checkPomoDoc();
