// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration

export  const firebaseConfig = {
  apiKey: "AIzaSyC4ruZBcUQr65tYU-nZwnE-JR2bnc2ap_c",
  authDomain: "tulip-gift.firebaseapp.com",
  projectId: "tulip-gift",
  storageBucket: "tulip-gift.firebasestorage.app",
  messagingSenderId: "381490498167",
  appId: "1:381490498167:web:5249f11e89a8feb4151472"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export { app};