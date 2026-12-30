/* إعدادات Firebase لمشروع yawmak-ahla */
self.YH_CONFIG = {
  apiKey: "AIzaSyDoJPlUKq50NH8eZbTbQ45a1kYs09qfgLE",
  authDomain: "yawmak-ahla.firebaseapp.com",
  projectId: "yawmak-ahla",
  storageBucket: "yawmak-ahla.firebasestorage.app",
  messagingSenderId: "721112268732",
  appId: "1:721112268732:web:bcd5c27c246a1d3fd2f5b9",
  /* إشعارات الخادم المجانية: Cloudflare Worker + Web Push (المفتاح العام آمن للنشر) */
  pushWorkerUrl: "https://youmak-ahla-push.youmak-ahla.workers.dev",
  pushVapidPublicKey: "BMZx9-v3wk_NyBFXfutCd-6RRQcHUOF_mGssWVV4742vDmjlo6Ki3RIzHo2QAOwCsxLzxNbyhBoalkianVRcy-g",
  /* بريد المدير الأساسي. لازم يطابق firestore.rules */
  adminEmail: "ahmed.eskhlil@gmail.com",
  /* بريدا المديرين. لازم يطابقا firestore.rules */
  adminEmails: ["ahmed.eskhlil@gmail.com", "dwam.tech.it@gmail.com"]
};
