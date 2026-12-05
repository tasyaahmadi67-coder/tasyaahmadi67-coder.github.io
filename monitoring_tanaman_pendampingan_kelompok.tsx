import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  signInWithCustomToken, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot 
} from 'firebase/firestore';
import { 
  Droplets, Sprout, Bug, AlertTriangle, CheckCircle2, AlertCircle, 
  Sun, CloudRain, Wind, Thermometer, Search, Plus, User, ShieldCheck, 
  Download, BookOpen, Settings, Eye, Type, ZapOff, Camera, Undo2, 
  Calendar, MapPin, Edit3, Trash2, Check, X, ArrowRight, RefreshCw,
  LogOut, MessageSquare, HelpCircle, Image as ImageIcon, Filter
} from 'lucide-react';

// ============================================================================
// 1. INISIALISASI FIREBASE (REAL-TIME CLOUD DATABASE)
// ============================================================================
const firebaseConfig = typeof __firebase_config !== 'undefined' 
  ? JSON.parse(__firebase_config) 
  : { apiKey: "demo", authDomain: "demo", projectId: "demo" };

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'tani-inklusi-kalsel';

// ============================================================================
// 2. DATA DEMO BAWAAN & KONSTANTA
// ============================================================================
const DEMO_USERS = [
  { id: 'admin-1', name: 'Budi (Pendamping)', role: 'admin', pin: '1234', avatar: '👨‍🌾' },
  { id: 'member-1', name: 'Siti (Anggota)', role: 'member', pin: '1111', avatar: '👩‍🌾' },
  { id: 'member-2', name: 'Rian (Anggota)', role: 'member', pin: '2222', avatar: '🧑‍🌾' },
];

// Helper tanggal WITA (Asia/Makassar)
const getTodayWITA = () => {
  const now = new Date();
  const witaString = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Makassar' });
  return witaString; // Format YYYY-MM-DD
};

const addDays = (dateStr, days) => {
  const date = new Date(dateStr + 'T00:00:00');
  date.setDate(date.getDate() + days);
  return date.toISOString().split('T')[0];
};

const diffDays = (date1Str, date2Str) => {
  const d1 = new Date(date1Str + 'T00:00:00');
  const d2 = new Date(date2Str + 'T00:00:00');
  return Math.round((d1 - d2) / (1000 * 60 * 60 * 24));
};

// Generator SVG Ilustrasi Tanaman Bawaan (Tanpa URL Eksternal)
const getPlantSVG = (type) => {
  if (type === 'Cabai') {
    return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" fill="none"><rect width="200" height="120" fill="%23dcfce7"/><path d="M100 100 C100 70 80 50 60 40 M100 100 C100 60 120 40 140 30 M100 100 L100 25" stroke="%2315803d" stroke-width="6" stroke-linecap="round"/><path d="M75 55 C65 65 60 85 70 90 C80 85 80 65 75 55 Z" fill="%23dc2626"/><path d="M125 45 C135 55 140 75 130 80 C120 75 120 55 125 45 Z" fill="%23ef4444"/><ellipse cx="100" cy="25" rx="18" ry="10" fill="%2322c55e"/></svg>`;
  }
  if (type === 'Tomat') {
    return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" fill="none"><rect width="200" height="120" fill="%23fef9c3"/><path d="M100 105 L100 30 M100 70 L70 50 M100 60 L130 40" stroke="%23166534" stroke-width="6" stroke-linecap="round"/><circle cx="72" cy="65" r="14" fill="%23ea580c"/><circle cx="128" cy="55" r="16" fill="%23dc2626"/><path d="M90 25 L100 35 L110 25" stroke="%2315803d" stroke-width="5" stroke-linecap="round"/></svg>`;
  }
  return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" fill="none"><rect width="200" height="120" fill="%23e0f2fe"/><path d="M100 105 L100 40 M100 80 C70 80 60 50 80 40 C95 35 100 60 100 80 Z M100 70 C130 70 140 40 120 30 C105 25 100 50 100 70 Z" fill="%2316a34a" stroke="%2314532d" stroke-width="3"/></svg>`;
};

// Kompresi Gambar dari HP agar aman disimpan di Firestore (< 1MB)
const compressImage = (file) => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 450;
        const scaleSize = MAX_WIDTH / img.width;
        canvas.width = MAX_WIDTH;
        canvas.height = img.height * scaleSize;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.65));
      };
    };
  });
};

// Trigger Getar HP (Vibration API) untuk umpan balik Tuli
const triggerVibrate = (pattern = [100, 50, 100]) => {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      navigator.vibrate(pattern);
    } catch (e) {
      // Abaikan jika browser desktop tidak mendukung
    }
  }
};

// ============================================================================
// 3. KOMPONEN UTAMA APLIKASI
// ============================================================================
export default function App() {
  // --- Auth & User State ---
  const [fbUser, setFbUser] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [authView, setAuthView] = useState('demo'); // 'demo' | 'login' | 'register'
  const [loginName, setLoginName] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [regRole, setRegRole] = useState('member');
  const [authError, setAuthError] = useState('');

  // --- Data State (Firestore Sync) ---
  const [appUsers, setAppUsers] = useState(DEMO_USERS);
  const [plants, setPlants] = useState([]);
  const [logs, setLogs] = useState([]);
  const [settings, setSettings] = useState({
    lat: -3.46,
    lon: 114.81,
    locationName: 'Banjarbaru, Kalimantan Selatan'
  });

  // --- Weather State (Open-Meteo) ---
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(true);

  // --- Accessibility State (Ramah Tuli WCAG 2.2 AA) ---
  const [fontSize, setFontSize] = useState('normal'); // 'normal' | 'large' | 'xlarge'
  const [highContrast, setHighContrast] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  // --- Navigation & UI Modals State ---
  const [activeTab, setActiveTab] = useState('plants'); // 'plants' | 'weather' | 'guide' | 'admin'
  const [filterStatus, setFilterStatus] = useState('ALL'); // 'ALL' | 'RED' | 'YELLOW' | 'GREEN'
  const [filterMember, setFilterMember] = useState('ALL');
  
  // Modals
  const [showPlantForm, setShowPlantForm] = useState(false);
  const [editingPlant, setEditingPlant] = useState(null);
  const [checkingPlant, setCheckingPlant] = useState(null);
  const [adminNotePlant, setAdminNotePlant] = useState(null);
  const [detailPlant, setDetailPlant] = useState(null);

  // Toast / Undo Banner State (10 detik)
  const [undoBanner, setUndoBanner] = useState(null);
  const undoTimerRef = useRef(null);

  // ============================================================================
  // 4. EFEK AUTENTIKASI & SINKRONISASI FIRESTORE REAL-TIME
  // ============================================================================
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Auth error:", err);
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, setFbUser);
    return () => unsub();
  }, []);

  // Fetch & Seed Data dari Firestore
  useEffect(() => {
    if (!fbUser) return;

    // 1. Users Listener
    const usersRef = collection(db, 'artifacts', appId, 'public', 'data', 'group_users');
    const unsubUsers = onSnapshot(usersRef, (snap) => {
      if (snap.empty) {
        // Seed demo users
        DEMO_USERS.forEach(u => {
          setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'group_users', u.id), u);
        });
      } else {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        setAppUsers(list);
      }
    }, (err) => console.error("Users sync error:", err));

    // 2. Plants Listener
    const plantsRef = collection(db, 'artifacts', appId, 'public', 'data', 'plants');
    const unsubPlants = onSnapshot(plantsRef, (snap) => {
      if (snap.empty) {
        // Seed 3 Tanaman Contoh
        const today = getTodayWITA();
        const seedPlants = [
          {
            id: 'plant-demo-1',
            name: 'Cabai Rawit Blok A',
            commodity: 'Cabai',
            ownerId: 'member-1',
            ownerName: 'Siti (Anggota)',
            waterInterval: 2,
            lastWatered: addDays(today, -3), // Terlambat 1 hari (MERAH)
            fertilizeInterval: 14,
            lastFertilized: addDays(today, -5),
            adminNote: 'Cek daun bawah, semprot pestisida nabati besok pagi.',
            photo: getPlantSVG('Cabai'),
            health: {
              pest: { level: 'Ringan', desc: 'Kutu daun sedikit' },
              weed: { level: 'Tidak ada', desc: '' },
              disease: { level: 'Tidak ada', desc: '' },
              photo: '',
              status: 'Aktif', // Aktif | Ditangani | Sembuh
              updatedAt: today
            }
          },
          {
            id: 'plant-demo-2',
            name: 'Tomat Cherry Polybag',
            commodity: 'Tomat',
            ownerId: 'member-2',
            ownerName: 'Rian (Anggota)',
            waterInterval: 2,
            lastWatered: addDays(today, -2), // Hari ini (KUNING)
            fertilizeInterval: 10,
            lastFertilized: addDays(today, -2),
            adminNote: 'Bagus, pertahankan jadwal siram pagi.',
            photo: getPlantSVG('Tomat'),
            health: {
              pest: { level: 'Tidak ada', desc: '' },
              weed: { level: 'Ringan', desc: 'Rumput kecil di polybag' },
              disease: { level: 'Tidak ada', desc: '' },
              photo: '',
              status: 'Ditangani',
              updatedAt: today
            }
          },
          {
            id: 'plant-demo-3',
            name: 'Sawi Hijau Bedengan 2',
            commodity: 'Sayur Daun',
            ownerId: 'member-1',
            ownerName: 'Siti (Anggota)',
            waterInterval: 1,
            lastWatered: today, // Aman, 1 hari lagi (HIJAU)
            fertilizeInterval: 7,
            lastFertilized: addDays(today, -1),
            adminNote: '',
            photo: getPlantSVG('Sayur'),
            health: {
              pest: { level: 'Tidak ada', desc: '' },
              weed: { level: 'Tidak ada', desc: '' },
              disease: { level: 'Tidak ada', desc: '' },
              photo: '',
              status: 'Sembuh',
              updatedAt: today
            }
          }
        ];
        seedPlants.forEach(p => {
          setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'plants', p.id), p);
        });
      } else {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        setPlants(list);
      }
    }, (err) => console.error("Plants sync error:", err));

    // 3. Logs Listener
    const logsRef = collection(db, 'artifacts', appId, 'public', 'data', 'activity_logs');
    const unsubLogs = onSnapshot(logsRef, (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      // Sort terbaru di atas
      list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      setLogs(list);
    }, (err) => console.error("Logs sync error:", err));

    // 4. Settings Listener
    const settingsDoc = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'location');
    const unsubSettings = onSnapshot(settingsDoc, (snap) => {
      if (snap.exists()) {
        setSettings(snap.data());
      }
    }, (err) => console.error("Settings sync error:", err));

    return () => {
      unsubUsers();
      unsubPlants();
      unsubLogs();
      unsubSettings();
    };
  }, [fbUser]);

  // ============================================================================
  // 5. INTEGRASI CUACA LIVE (OPEN-METEO API)
  // ============================================================================
  useEffect(() => {
    const fetchWeather = async () => {
      setWeatherLoading(true);
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${settings.lat}&longitude=${settings.lon}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,weather_code&timezone=Asia%2FMakassar`;
        const res = await fetch(url);
        const data = await res.json();
        setWeather(data);
      } catch (error) {
        console.error("Gagal ambil data cuaca:", error);
      } finally {
        setWeatherLoading(false);
      }
    };
    fetchWeather();
  }, [settings.lat, settings.lon]);

  // Kalkulasi Saran Visual Cuaca Hari Ini
  const weatherAdvice = useMemo(() => {
    if (!weather || !weather.current || !weather.daily) return null;
    const rainProb = weather.daily.precipitation_probability_max?.[0] || 0;
    const rainSum = weather.daily.precipitation_sum?.[0] || 0;
    const humidity = weather.current.relative_humidity_2m || 0;
    const maxTemp = weather.daily.temperature_2m_max?.[0] || 0;

    if (rainProb >= 70 || rainSum >= 5) {
      return {
        type: 'RAIN',
        icon: '🌧',
        text: 'Hujan hari ini. Tunda siram.',
        detail: `Peluang hujan ${rainProb}% (${rainSum} mm)`,
        bg: 'bg-blue-100 border-blue-700 text-blue-950'
      };
    }
    if (humidity >= 85) {
      return {
        type: 'HUMID',
        icon: '⚠',
        text: 'Lembap tinggi. Waspada jamur.',
        detail: `Kelembapan udara ${humidity}%`,
        bg: 'bg-amber-100 border-amber-700 text-amber-950'
      };
    }
    if (maxTemp >= 34 && rainProb < 40) {
      return {
        type: 'HOT',
        icon: '☀',
        text: 'Panas terik. Siram pagi atau sore.',
        detail: `Suhu maksimal ${maxTemp}°C`,
        bg: 'bg-orange-100 border-orange-700 text-orange-950'
      };
    }
    return {
      type: 'NORMAL',
      icon: '🌤',
      text: 'Cuaca cerah. Siram sesuai jadwal.',
      detail: `Suhu ${weather.current.temperature_2m}°C • Lembap ${humidity}%`,
      bg: 'bg-emerald-50 border-emerald-700 text-emerald-950'
    };
  }, [weather]);

  // ============================================================================
  // 6. KALKULATOR STATUS TANAMAN (KODE GANDA: WARNA + IKON + TEKS + POLA GARIS)
  // ============================================================================
  const evaluatePlantStatus = (plant) => {
    const today = getTodayWITA();
    
    // Hitung jadwal siram
    const nextWaterDate = addDays(plant.lastWatered, Number(plant.waterInterval || 1));
    const waterDiff = diffDays(nextWaterDate, today); // negatif = terlambat, 0 = hari ini, positif = aman

    // Hitung jadwal pupuk
    const nextFertDate = addDays(plant.lastFertilized, Number(plant.fertilizeInterval || 14));
    const fertDiff = diffDays(nextFertDate, today);

    // Cek keparahan penyakit/hama aktif
    const h = plant.health || {};
    const levels = [h.pest?.level, h.weed?.level, h.disease?.level];
    const hasSevereIssue = h.status !== 'Sembuh' && levels.includes('Berat');
    const hasModerateIssue = h.status !== 'Sembuh' && (levels.includes('Sedang') || levels.includes('Ringan'));

    // Tentukan status paling mendesak
    if (waterDiff < 0 || fertDiff < 0 || hasSevereIssue) {
      const lateDays = Math.abs(Math.min(waterDiff, fertDiff));
      let reason = '';
      if (waterDiff < 0) reason = `Terlambat siram ${Math.abs(waterDiff)} hari`;
      else if (fertDiff < 0) reason = `Terlambat pupuk ${Math.abs(fertDiff)} hari`;
      else reason = `Ada gejala berat! Cek tanaman`;

      return {
        code: 'RED',
        label: reason,
        icon: '❗',
        borderClass: highContrast 
          ? 'border-[6px] border-black bg-white' 
          : 'border-[5px] border-solid border-red-600 bg-red-50/40',
        badgeClass: highContrast
          ? 'bg-black text-white border-2 border-black'
          : 'bg-red-600 text-white',
        patternDesc: 'Garis Tebal Merah',
        waterDiff,
        fertDiff
      };
    }

    if (waterDiff <= 1 || fertDiff <= 1 || hasModerateIssue) {
      let reason = '';
      if (waterDiff === 0) reason = 'Siram hari ini';
      else if (fertDiff === 0) reason = 'Pupuk hari ini';
      else if (waterDiff === 1) reason = 'Siram besok';
      else if (fertDiff === 1) reason = 'Pupuk besok';
      else reason = 'Pantau hama/gulma ringan';

      return {
        code: 'YELLOW',
        label: reason,
        icon: '⚠',
        borderClass: highContrast
          ? 'border-[5px] border-dashed border-black bg-white'
          : 'border-[4px] border-dashed border-amber-500 bg-amber-50/40',
        badgeClass: highContrast
          ? 'bg-white text-black border-2 border-dashed border-black'
          : 'bg-amber-400 text-slate-950',
        patternDesc: 'Garis Putus-putus Kuning',
        waterDiff,
        fertDiff
      };
    }

    return {
      code: 'GREEN',
      label: `Aman, ${waterDiff} hari lagi`,
      icon: '✔',
      borderClass: highContrast
        ? 'border-[3px] border-solid border-black bg-white'
        : 'border-[3px] border-solid border-emerald-600 bg-white',
      badgeClass: highContrast
        ? 'bg-white text-black border-2 border-black'
        : 'bg-emerald-600 text-white',
      patternDesc: 'Garis Solid Hijau',
      waterDiff,
      fertDiff
    };
  };

  // Daftar Tugas Jatuh Tempo Hari Ini (Banner Merah di Atas)
  const urgentTasks = useMemo(() => {
    return plants.filter(p => {
      const st = evaluatePlantStatus(p);
      return st.code === 'RED' || st.waterDiff === 0 || st.fertDiff === 0;
    });
  }, [plants, highContrast]);

  // ============================================================================
  // 7. AKSI PERAWATAN & UNDO 10 DETIK (UMPAN BALIK INSTAN RAMAH TULI)
  // ============================================================================
  const showInstantFeedback = (message, undoCallback) => {
    triggerVibrate([120, 60, 120]);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    
    setUndoBanner({ message, undoCallback });
    undoTimerRef.current = setTimeout(() => {
      setUndoBanner(null);
    }, 10000); // 10 detik
  };

  const handleQuickAction = async (plant, actionType, weatherDecision = null) => {
    const today = getTodayWITA();
    const plantRef = doc(db, 'artifacts', appId, 'public', 'data', 'plants', plant.id);
    const logsRef = collection(db, 'artifacts', appId, 'public', 'data', 'activity_logs');

    const prevWatered = plant.lastWatered;
    const prevFertilized = plant.lastFertilized;

    try {
      let actionLabel = '';
      if (actionType === 'WATER') {
        await updateDoc(plantRef, { lastWatered: today });
        actionLabel = weatherDecision === 'TETAP_SIRAM' 
          ? 'Sudah Disiram (Tetap siram walau cuaca hujan/panas)' 
          : 'Sudah Disiram';
      } else if (actionType === 'DELAY_WATER') {
        // Tunda 1 hari (geser lastWatered maju 1 hari agar jadwal mundur 1 hari)
        const shiftedDate = addDays(plant.lastWatered, 1);
        await updateDoc(plantRef, { lastWatered: shiftedDate });
        actionLabel = 'Tunda Siram (Saran Cuaca)';
      } else if (actionType === 'FERTILIZE') {
        await updateDoc(plantRef, { lastFertilized: today });
        actionLabel = 'Sudah Dipupuk';
      }

      // Simpan ke Log Aktivitas Real-Time
      const logDoc = await addDoc(logsRef, {
        plantId: plant.id,
        plantName: plant.name,
        userId: currentUser.id,
        userName: currentUser.name,
        action: actionLabel,
        date: today,
        timestamp: Date.now()
      });

      // Tampilkan Banner Konfirmasi + Tombol Batalkan 10 detik
      showInstantFeedback(`✔ Tersimpan: ${actionLabel} (${plant.name})`, async () => {
        await updateDoc(plantRef, { 
          lastWatered: prevWatered, 
          lastFertilized: prevFertilized 
        });
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'activity_logs', logDoc.id));
        triggerVibrate([80]);
        setUndoBanner(null);
      });

    } catch (error) {
      console.error("Gagal mencatat aksi:", error);
    }
  };

  // ============================================================================
  // 8. EKSPOR CSV UNTUK ADMIN / TIM PENDAMPING
  // ============================================================================
  const exportToCSV = () => {
    const headers = ['Tanggal', 'Nama Tanaman', 'Komoditas', 'Penanggung Jawab', 'Aktivitas / Status', 'Hama', 'Gulma', 'Penyakit', 'Status Penanganan'];
    const rows = logs.map(l => {
      const p = plants.find(item => item.id === l.plantId) || {};
      const h = p.health || {};
      return [
        l.date,
        `"${l.plantName}"`,
        `"${p.commodity || '-'}"`,
        `"${l.userName}"`,
        `"${l.action}"`,
        `"${h.pest?.level || 'Tidak ada'}"`,
        `"${h.weed?.level || 'Tidak ada'}"`,
        `"${h.disease?.level || 'Tidak ada'}"`,
        `"${h.status || '-'}"`
      ].join(',');
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Laporan_Monitoring_Tanaman_${getTodayWITA()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerVibrate([100, 50, 100]);
  };

  // ============================================================================
  // 9. KELAS TIPOGRAFI & KONTRAS DINAMIS (WCAG 2.2 AA)
  // ============================================================================
  const textSizeClasses = {
    normal: 'text-base',
    large: 'text-lg',
    xlarge: 'text-xl'
  };

  const themeWrapperClass = highContrast
    ? 'bg-white text-black font-sans selection:bg-black selection:text-white'
    : 'bg-slate-50 text-slate-900 font-sans';

  // ============================================================================
  // 10. HALAMAN LOGIN / PILIH AKUN DEMO (SEDERHANA & VISUAL)
  // ============================================================================
  const handleDemoLogin = (user) => {
    setCurrentUser(user);
    setActiveTab(user.role === 'admin' ? 'admin' : 'plants');
    triggerVibrate([100]);
  };

  const handlePinLogin = (e) => {
    e.preventDefault();
    const found = appUsers.find(u => u.name.toLowerCase().includes(loginName.toLowerCase()) && u.pin === loginPin);
    if (found) {
      setCurrentUser(found);
      setActiveTab(found.role === 'admin' ? 'admin' : 'plants');
      setAuthError('');
      triggerVibrate([100]);
    } else {
      setAuthError('Nama atau PIN salah. Coba cek lagi.');
      triggerVibrate([200, 100, 200]);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!loginName.trim() || loginPin.length < 4) {
      setAuthError('Isi nama dan PIN 4 angka.');
      return;
    }
    const newId = `user-${Date.now()}`;
    const newUser = {
      id: newId,
      name: `${loginName.trim()} (${regRole === 'admin' ? 'Pendamping' : 'Anggota'})`,
      role: regRole,
      pin: loginPin,
      avatar: regRole === 'admin' ? '👨‍🌾' : '👩‍🌾'
    };
    await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'group_users', newId), newUser);
    setCurrentUser(newUser);
    setActiveTab(regRole === 'admin' ? 'admin' : 'plants');
    triggerVibrate([100, 50, 100]);
  };

  if (!currentUser) {
    return (
      <div className={`min-h-screen flex flex-col justify-center items-center p-4 ${themeWrapperClass} ${textSizeClasses[fontSize]}`}>
        <div className={`w-full max-w-md rounded-3xl p-6 sm:p-8 shadow-xl ${highContrast ? 'border-4 border-black bg-white' : 'bg-white border border-slate-200'}`}>
          {/* Header Visual */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-emerald-100 text-emerald-800 text-5xl mb-3 border-2 border-emerald-600">
              🌱
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Kebun Bersama
            </h1>
            <p className="mt-1 font-medium text-slate-600">
              Pantau tanaman & cuaca bersama kelompok
            </p>
          </div>

          {/* Tab Masuk Cepat vs PIN */}
          <div className="grid grid-cols-2 gap-2 mb-6 p-1.5 rounded-2xl bg-slate-100 border border-slate-300">
            <button
              onClick={() => setAuthView('demo')}
              className={`min-h-[48px] rounded-xl font-bold transition ${authView === 'demo' ? 'bg-emerald-700 text-white shadow' : 'text-slate-700'}`}
            >
              ⚡ Akun Demo
            </button>
            <button
              onClick={() => setAuthView('login')}
              className={`min-h-[48px] rounded-xl font-bold transition ${authView !== 'demo' ? 'bg-emerald-700 text-white shadow' : 'text-slate-700'}`}
            >
              🔑 Masuk PIN
            </button>
          </div>

          {authView === 'demo' ? (
            <div className="space-y-3">
              <p className="font-bold text-center mb-2">Pilih akun untuk langsung coba:</p>
              {appUsers.slice(0, 3).map((u) => (
                <button
                  key={u.id}
                  onClick={() => handleDemoLogin(u)}
                  className={`w-full min-h-[64px] p-4 rounded-2xl flex items-center justify-between text-left transition active:scale-[0.98] ${
                    highContrast 
                      ? 'border-4 border-black hover:bg-black hover:text-white' 
                      : u.role === 'admin'
                        ? 'bg-indigo-50 border-2 border-indigo-600 hover:bg-indigo-100 text-indigo-950'
                        : 'bg-emerald-50 border-2 border-emerald-600 hover:bg-emerald-100 text-emerald-950'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{u.avatar}</span>
                    <div>
                      <div className="font-extrabold">{u.name}</div>
                      <div className="text-sm font-semibold opacity-80">
                        {u.role === 'admin' ? '🛡 Tim Pendamping (Kontrol Penuh)' : '🌿 Anggota Kelompok (Teman Tuli)'}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-6 h-6 shrink-0" />
                </button>
              ))}
            </div>
          ) : (
            <form onSubmit={authView === 'register' ? handleRegister : handlePinLogin} className="space-y-4">
              {authError && (
                <div className="p-3 rounded-xl bg-red-100 border-2 border-red-600 text-red-900 font-bold flex items-center gap-2">
                  <span>❗</span> {authError}
                </div>
              )}
              <div>
                <label className="block font-bold mb-1">Nama Panggilan</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Siti"
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  className="w-full min-h-[52px] px-4 rounded-xl border-2 border-slate-400 focus:border-emerald-700 outline-none font-bold"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">PIN (4 Angka)</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  placeholder="Contoh: 1111"
                  value={loginPin}
                  onChange={(e) => setLoginPin(e.target.value)}
                  className="w-full min-h-[52px] px-4 rounded-xl border-2 border-slate-400 focus:border-emerald-700 outline-none font-bold tracking-widest"
                />
              </div>

              {authView === 'register' && (
                <div>
                  <label className="block font-bold mb-1">Peran Anda</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRegRole('member')}
                      className={`min-h-[52px] p-2 rounded-xl border-2 font-bold ${regRole === 'member' ? 'border-emerald-700 bg-emerald-100 text-emerald-950' : 'border-slate-300'}`}
                    >
                      🌿 Anggota
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegRole('admin')}
                      className={`min-h-[52px] p-2 rounded-xl border-2 font-bold ${regRole === 'admin' ? 'border-indigo-700 bg-indigo-100 text-indigo-950' : 'border-slate-300'}`}
                    >
                      🛡 Pendamping
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[56px] rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-lg shadow-lg"
              >
                {authView === 'register' ? '✔ Daftar & Masuk' : '✔ Masuk Sekarang'}
              </button>

              <button
                type="button"
                onClick={() => setAuthView(authView === 'register' ? 'login' : 'register')}
                className="w-full min-h-[44px] font-bold underline text-emerald-800"
              >
                {authView === 'register' ? 'Sudah punya akun? Masuk di sini' : 'Belum punya akun? Daftar baru'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Filter Tanaman untuk Tampilan Utama
  const filteredPlants = plants.filter(p => {
    const st = evaluatePlantStatus(p);
    if (filterStatus !== 'ALL' && st.code !== filterStatus) return false;
    if (filterMember !== 'ALL' && p.ownerId !== filterMember) return false;
    return true;
  });

  // ============================================================================
  // 11. TAMPILAN UTAMA APLIKASI (SETELAH LOGIN)
  // ============================================================================
  return (
    <div className={`min-h-screen pb-28 ${themeWrapperClass} ${textSizeClasses[fontSize]}`}>
      
      {/* =====================================================================
          BAR AKSESIBILITAS RAMAH TULI (SELALU TERLIHAT DI ATAS)
         ===================================================================== */}
      <div className={`sticky top-0 z-40 px-3 py-2 border-b-2 ${highContrast ? 'bg-black text-white border-white' : 'bg-slate-900 text-white border-slate-700'}`}>
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xl" aria-hidden="true">🤟</span>
            <span className="font-bold text-sm sm:text-base">Ramah Tuli</span>
          </div>
          
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Ukuran Teks A- / A+ */}
            <button
              onClick={() => setFontSize(prev => prev === 'xlarge' ? 'large' : 'normal')}
              aria-label="Perkecil Teks"
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-500 font-extrabold flex items-center justify-center"
            >
              A-
            </button>
            <button
              onClick={() => setFontSize(prev => prev === 'normal' ? 'large' : 'xlarge')}
              aria-label="Perbesar Teks"
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-500 font-extrabold flex items-center justify-center"
            >
              A+
            </button>

            {/* Mode Kontras Tinggi */}
            <button
              onClick={() => setHighContrast(!highContrast)}
              className={`min-h-[44px] px-3 rounded-xl border font-bold flex items-center gap-1.5 ${
                highContrast ? 'bg-yellow-400 text-black border-yellow-400' : 'bg-slate-800 text-white border-slate-500'
              }`}
            >
              <Eye className="w-5 h-5" />
              <span className="hidden sm:inline">Kontras</span>
            </button>

            {/* Matikan Animasi Berkedip */}
            <button
              onClick={() => setReduceMotion(!reduceMotion)}
              className={`min-h-[44px] px-3 rounded-xl border font-bold flex items-center gap-1.5 ${
                reduceMotion ? 'bg-emerald-500 text-black border-emerald-400' : 'bg-slate-800 text-white border-slate-500'
              }`}
            >
              <ZapOff className="w-5 h-5" />
              <span className="hidden sm:inline">{reduceMotion ? 'Animasi Mati' : 'Tenang'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* =====================================================================
          HEADER PROFIL & CUACA RINGKAS
         ===================================================================== */}
      <header className={`px-4 py-4 border-b-2 ${highContrast ? 'bg-white border-black' : 'bg-white border-slate-200'}`}>
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 border-2 border-emerald-700 flex items-center justify-center text-3xl shrink-0">
              {currentUser.avatar}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-extrabold text-xl">{currentUser.name}</h1>
                <span className={`px-2.5 py-0.5 rounded-lg text-xs font-extrabold uppercase ${
                  currentUser.role === 'admin' ? 'bg-indigo-700 text-white' : 'bg-emerald-700 text-white'
                }`}>
                  {currentUser.role === 'admin' ? '🛡 Pendamping' : '🌿 Anggota'}
                </span>
              </div>
              <p className="text-sm font-semibold opacity-80 flex items-center gap-1 mt-0.5">
                <MapPin className="w-4 h-4 shrink-0" /> {settings.locationName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentUser(null)}
              className="min-h-[48px] px-4 rounded-xl border-2 border-slate-400 font-bold flex items-center gap-2 hover:bg-slate-100"
            >
              <LogOut className="w-5 h-5" />
              <span>Ganti Akun</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 space-y-5">
        
        {/* ===================================================================
            BANNER PENGINGAT VISUAL TUGAS HARI INI (TANPA SUARA, VISUAL KUAT)
           =================================================================== */}
        {urgentTasks.length > 0 && (
          <section 
            aria-label="Tugas Penting Hari Ini"
            className={`p-4 rounded-2xl border-[4px] ${
              highContrast 
                ? 'bg-black text-white border-black' 
                : 'bg-red-600 text-white border-red-900 shadow-lg'
            }`}
          >
            <div className="flex items-start gap-3">
              <span className={`text-3xl shrink-0 ${!reduceMotion ? 'animate-bounce' : ''}`}>❗</span>
              <div className="flex-1">
                <h2 className="font-extrabold text-lg">
                  Perlu Dirawat Hari Ini ({urgentTasks.length} Tanaman)
                </h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {urgentTasks.map(t => {
                    const st = evaluatePlantStatus(t);
                    return (
                      <span 
                        key={t.id} 
                        className="px-3 py-1.5 rounded-xl bg-white text-slate-950 font-extrabold text-sm flex items-center gap-1.5 border-2 border-slate-900"
                      >
                        <span>{st.icon}</span>
                        <span>{t.name}: {st.label}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ===================================================================
            BANNER UMPAN BALIK INSTAN + TOMBOL BATALKAN (10 DETIK)
           =================================================================== */}
        {undoBanner && (
          <div 
            role="status"
            className="fixed bottom-24 left-4 right-4 z-50 max-w-xl mx-auto p-4 rounded-2xl bg-emerald-900 text-white border-4 border-emerald-400 shadow-2xl flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-8 h-8 text-emerald-300 shrink-0" />
              <span className="font-extrabold">{undoBanner.message}</span>
            </div>
            <button
              onClick={undoBanner.undoCallback}
              className="min-h-[48px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold flex items-center gap-1.5 shrink-0"
            >
              <Undo2 className="w-5 h-5" />
              <span>Batalkan</span>
            </button>
          </div>
        )}

        {/* ===================================================================
            KARTU CUACA LIVE & SARAN VISUAL OTOMATIS
           =================================================================== */}
        {weatherAdvice && (
          <section className={`p-4 rounded-2xl border-[3px] flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            highContrast ? 'bg-white text-black border-black' : weatherAdvice.bg
          }`}>
            <div className="flex items-center gap-3">
              <span className="text-4xl shrink-0">{weatherAdvice.icon}</span>
              <div>
                <div className="font-extrabold text-lg">{weatherAdvice.text}</div>
                <div className="font-semibold opacity-90">{weatherAdvice.detail}</div>
              </div>
            </div>
            <button
              onClick={() => setActiveTab('weather')}
              className={`min-h-[48px] px-4 rounded-xl font-extrabold border-2 flex items-center justify-center gap-2 shrink-0 ${
                highContrast ? 'bg-black text-white border-black' : 'bg-white/90 border-current hover:bg-white'
              }`}
            >
              <span>Lihat Cuaca 7 Hari</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </section>
        )}

        {/* ===================================================================
            KONTEN HALAMAN BERDASARKAN TAB AKTIF
           =================================================================== */}
        {activeTab === 'plants' && (
          <div className="space-y-4">
            {/* Bar Kontrol & Tambah Tanaman */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'ALL', label: `Semua (${plants.length})` },
                  { id: 'RED', label: '❗ Mendesak' },
                  { id: 'YELLOW', label: '⚠ Hari Ini/Besok' },
                  { id: 'GREEN', label: '✔ Aman' },
                ].map(f => (
                  <button
                    key={f.id}
                    onClick={() => setFilterStatus(f.id)}
                    className={`min-h-[48px] px-3.5 rounded-xl font-extrabold border-2 transition ${
                      filterStatus === f.id
                        ? (highContrast ? 'bg-black text-white border-black' : 'bg-emerald-700 text-white border-emerald-800')
                        : 'bg-white border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                onClick={() => { setEditingPlant(null); setShowPlantForm(true); }}
                className="min-h-[52px] px-5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold flex items-center justify-center gap-2 shadow-md"
              >
                <Plus className="w-6 h-6" />
                <span>Tambah Tanaman</span>
              </button>
            </div>

            {/* Grid Daftar Tanaman Bersama */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredPlants.map((plant) => {
                const status = evaluatePlantStatus(plant);
                const isOwner = plant.ownerId === currentUser.id;
                const canEdit = isOwner || currentUser.role === 'admin';
                const hasHealthIssue = plant.health?.status !== 'Sembuh' && (
                  plant.health?.pest?.level !== 'Tidak ada' ||
                  plant.health?.weed?.level !== 'Tidak ada' ||
                  plant.health?.disease?.level !== 'Tidak ada'
                );

                return (
                  <article 
                    key={plant.id} 
                    className={`rounded-3xl overflow-hidden shadow-sm transition ${status.borderClass}`}
                  >
                    {/* Header Kartu: Kode Ganda Status (Ikon + Teks + Pola Garis) */}
                    <div className={`px-4 py-3 flex items-center justify-between gap-2 ${status.badgeClass}`}>
                      <div className="flex items-center gap-2 font-extrabold text-base sm:text-lg">
                        <span className="text-xl">{status.icon}</span>
                        <span>{status.label}</span>
                      </div>
                      <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-black/20">
                        {plant.commodity}
                      </span>
                    </div>

                    {/* Foto & Info Tanaman */}
                    <div className="p-4 space-y-4">
                      <div className="flex gap-4 items-center">
                        <img 
                          src={plant.photo || getPlantSVG(plant.commodity)} 
                          alt={`Foto ${plant.name}`}
                          className="w-24 h-24 rounded-2xl object-cover border-2 border-slate-300 shrink-0 bg-slate-100"
                        />
                        <div className="flex-1 min-w-0">
                          <h3 className="font-extrabold text-xl truncate">{plant.name}</h3>
                          <p className="font-bold text-slate-600 flex items-center gap-1.5 mt-1">
                            <User className="w-4 h-4 shrink-0" />
                            <span className="truncate">{plant.ownerName}</span>
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-extrabold">
                            <span className="px-2.5 py-1 rounded-lg bg-blue-100 text-blue-950 border border-blue-300">
                              💧 Tiap {plant.waterInterval} hari
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-purple-100 text-purple-950 border border-purple-300">
                              🌱 Pupuk {plant.fertilizeInterval} hari
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Instruksi Visual dari Pendamping / Admin */}
                      {plant.adminNote && (
                        <div className={`p-3 rounded-2xl border-2 flex items-start gap-2.5 ${
                          highContrast ? 'bg-white border-black' : 'bg-indigo-50 border-indigo-400 text-indigo-950'
                        }`}>
                          <span className="text-xl shrink-0">📌</span>
                          <div>
                            <div className="text-xs font-extrabold uppercase tracking-wider opacity-80">Pesan Pendamping:</div>
                            <p className="font-bold">{plant.adminNote}</p>
                          </div>
                        </div>
                      )}

                      {/* Status Hama / Gulma / Penyakit Aktif */}
                      {hasHealthIssue && (
                        <div className="p-3 rounded-2xl bg-amber-100 border-2 border-amber-600 text-amber-950 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-bold">
                            <span>🔍</span>
                            <span>
                              Kondisi: {plant.health.status} (
                              {[
                                plant.health.pest?.level !== 'Tidak ada' ? `Hama: ${plant.health.pest.level}` : '',
                                plant.health.weed?.level !== 'Tidak ada' ? `Gulma: ${plant.health.weed.level}` : '',
                                plant.health.disease?.level !== 'Tidak ada' ? `Penyakit: ${plant.health.disease.level}` : ''
                              ].filter(Boolean).join(', ')})
                            </span>
                          </div>
                          {plant.health?.photo && (
                            <button
                              onClick={() => setDetailPlant(plant)}
                              className="px-2.5 py-1 rounded-lg bg-amber-800 text-white text-xs font-extrabold shrink-0"
                            >
                              Lihat Foto
                            </button>
                          )}
                        </div>
                      )}

                      {/* Rekomendasi Cuaca untuk Penyiraman */}
                      {weatherAdvice?.type === 'RAIN' && status.waterDiff <= 0 && (
                        <div className="p-3 rounded-2xl bg-blue-50 border-2 border-blue-600 text-blue-950 space-y-2">
                          <div className="font-extrabold flex items-center gap-2">
                            <span>🌧</span>
                            <span>Hujan hari ini. Pilih tindakan:</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              onClick={() => handleQuickAction(plant, 'DELAY_WATER')}
                              className="min-h-[48px] px-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-extrabold text-sm"
                            >
                              ⏸ Tunda Siram
                            </button>
                            <button
                              onClick={() => handleQuickAction(plant, 'WATER', 'TETAP_SIRAM')}
                              className="min-h-[48px] px-3 rounded-xl bg-white border-2 border-blue-700 text-blue-950 font-extrabold text-sm"
                            >
                              💧 Tetap Siram
                            </button>
                          </div>
                        </div>
                      )}

                      {/* TOMBOL AKSI BESAR (MINIMAL 48x48px) */}
                      <div className="grid grid-cols-2 gap-2.5 pt-1">
                        <button
                          onClick={() => handleQuickAction(plant, 'WATER')}
                          className="min-h-[54px] px-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 active:scale-[0.98] text-white font-extrabold flex items-center justify-center gap-2 shadow"
                        >
                          <Droplets className="w-5 h-5 shrink-0" />
                          <span>Sudah Disiram</span>
                        </button>

                        <button
                          onClick={() => handleQuickAction(plant, 'FERTILIZE')}
                          className="min-h-[54px] px-3 rounded-2xl bg-teal-700 hover:bg-teal-800 active:scale-[0.98] text-white font-extrabold flex items-center justify-center gap-2 shadow"
                        >
                          <Sprout className="w-5 h-5 shrink-0" />
                          <span>Sudah Dipupuk</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          onClick={() => setCheckingPlant(plant)}
                          className="min-h-[50px] px-3 rounded-2xl bg-amber-100 hover:bg-amber-200 border-2 border-amber-700 text-amber-950 font-extrabold flex items-center justify-center gap-2"
                        >
                          <Search className="w-5 h-5 shrink-0" />
                          <span>🔍 Cek Tanaman</span>
                        </button>

                        <div className="flex gap-2">
                          <button
                            onClick={() => setDetailPlant(plant)}
                            className="flex-1 min-h-[50px] px-3 rounded-2xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-400 font-extrabold flex items-center justify-center gap-1"
                          >
                            <span>Riwayat</span>
                          </button>

                          {canEdit && (
                            <button
                              onClick={() => { setEditingPlant(plant); setShowPlantForm(true); }}
                              aria-label="Edit Tanaman"
                              className="min-h-[50px] min-w-[50px] rounded-2xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-400 flex items-center justify-center"
                            >
                              <Edit3 className="w-5 h-5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB CUACA LIVE & PRAKIRAAN 7 HARI (OPEN-METEO)
           =================================================================== */}
        {activeTab === 'weather' && (
          <div className="space-y-5">
            <div className="p-5 rounded-3xl bg-white border-2 border-slate-300 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-2xl font-extrabold">Cuaca Lahan Kelompok</h2>
                  <p className="font-semibold text-slate-600">{settings.locationName} (WITA)</p>
                </div>
                <span className="text-4xl">🌦</span>
              </div>

              {weatherLoading || !weather ? (
                <div className="py-8 text-center font-bold">Memuat data cuaca langsung...</div>
              ) : (
                <>
                  {/* Kondisi Saat Ini */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                    <div className="p-4 rounded-2xl bg-orange-50 border-2 border-orange-300">
                      <div className="text-sm font-bold text-orange-900 flex items-center gap-1">
                        <Thermometer className="w-4 h-4" /> Suhu Kini
                      </div>
                      <div className="text-2xl font-extrabold mt-1">{weather.current.temperature_2m}°C</div>
                    </div>
                    <div className="p-4 rounded-2xl bg-blue-50 border-2 border-blue-300">
                      <div className="text-sm font-bold text-blue-900 flex items-center gap-1">
                        <Droplets className="w-4 h-4" /> Kelembapan
                      </div>
                      <div className="text-2xl font-extrabold mt-1">{weather.current.relative_humidity_2m}%</div>
                    </div>
                    <div className="p-4 rounded-2xl bg-cyan-50 border-2 border-cyan-300">
                      <div className="text-sm font-bold text-cyan-900 flex items-center gap-1">
                        <CloudRain className="w-4 h-4" /> Peluang Hujan
                      </div>
                      <div className="text-2xl font-extrabold mt-1">{weather.daily.precipitation_probability_max[0]}%</div>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-100 border-2 border-slate-300">
                      <div className="text-sm font-bold text-slate-800 flex items-center gap-1">
                        <Wind className="w-4 h-4" /> Angin
                      </div>
                      <div className="text-2xl font-extrabold mt-1">{weather.current.wind_speed_10m} km/j</div>
                    </div>
                  </div>

                  {/* Prakiraan 7 Hari Ke Depan */}
                  <h3 className="font-extrabold text-lg mb-3">Prakiraan 7 Hari Ke Depan</h3>
                  <div className="space-y-2.5">
                    {weather.daily.time.map((dayStr, idx) => {
                      const prob = weather.daily.precipitation_probability_max[idx];
                      const rainMm = weather.daily.precipitation_sum[idx];
                      const tMin = weather.daily.temperature_2m_min[idx];
                      const tMax = weather.daily.temperature_2m_max[idx];
                      const isRainy = prob >= 60 || rainMm >= 5;

                      return (
                        <div 
                          key={dayStr} 
                          className="p-3.5 rounded-2xl border-2 border-slate-200 flex items-center justify-between gap-2 bg-slate-50"
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-3xl">{isRainy ? '🌧' : tMax >= 34 ? '☀' : '⛅'}</span>
                            <div>
                              <div className="font-extrabold">
                                {idx === 0 ? 'Hari Ini' : new Date(dayStr + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}
                              </div>
                              <div className="text-sm font-bold text-slate-600">
                                Hujan: {prob}% ({rainMm} mm)
                              </div>
                            </div>
                          </div>
                          <div className="text-right font-extrabold">
                            <span className="text-orange-700">{tMax}°</span> / <span className="text-blue-700">{tMin}°C</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB PANDUAN PAKAI (RAMAH TULI + SLOT VIDEO BISINDO + TEKS PENDEK)
           =================================================================== */}
        {activeTab === 'guide' && (
          <div className="space-y-5">
            <div className="p-5 rounded-3xl bg-white border-2 border-slate-300 space-y-5">
              <div className="flex items-center gap-3">
                <span className="text-4xl">🤟</span>
                <div>
                  <h2 className="text-2xl font-extrabold">Panduan Pakai Aplikasi</h2>
                  <p className="font-semibold text-slate-600">Langkah mudah merawat tanaman bersama</p>
                </div>
              </div>

              {/* Slot Video BISINDO */}
              <div className="rounded-2xl border-4 border-dashed border-emerald-700 bg-emerald-50 p-6 text-center space-y-3">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-700 text-white text-3xl">
                  ▶
                </div>
                <h3 className="font-extrabold text-xl text-emerald-950">Video Bahasa Isyarat (BISINDO)</h3>
                <p className="font-bold text-emerald-900 max-w-md mx-auto">
                  Tempat video tutorial BISINDO cara menyiram, memupuk, dan foto hama tanaman.
                </p>
              </div>

              {/* Arti Kode Warna & Garis */}
              <div className="space-y-3">
                <h3 className="font-extrabold text-lg">1. Arti Warna & Garis Kartu</h3>
                <div className="p-4 rounded-2xl border-[5px] border-solid border-red-600 bg-red-50 flex items-center gap-3">
                  <span className="text-3xl">❗</span>
                  <div>
                    <div className="font-extrabold text-red-950">Merah + Garis Tebal = Terlambat</div>
                    <div className="font-semibold text-red-900">Segera siram atau pupuk tanaman hari ini.</div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border-[4px] border-dashed border-amber-500 bg-amber-50 flex items-center gap-3">
                  <span className="text-3xl">⚠</span>
                  <div>
                    <div className="font-extrabold text-amber-950">Kuning + Garis Putus-putus = Hari Ini / Besok</div>
                    <div className="font-semibold text-amber-900">Siapkan air atau pupuk untuk jadwal dekat.</div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border-[3px] border-solid border-emerald-600 bg-emerald-50 flex items-center gap-3">
                  <span className="text-3xl">✔</span>
                  <div>
                    <div className="font-extrabold text-emerald-950">Hijau + Garis Biasa = Aman</div>
                    <div className="font-semibold text-emerald-900">Tanaman sudah dirawat. Tunggu jadwal berikutnya.</div>
                  </div>
                </div>
              </div>

              {/* Langkah Kerja */}
              <div className="space-y-3">
                <h3 className="font-extrabold text-lg">2. Cara Catat Perawatan</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-2xl bg-slate-100 border-2 border-slate-300">
                    <div className="text-3xl mb-2">1️⃣ 💧</div>
                    <div className="font-extrabold">Siram Tanaman</div>
                    <p className="text-sm font-semibold mt-1">Tekan tombol hijau "Sudah Disiram" setelah menyiram.</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-100 border-2 border-slate-300">
                    <div className="text-3xl mb-2">2️⃣ 🔍</div>
                    <div className="font-extrabold">Cek Hama & Daun</div>
                    <p className="text-sm font-semibold mt-1">Tekan "Cek Tanaman" dan unggah foto jika daun sakit.</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-100 border-2 border-slate-300">
                    <div className="text-3xl mb-2">3️⃣ ↩</div>
                    <div className="font-extrabold">Salah Tekan?</div>
                    <p className="text-sm font-semibold mt-1">Tekan tombol kuning "Batalkan" dalam 10 detik.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB DASHBOARD ADMIN & MONITORING JARAK JAUH
           =================================================================== */}
        {activeTab === 'admin' && currentUser.role === 'admin' && (
          <div className="space-y-5">
            {/* Ringkasan Statistik Kelompok */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl bg-white border-2 border-slate-300">
                <div className="text-sm font-bold text-slate-600">Total Tanaman</div>
                <div className="text-3xl font-extrabold mt-1">{plants.length}</div>
              </div>
              <div className="p-4 rounded-2xl bg-red-50 border-2 border-red-500 text-red-950">
                <div className="text-sm font-bold">❗ Terlambat / Berat</div>
                <div className="text-3xl font-extrabold mt-1">
                  {plants.filter(p => evaluatePlantStatus(p).code === 'RED').length}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-500 text-amber-950">
                <div className="text-sm font-bold">⚠ Jadwal Dekat</div>
                <div className="text-3xl font-extrabold mt-1">
                  {plants.filter(p => evaluatePlantStatus(p).code === 'YELLOW').length}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-500 text-emerald-950">
                <div className="text-sm font-bold">✔ Terawat Baik</div>
                <div className="text-3xl font-extrabold mt-1">
                  {plants.filter(p => evaluatePlantStatus(p).code === 'GREEN').length}
                </div>
              </div>
            </div>

            {/* Aksi Cepat Pendamping: Ekspor CSV & Pengaturan Koordinat */}
            <div className="p-5 rounded-3xl bg-white border-2 border-slate-300 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold">Kontrol Pendamping Jarak Jauh</h2>
                  <p className="text-sm font-semibold text-slate-600">Pantau seluruh anggota, kirim instruksi, & unduh laporan</p>
                </div>
                <button
                  onClick={exportToCSV}
                  className="min-h-[52px] px-5 rounded-2xl bg-indigo-700 hover:bg-indigo-800 text-white font-extrabold flex items-center justify-center gap-2 shadow"
                >
                  <Download className="w-5 h-5" />
                  <span>Unduh Laporan CSV</span>
                </button>
              </div>

              {/* Pengaturan Koordinat Cuaca Lahan */}
              <form 
                onSubmit={async (e) => {
                  e.preventDefault();
                  const formData = new FormData(e.target);
                  await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'location'), {
                    locationName: formData.get('locationName'),
                    lat: parseFloat(formData.get('lat')),
                    lon: parseFloat(formData.get('lon'))
                  });
                  showInstantFeedback('✔ Lokasi cuaca kelompok diperbarui', () => {});
                }}
                className="p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-extrabold mb-1">Nama Lokasi Lahan</label>
                  <input 
                    name="locationName" 
                    defaultValue={settings.locationName} 
                    required 
                    className="w-full min-h-[44px] px-3 rounded-xl border-2 border-slate-300 font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold mb-1">Latitude</label>
                  <input 
                    name="lat" 
                    type="number" 
                    step="any" 
                    defaultValue={settings.lat} 
                    required 
                    className="w-full min-h-[44px] px-3 rounded-xl border-2 border-slate-300 font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold mb-1">Longitude</label>
                  <input 
                    name="lon" 
                    type="number" 
                    step="any" 
                    defaultValue={settings.lon} 
                    required 
                    className="w-full min-h-[44px] px-3 rounded-xl border-2 border-slate-300 font-bold text-sm"
                  />
                </div>
                <button 
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-slate-800 text-white font-extrabold text-sm hover:bg-slate-900"
                >
                  Simpan Lokasi
                </button>
              </form>
            </div>

            {/* Tabel / Kartu Monitoring Semua Anggota */}
            <div className="p-5 rounded-3xl bg-white border-2 border-slate-300 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-xl font-extrabold">Daftar Tanaman & Kepatuhan Anggota</h3>
                <select
                  value={filterMember}
                  onChange={(e) => setFilterMember(e.target.value)}
                  className="min-h-[48px] px-4 rounded-xl border-2 border-slate-400 font-bold bg-white"
                >
                  <option value="ALL">Semua Anggota Kelompok</option>
                  {appUsers.filter(u => u.role === 'member').map(u => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-3">
                {filteredPlants.map(p => {
                  const st = evaluatePlantStatus(p);
                  return (
                    <div key={p.id} className="p-4 rounded-2xl border-2 border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${st.badgeClass}`}>
                            {st.icon} {st.label}
                          </span>
                          <span className="font-extrabold text-lg">{p.name}</span>
                          <span className="text-sm font-bold text-slate-600">({p.ownerName})</span>
                        </div>
                        <div className="text-sm font-semibold text-slate-700">
                          Terakhir siram: <b>{p.lastWatered}</b> (tiap {p.waterInterval} hari) • Pupuk: <b>{p.lastFertilized}</b>
                        </div>
                        {p.adminNote && (
                          <div className="text-sm font-bold text-indigo-800">📌 Pesan Anda: "{p.adminNote}"</div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          onClick={() => setAdminNotePlant(p)}
                          className="min-h-[48px] px-3.5 rounded-xl bg-indigo-100 hover:bg-indigo-200 border-2 border-indigo-600 text-indigo-950 font-extrabold flex items-center gap-1.5 text-sm"
                        >
                          <MessageSquare className="w-4 h-4" />
                          <span>Kirim Pesan</span>
                        </button>
                        <button
                          onClick={() => { setEditingPlant(p); setShowPlantForm(true); }}
                          className="min-h-[48px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-400 font-extrabold flex items-center gap-1.5 text-sm"
                        >
                          <Edit3 className="w-4 h-4" />
                          <span>Ubah Jadwal</span>
                        </button>
                        <button
                          onClick={async () => {
                            await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'plants', p.id));
                            showInstantFeedback(`🗑 Tanaman ${p.name} dihapus`, () => {});
                          }}
                          aria-label="Hapus Tanaman"
                          className="min-h-[48px] min-w-[48px] rounded-xl bg-red-100 hover:bg-red-200 border-2 border-red-600 text-red-900 flex items-center justify-center"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* =====================================================================
          NAVIGASI BAWAH MOBILE-FIRST (TOMBOL BESAR >= 48px)
         ===================================================================== */}
      <nav className={`fixed bottom-0 left-0 right-0 z-30 border-t-2 px-2 py-1.5 ${
        highContrast ? 'bg-white border-black' : 'bg-white border-slate-300 shadow-lg'
      }`}>
        <div className="max-w-xl mx-auto grid grid-cols-4 gap-1">
          <button
            onClick={() => setActiveTab('plants')}
            className={`min-h-[56px] rounded-2xl flex flex-col items-center justify-center font-extrabold text-xs sm:text-sm ${
              activeTab === 'plants' 
                ? (highContrast ? 'bg-black text-white' : 'bg-emerald-700 text-white') 
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Sprout className="w-6 h-6 mb-0.5" />
            <span>Tanaman</span>
          </button>

          <button
            onClick={() => setActiveTab('weather')}
            className={`min-h-[56px] rounded-2xl flex flex-col items-center justify-center font-extrabold text-xs sm:text-sm ${
              activeTab === 'weather' 
                ? (highContrast ? 'bg-black text-white' : 'bg-emerald-700 text-white') 
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <CloudRain className="w-6 h-6 mb-0.5" />
            <span>Cuaca</span>
          </button>

          <button
            onClick={() => setActiveTab('guide')}
            className={`min-h-[56px] rounded-2xl flex flex-col items-center justify-center font-extrabold text-xs sm:text-sm ${
              activeTab === 'guide' 
                ? (highContrast ? 'bg-black text-white' : 'bg-emerald-700 text-white') 
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-6 h-6 mb-0.5" />
            <span>Panduan</span>
          </button>

          {currentUser.role === 'admin' ? (
            <button
              onClick={() => setActiveTab('admin')}
              className={`min-h-[56px] rounded-2xl flex flex-col items-center justify-center font-extrabold text-xs sm:text-sm ${
                activeTab === 'admin' 
                  ? (highContrast ? 'bg-black text-white' : 'bg-indigo-700 text-white') 
                  : 'text-indigo-900 hover:bg-indigo-50'
              }`}
            >
              <ShieldCheck className="w-6 h-6 mb-0.5" />
              <span>Pendamping</span>
            </button>
          ) : (
            <button
              onClick={() => { setEditingPlant(null); setShowPlantForm(true); }}
              className="min-h-[56px] rounded-2xl flex flex-col items-center justify-center font-extrabold text-xs sm:text-sm text-emerald-900 hover:bg-emerald-50"
            >
              <Plus className="w-6 h-6 mb-0.5" />
              <span>Tambah</span>
            </button>
          )}
        </div>
      </nav>

      {/* =====================================================================
          MODAL 1: TAMBAH / EDIT PROFIL TANAMAN
         ===================================================================== */}
      {showPlantForm && (
        <PlantFormModal
          plant={editingPlant}
          currentUser={currentUser}
          appUsers={appUsers}
          onClose={() => setShowPlantForm(false)}
          onSave={async (data) => {
            if (editingPlant) {
              await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'plants', editingPlant.id), data);
              showInstantFeedback(`✔ Perubahan ${data.name} tersimpan`, () => {});
            } else {
              const newId = `plant-${Date.now()}`;
              await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'plants', newId), {
                id: newId,
                ...data,
                health: {
                  pest: { level: 'Tidak ada', desc: '' },
                  weed: { level: 'Tidak ada', desc: '' },
                  disease: { level: 'Tidak ada', desc: '' },
                  photo: '',
                  status: 'Sembuh',
                  updatedAt: getTodayWITA()
                }
              });
              showInstantFeedback(`✔ Tanaman baru ${data.name} ditambahkan`, () => {});
            }
            setShowPlantForm(false);
          }}
        />
      )}

      {/* =====================================================================
          MODAL 2: CEK TANAMAN (INDIKATOR HAMA, GULMA, PENYAKIT + FOTO)
         ===================================================================== */}
      {checkingPlant && (
        <HealthCheckModal
          plant={checkingPlant}
          currentUser={currentUser}
          onClose={() => setCheckingPlant(null)}
          onSave={async (healthData) => {
            const today = getTodayWITA();
            await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'plants', checkingPlant.id), {
              health: { ...healthData, updatedAt: today }
            });
            await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'activity_logs'), {
              plantId: checkingPlant.id,
              plantName: checkingPlant.name,
              userId: currentUser.id,
              userName: currentUser.name,
              action: `Cek Kesehatan (${healthData.status}): Hama ${healthData.pest.level}, Gulma ${healthData.weed.level}, Penyakit ${healthData.disease.level}`,
              date: today,
              timestamp: Date.now()
            });
            showInstantFeedback(`✔ Laporan kesehatan ${checkingPlant.name} tersimpan`, () => {});
            setCheckingPlant(null);
          }}
        />
      )}

      {/* =====================================================================
          MODAL 3: KIRIM PESAN INSTRUKSI ADMIN KE KARTU TANAMAN
         ===================================================================== */}
      {adminNotePlant && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 border-4 border-indigo-700">
            <h3 className="text-xl font-extrabold">📌 Kirim Instruksi Visual</h3>
            <p className="font-bold text-slate-600">Untuk: {adminNotePlant.name} ({adminNotePlant.ownerName})</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const note = new FormData(e.target).get('note');
                await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'plants', adminNotePlant.id), {
                  adminNote: note
                });
                showInstantFeedback('✔ Pesan instruksi terkirim ke kartu anggota', () => {});
                setAdminNotePlant(null);
              }}
              className="space-y-4"
            >
              <textarea
                name="note"
                rows={3}
                defaultValue={adminNotePlant.adminNote}
                placeholder="Contoh: Besok pagi semprot pestisida nabati ya"
                className="w-full p-3.5 rounded-2xl border-2 border-slate-400 font-bold"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdminNotePlant(null)}
                  className="min-h-[50px] rounded-xl border-2 border-slate-400 font-extrabold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[50px] rounded-xl bg-indigo-700 text-white font-extrabold"
                >
                  ✔ Kirim Pesan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 4: RIWAYAT AKTIVITAS & FOTO GEJALA TANAMAN
         ===================================================================== */}
      {detailPlant && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 border-4 border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-extrabold">📋 Riwayat: {detailPlant.name}</h3>
              <button
                onClick={() => setDetailPlant(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-200 flex items-center justify-center font-extrabold"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {detailPlant.health?.photo && (
              <div className="space-y-1">
                <div className="text-sm font-extrabold">Foto Kondisi / Gejala Terbaru:</div>
                <img 
                  src={detailPlant.health.photo} 
                  alt="Foto Gejala Tanaman" 
                  className="w-full max-h-60 object-cover rounded-2xl border-2 border-slate-300"
                />
              </div>
            )}

            <div className="space-y-2">
              <div className="font-extrabold">Catatan Aktivitas Kelompok:</div>
              {logs.filter(l => l.plantId === detailPlant.id).length === 0 ? (
                <p className="text-slate-600 font-semibold">Belum ada riwayat tercatat.</p>
              ) : (
                logs.filter(l => l.plantId === detailPlant.id).map(l => (
                  <div key={l.id} className="p-3 rounded-2xl bg-slate-100 border border-slate-300">
                    <div className="font-extrabold text-emerald-900">{l.action}</div>
                    <div className="text-xs font-bold text-slate-600 mt-0.5">
                      📅 {l.date} • Oleh: {l.userName}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// KOMPONEN MODAL TAMBAH / EDIT TANAMAN
// ============================================================================
function PlantFormModal({ plant, currentUser, appUsers, onClose, onSave }) {
  const today = getTodayWITA();
  const [name, setName] = useState(plant?.name || '');
  const [commodity, setCommodity] = useState(plant?.commodity || 'Cabai');
  const [ownerId, setOwnerId] = useState(plant?.ownerId || currentUser.id);
  const [waterInterval, setWaterInterval] = useState(plant?.waterInterval || 2);
  const [fertilizeInterval, setFertilizeInterval] = useState(plant?.fertilizeInterval || 14);
  const [photo, setPhoto] = useState(plant?.photo || '');

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const compressed = await compressImage(file);
      setPhoto(compressed);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const selectedOwner = appUsers.find(u => u.id === ownerId) || currentUser;
    onSave({
      name: name.trim(),
      commodity,
      ownerId: selectedOwner.id,
      ownerName: selectedOwner.name,
      waterInterval: Number(waterInterval),
      lastWatered: plant?.lastWatered || today,
      fertilizeInterval: Number(fertilizeInterval),
      lastFertilized: plant?.lastFertilized || today,
      adminNote: plant?.adminNote || '',
      photo: photo || getPlantSVG(commodity)
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 border-4 border-emerald-700">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-extrabold">{plant ? '✏ Ubah Data Tanaman' : '🌱 Tambah Tanaman Baru'}</h3>
          <button onClick={onClose} className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-200 flex items-center justify-center">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block font-extrabold mb-1">Nama Tanaman & Lokasi</label>
            <input
              type="text"
              required
              placeholder="Contoh: Cabai Rawit Bedengan 1"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[50px] px-4 rounded-xl border-2 border-slate-400 font-bold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-extrabold mb-1">Jenis Tanaman</label>
              <select
                value={commodity}
                onChange={(e) => setCommodity(e.target.value)}
                className="w-full min-h-[50px] px-3 rounded-xl border-2 border-slate-400 font-bold bg-white"
              >
                <option value="Cabai">🌶 Cabai</option>
                <option value="Tomat">🍅 Tomat</option>
                <option value="Sayur Daun">🥬 Sayur Daun</option>
                <option value="Terong">🍆 Terong</option>
                <option value="Lainnya">🌿 Lainnya</option>
              </select>
            </div>

            <div>
              <label className="block font-extrabold mb-1">Penanggung Jawab</label>
              <select
                value={ownerId}
                disabled={currentUser.role !== 'admin'}
                onChange={(e) => setOwnerId(e.target.value)}
                className="w-full min-h-[50px] px-3 rounded-xl border-2 border-slate-400 font-bold bg-white disabled:bg-slate-100"
              >
                {appUsers.map(u => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-extrabold mb-1">💧 Siram Tiap (Hari)</label>
              <input
                type="number"
                min={1}
                max={30}
                required
                value={waterInterval}
                onChange={(e) => setWaterInterval(e.target.value)}
                className="w-full min-h-[50px] px-4 rounded-xl border-2 border-slate-400 font-bold"
              />
            </div>
            <div>
              <label className="block font-extrabold mb-1">🌱 Pupuk Tiap (Hari)</label>
              <input
                type="number"
                min={1}
                max={90}
                required
                value={fertilizeInterval}
                onChange={(e) => setFertilizeInterval(e.target.value)}
                className="w-full min-h-[50px] px-4 rounded-xl border-2 border-slate-400 font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block font-extrabold mb-1">📷 Foto Tanaman (Opsional)</label>
            <label className="min-h-[52px] px-4 rounded-xl border-2 border-dashed border-emerald-700 bg-emerald-50 flex items-center justify-center gap-2 font-extrabold text-emerald-950 cursor-pointer">
              <Camera className="w-5 h-5" />
              <span>{photo ? 'Ganti Foto dari HP' : 'Ambil / Pilih Foto'}</span>
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
          </div>

          <button
            type="submit"
            className="w-full min-h-[54px] rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-lg"
          >
            ✔ Simpan Tanaman
          </button>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// KOMPONEN MODAL CEK HAMA, GULMA & PENYAKIT (CHECKLIST BERGAMBAR)
// ============================================================================
function HealthCheckModal({ plant, currentUser, onClose, onSave }) {
  const h = plant.health || {};
  const [pestLevel, setPestLevel] = useState(h.pest?.level || 'Tidak ada');
  const [weedLevel, setWeedLevel] = useState(h.weed?.level || 'Tidak ada');
  const [diseaseLevel, setDiseaseLevel] = useState(h.disease?.level || 'Tidak ada');
  const [photo, setPhoto] = useState(h.photo || '');
  const [status, setStatus] = useState(h.status || 'Aktif');

  const severities = [
    { id: 'Tidak ada', icon: '✔', label: 'Tidak ada', color: 'bg-emerald-100 border-emerald-600 text-emerald-950' },
    { id: 'Ringan', icon: '⚠', label: 'Ringan', color: 'bg-yellow-100 border-yellow-600 text-yellow-950' },
    { id: 'Sedang', icon: '🔶', label: 'Sedang', color: 'bg-orange-100 border-orange-600 text-orange-950' },
    { id: 'Berat', icon: '❗', label: 'Berat', color: 'bg-red-100 border-red-600 text-red-950' },
  ];

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const compressed = await compressImage(file);
      setPhoto(compressed);
    }
  };

  const renderCategory = (title, emoji, value, setter) => (
    <div className="p-3.5 rounded-2xl bg-slate-50 border-2 border-slate-200 space-y-2">
      <div className="font-extrabold text-lg flex items-center gap-2">
        <span>{emoji}</span>
        <span>{title}</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {severities.map(s => (
          <button
            key={s.id}
            type="button"
            onClick={() => setter(s.id)}
            className={`min-h-[50px] p-2 rounded-xl border-2 font-extrabold text-sm flex flex-col items-center justify-center transition ${
              value === s.id ? `${s.color} ring-2 ring-black scale-[1.02]` : 'bg-white border-slate-300 text-slate-700'
            }`}
          >
            <span className="text-lg">{s.icon}</span>
            <span>{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 border-4 border-amber-600">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-extrabold">🔍 Cek Tanaman: {plant.name}</h3>
          <button onClick={onClose} className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-200 flex items-center justify-center">
            <X className="w-6 h-6" />
          </button>
        </div>

        {renderCategory('Hama (Ulat, Kutu, Serangga)', '🐛', pestLevel, setPestLevel)}
        {renderCategory('Gulma (Rumput Liar)', '🌿', weedLevel, setWeedLevel)}
        {renderCategory('Penyakit (Daun Kuning / Jamur)', '🦠', diseaseLevel, setDiseaseLevel)}

        {/* Upload Foto Gejala dari HP */}
        <div className="space-y-2">
          <label className="block font-extrabold">📷 Foto Daun / Gejala (Agar Pendamping Bisa Lihat)</label>
          <label className="min-h-[54px] px-4 rounded-2xl border-2 border-dashed border-amber-700 bg-amber-50 flex items-center justify-center gap-2 font-extrabold text-amber-950 cursor-pointer">
            <Camera className="w-6 h-6" />
            <span>{photo ? 'Ganti Foto Gejala' : 'Ambil Foto dari Kamera HP'}</span>
            <input type="file" accept="image/*" capture="environment" onChange={handlePhoto} className="hidden" />
          </label>
          {photo && (
            <img src={photo} alt="Preview Gejala" className="w-full h-40 object-cover rounded-2xl border-2 border-slate-300" />
          )}
        </div>

        {/* Status Penanganan (Bisa Diubah Pendamping / Anggota) */}
        <div className="space-y-1">
          <label className="block font-extrabold">Status Penanganan:</label>
          <div className="grid grid-cols-3 gap-2">
            {['Aktif', 'Ditangani', 'Sembuh'].map(st => (
              <button
                key={st}
                type="button"
                onClick={() => setStatus(st)}
                className={`min-h-[48px] rounded-xl border-2 font-extrabold ${
                  status === st ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            const isHealthy = pestLevel === 'Tidak ada' && weedLevel === 'Tidak ada' && diseaseLevel === 'Tidak ada';
            onSave({
              pest: { level: pestLevel, desc: '' },
              weed: { level: weedLevel, desc: '' },
              disease: { level: diseaseLevel, desc: '' },
              photo,
              status: isHealthy ? 'Sembuh' : status
            });
          }}
          className="w-full min-h-[54px] rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-lg"
        >
          ✔ Simpan Laporan Kesehatan
        </button>
      </div>
    </div>
  );
}