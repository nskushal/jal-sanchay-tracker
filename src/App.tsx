/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Droplets, 
  Settings, 
  Plus, 
  BarChart3, 
  Info, 
  Home, 
  ArrowLeft,
  ChevronRight,
  TrendingDown,
  CloudRain,
  Waves,
  Lightbulb,
  LogOut,
  LogIn
} from 'lucide-react';
import { auth, db, loginWithGoogle, logout } from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  addDoc, 
  serverTimestamp,
  getDocFromServer
} from 'firebase/firestore';
import { handleFirestoreError, OperationType } from './lib/firestoreUtils';

// --- Constants ---
const RUNOFF_COEFFICIENT = 0.8;
const WATER_PER_PERSON_PER_DAY = 135;

// --- Types ---
interface UserConfig {
  roofArea: number;
  tankCapacity: number;
}

interface RainfallEntry {
  id: string;
  date: string;
  rainfallMm: number;
  litersSaved: number;
}

// --- Utils ---
const calculateLiters = (area: number, rainfall: number) => {
  return area * rainfall * 0.0929 * RUNOFF_COEFFICIENT;
};

// --- Components ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [config, setConfig] = useState<UserConfig | null>(null);
  const [entries, setEntries] = useState<RainfallEntry[]>([]);
  const [isInitializing, setIsInitializing] = useState(true);
  const [view, setView] = useState<'dashboard' | 'setup' | 'entry' | 'history' | 'tips'>('dashboard');

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (isInitializing) setIsInitializing(false);
    });
    return unsub;
  }, [isInitializing]);

  // Firestore connection test
  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        }
      }
    }
    testConnection();
  }, []);

  // Fetch user config & entries from Firestore
  useEffect(() => {
    if (!user) {
      setConfig(null);
      setEntries([]);
      return;
    }

    const configDocRef = doc(db, 'users', user.uid);
    const unsubConfig = onSnapshot(configDocRef, (snapshot) => {
      if (snapshot.exists()) {
        setConfig(snapshot.data() as UserConfig);
      } else {
        setConfig(null);
        setView('setup');
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
    });

    const entriesQuery = query(collection(db, 'users', user.uid, 'entries'), orderBy('date', 'desc'));
    const unsubEntries = onSnapshot(entriesQuery, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as RainfallEntry));
      setEntries(docs);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/entries`);
    });

    return () => {
      unsubConfig();
      unsubEntries();
    };
  }, [user]);

  // Derived state
  const totalSaved = useMemo(() => entries.reduce((acc, curr) => acc + curr.litersSaved, 0), [entries]);
  const savedToday = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return entries.filter(e => e.date === today).reduce((acc, curr) => acc + curr.litersSaved, 0);
  }, [entries]);

  const impactDays = totalSaved / WATER_PER_PERSON_PER_DAY;

  if (isInitializing) return (
    <div className="min-h-screen bg-mesh-gradient flex items-center justify-center">
      <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  if (!user) {
    return <LoginScreen />;
  }

  if (!config || view === 'setup') {
    return (
      <SetupScreen 
        initialConfig={config} 
        onSave={async (newConfig) => {
          try {
            await setDoc(doc(db, 'users', user.uid), {
              ...newConfig,
              updatedAt: serverTimestamp()
            });
            setView('dashboard');
          } catch (error) {
            handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
          }
        }} 
      />
    );
  }

  return (
    <div className="min-h-screen bg-mesh-gradient text-slate-900 font-sans flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-72 bg-white/60 backdrop-blur-2xl border-r border-slate-200/50 flex-col p-8 h-screen sticky top-0">
        <div className="flex items-center gap-3 mb-10">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200">
            <Droplets size={24} />
          </div>
          <span className="font-bold text-xl tracking-tight text-slate-800">Jal-Sanchay</span>
        </div>
        
        <div className="flex items-center gap-3 p-3 bg-white/40 rounded-2xl border border-white/40 mb-8 overflow-hidden">
          {user.photoURL && <img src={user.photoURL} alt={user.displayName || ''} className="w-10 h-10 rounded-full" referrerPolicy="no-referrer" />}
          <div className="truncate flex-1">
            <p className="text-xs font-bold text-slate-900 truncate">{user.displayName}</p>
            <p className="text-[10px] text-slate-500 truncate">{user.email}</p>
          </div>
        </div>

        <nav className="space-y-2">
          <SidebarLink active={view === 'dashboard'} onClick={() => setView('dashboard')} icon={<Home size={20} />} label="Dashboard" />
          <SidebarLink active={view === 'history'} onClick={() => setView('history')} icon={<BarChart3 size={20} />} label="Monthly Reports" />
          <SidebarLink active={view === 'tips'} onClick={() => setView('tips')} icon={<Lightbulb size={20} />} label="Harvesting Tips" />
        </nav>

        <div className="mt-auto space-y-4">
          <div className="p-4 bg-slate-50/50 backdrop-blur rounded-2xl border border-white/50">
            <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest mb-2">Configuration</p>
            <div className="text-sm text-slate-700 space-y-1">
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-slate-500">Roof Area:</span> 
                <span className="font-mono font-bold">{config.roofArea}m²</span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-slate-500">Tank Cap:</span> 
                <span className="font-mono font-bold">{config.tankCapacity.toLocaleString()}L</span>
              </div>
              <button 
                onClick={() => setView('setup')}
                className="w-full mt-3 py-1.5 text-xs text-blue-600 font-bold border border-blue-100 rounded-lg bg-white hover:bg-blue-50 transition-colors"
              >
                Edit Setup
              </button>
            </div>
          </div>
          
          <button 
            onClick={logout}
            className="w-full flex items-center gap-3 p-3 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all font-bold"
          >
            <LogOut size={20} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden bg-white/60 backdrop-blur-xl border-b border-slate-100 p-5 flex justify-between items-center sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white">
            <Droplets size={18} />
          </div>
          <h1 className="text-lg font-bold tracking-tight">Jal-Sanchay</h1>
        </div>
        <div className="flex items-center gap-2">
          {user.photoURL && <img src={user.photoURL} alt="" className="w-8 h-8 rounded-full" referrerPolicy="no-referrer" />}
          <button 
            onClick={() => setView('setup')}
            className="p-2 text-slate-400 hover:text-slate-900 transition-colors"
          >
            <Settings size={20} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 p-6 lg:p-12 max-w-5xl mx-auto w-full pb-28 lg:pb-12">
        <AnimatePresence mode="wait">
          {view === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              {/* Header Bar */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h2 className="text-3xl font-bold text-slate-900 tracking-tight leading-tight">Welcome, {user.displayName?.split(' ')[0]}</h2>
                  <p className="text-slate-500 font-medium">Monitoring your harvesting efficiency</p>
                </div>
                <button 
                  onClick={() => setView('entry')}
                  className="px-6 py-3.5 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  <Plus size={20} />
                  Log Rainfall
                </button>
              </div>

              {/* Quick Stats Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatCard 
                  label="Rainfall Today" 
                  value={entries.find(e => e.date === new Date().toISOString().split('T')[0])?.rainfallMm || 0}
                  unit="mm"
                  color="bg-blue-400"
                />
                <StatCard 
                  label="Liters Saved Today" 
                  value={savedToday}
                  unit="L"
                  color="bg-blue-600"
                  highlight
                />
                <StatCard 
                  label="Total Water Saved" 
                  value={totalSaved}
                  unit="L"
                  color="bg-slate-300"
                />
              </div>

              {/* Central Section */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Tank Visualization */}
                <div className="lg:col-span-5 bg-white/80 backdrop-blur-xl rounded-[2.5rem] border border-slate-100 p-10 flex flex-col items-center justify-center relative overflow-hidden shadow-xl shadow-slate-200/20">
                  <p className="text-center text-slate-400 font-bold uppercase tracking-widest text-[10px] mb-8 font-mono">Current Reserves</p>
                  
                  <div className="w-52 h-72 border-4 border-slate-100 rounded-t-3xl rounded-b-[48px] relative p-1 flex items-end bg-slate-50/50 shadow-inner">
                    {/* Water Level Visual */}
                    <motion.div 
                      key="water-level"
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.min((totalSaved % config.tankCapacity) / config.tankCapacity * 100, 100)}%` }}
                      className="w-full bg-blue-500 rounded-b-[40px] relative transition-all"
                    >
                      <div className="absolute top-0 left-0 right-0 h-4 bg-blue-400/50 blur-[4px] -translate-y-1/2 overflow-hidden">
                        <div className="w-[200%] h-full bg-white/20 animate-[wave_3s_infinite_linear]" />
                      </div>
                    </motion.div>

                    {/* Percentage Label */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center z-10 pointer-events-none">
                      <span className="text-5xl font-black text-slate-800 tracking-tighter">
                        {Math.round((totalSaved % config.tankCapacity) / config.tankCapacity * 100)}%
                      </span>
                      <span className="text-[10px] text-slate-500 font-black uppercase mt-2 tracking-widest bg-white/80 px-2 py-0.5 rounded-full border border-slate-100">
                        {Math.round(totalSaved % config.tankCapacity).toLocaleString()} / {config.tankCapacity.toLocaleString()}L
                      </span>
                    </div>
                  </div>
                </div>

                {/* Impact and Mini Trend */}
                <div className="lg:col-span-7 flex flex-col gap-6">
                  {/* Impact Score Card */}
                  <div className="bg-blue-600 rounded-[2.5rem] p-10 text-white flex items-center justify-between shadow-xl shadow-blue-100 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 blur-3xl -translate-y-1/2 translate-x-1/2 rounded-full" />
                    <div className="relative z-10">
                      <p className="text-blue-100 font-bold text-xs uppercase tracking-widest mb-3">Resource Security</p>
                      <h3 className="text-4xl font-black tracking-tight">{impactDays.toFixed(1)} Days Saved</h3>
                      <p className="text-blue-200/80 text-sm mt-3 leading-relaxed max-w-[280px] font-medium">
                        Based on standard consumption metrics for your region.
                      </p>
                    </div>
                    <div className="hidden sm:flex w-24 h-24 bg-blue-500/50 rounded-full items-center justify-center border-8 border-blue-400/30 relative z-10">
                       <Home size={40} />
                    </div>
                  </div>

                  {/* Monthly Mini Trend Placeholder */}
                  <div className="flex-1 bg-white/80 backdrop-blur-xl rounded-[2.5rem] border border-slate-100 p-8 shadow-xl shadow-slate-200/20">
                    <div className="flex justify-between items-center mb-8">
                      <h4 className="font-bold text-slate-800">Weekly Performance</h4>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Harvested Liters</span>
                    </div>
                    <div className="flex items-end justify-between h-32 gap-3 px-2">
                      {[40, 65, 85, 55, 30].map((h, i) => (
                        <div key={i} className="group relative flex-1">
                          <motion.div 
                            initial={{ height: 0 }}
                            animate={{ height: `${h}%` }}
                            className={`w-full rounded-t-xl transition-all ${i === 2 ? 'bg-blue-600' : 'bg-slate-100 group-hover:bg-blue-100/50'}`}
                          />
                          <div className="text-center mt-3 text-[10px] font-bold text-slate-400">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][i]}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'entry' && (
            <EntryScreen 
              area={config.roofArea}
              onCancel={() => setView('dashboard')}
              onSave={async (liters, rainfall) => {
                const today = new Date().toISOString().split('T')[0];
                try {
                  await addDoc(collection(db, 'users', user.uid, 'entries'), {
                    date: today,
                    rainfallMm: rainfall,
                    litersSaved: liters,
                    createdAt: serverTimestamp()
                  });
                  setView('dashboard');
                } catch (error) {
                  handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/entries`);
                }
              }}
            />
          )}

          {view === 'history' && (
            <HistoryScreen entries={entries} onBack={() => setView('dashboard')} />
          )}

          {view === 'tips' && (
            <TipsScreen onBack={() => setView('dashboard')} />
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="fixed lg:hidden bottom-0 left-0 right-0 bg-white/90 backdrop-blur-xl border-t border-slate-100 px-6 py-4 pb-8 flex justify-between z-50 shadow-[0_-10px_40px_rgba(30,41,59,0.08)]">
        <NavButton active={view === 'dashboard'} onClick={() => setView('dashboard')} icon={<Home size={22} />} label="Dash" />
        <NavButton active={view === 'history'} onClick={() => setView('history')} icon={<BarChart3 size={22} />} label="Logs" />
        <NavButton active={view === 'tips'} onClick={() => setView('tips')} icon={<Lightbulb size={22} />} label="Tips" />
        <button 
          onClick={logout}
          className="flex flex-col items-center gap-1.5 px-6 py-1 text-slate-400"
        >
          <div className="p-2">
            <LogOut size={22} />
          </div>
          <span className="text-[10px] uppercase tracking-widest font-medium">Exit</span>
        </button>
      </nav>
    </div>
  );
}

function LoginScreen() {
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      await loginWithGoogle();
    } catch (error) {
      console.error(error);
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-mesh-gradient flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-white/90 backdrop-blur-3xl p-12 rounded-[3.5rem] shadow-2xl border border-white text-center space-y-10"
      >
        <div className="space-y-6">
          <div className="w-24 h-24 bg-blue-600 rounded-[2rem] flex items-center justify-center mx-auto shadow-2xl shadow-blue-100 text-white">
            <Droplets size={48} />
          </div>
          <div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tighter">Jal-Sanchay</h1>
            <p className="text-slate-500 font-medium mt-3 leading-relaxed">
              Your smart companion for monitoring local water harvesting efficiency.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <button 
            onClick={handleLogin}
            disabled={isLoggingIn}
            className="w-full bg-slate-900 text-white py-5 rounded-2xl font-black text-lg shadow-xl shadow-slate-200 flex items-center justify-center gap-3 hover:bg-slate-800 transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {isLoggingIn ? (
              <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <LogIn size={20} />
                Continue with Google
              </>
            )}
          </button>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">
            Securely track your impact
          </p>
        </div>

        <div className="pt-6 border-t border-slate-100 grid grid-cols-2 gap-4">
          <div className="text-center">
            <p className="text-xl font-black text-blue-600">80%</p>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Efficiency</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-black text-blue-600">Live</p>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tracking</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`flex flex-col items-center gap-1.5 px-6 py-1 rounded-2xl transition-all ${active ? 'text-blue-600 font-bold' : 'text-slate-400 font-medium'}`}
    >
      <div className={`p-2 rounded-xl transition-colors ${active ? 'bg-blue-50' : ''}`}>
        {icon}
      </div>
      <span className="text-[10px] uppercase tracking-widest">{label}</span>
    </button>
  );
}

function SidebarLink({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-3 p-3 rounded-xl font-bold transition-all ${
        active 
          ? 'bg-blue-50 text-blue-700 shadow-sm border border-blue-100/50' 
          : 'text-slate-500 hover:bg-slate-50 border border-transparent'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function StatCard({ label, value, unit, color, highlight = false }: { label: string, value: number, unit: string, color: string, highlight?: boolean }) {
  return (
    <div className="bg-white/80 backdrop-blur-xl p-6 rounded-[2rem] border border-white shadow-xl shadow-slate-200/20 transition-all hover:scale-[1.02] group">
      <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mb-2 font-mono">{label}</p>
      <h3 className={`text-3xl font-black tracking-tighter ${highlight ? 'text-blue-600' : 'text-slate-900'}`}>
        <span>{value.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
        <span className="text-lg font-bold text-slate-300 ml-1.5">{unit}</span>
      </h3>
      <div className={`mt-4 h-1.5 w-12 rounded-full ${color} group-hover:w-full transition-all duration-500`} />
    </div>
  );
}

function SetupScreen({ initialConfig, onSave }: { initialConfig: UserConfig | null, onSave: (config: UserConfig) => void }) {
  const [roofArea, setRoofArea] = useState(initialConfig?.roofArea?.toString() || '');
  const [tankCapacity, setTankCapacity] = useState(initialConfig?.tankCapacity?.toString() || '');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const areaVal = parseFloat(roofArea);
    const tankVal = parseFloat(tankCapacity);

    if (isNaN(areaVal) || isNaN(tankVal) || areaVal <= 0 || tankVal <= 0) {
      setError('Values must be positive numbers');
      return;
    }

    onSave({ roofArea: areaVal, tankCapacity: tankVal });
  };

  return (
    <div className="min-h-screen bg-mesh-gradient flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-white/90 backdrop-blur-2xl p-10 rounded-[3rem] shadow-2xl border border-white"
      >
        <div className="mb-10 text-center">
          <div className="bg-blue-600 text-white w-20 h-20 rounded-[2rem] flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-blue-100">
            <Droplets size={40} />
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Setup Tracker</h1>
          <p className="text-slate-400 mt-2 font-medium">Configure your local harvesting system</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1 mb-2">Roof Area (sq m)</label>
              <input 
                type="number"
                value={roofArea}
                onChange={(e) => setRoofArea(e.target.value)}
                placeholder="0"
                className="w-full bg-slate-50 border-2 border-transparent focus:border-blue-600 focus:bg-white p-5 rounded-2xl outline-none transition-all font-mono font-bold text-xl"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1 mb-2">Tank Capacity (Liters)</label>
              <input 
                type="number"
                value={tankCapacity}
                onChange={(e) => setTankCapacity(e.target.value)}
                placeholder="0"
                className="w-full bg-slate-50 border-2 border-transparent focus:border-blue-600 focus:bg-white p-5 rounded-2xl outline-none transition-all font-mono font-bold text-xl"
                required
              />
            </div>
          </div>
          {error && <p className="text-red-500 text-sm font-bold text-center px-4">{error}</p>}
          <button 
            type="submit"
            className="w-full bg-blue-600 text-white py-5 rounded-2xl font-black text-lg shadow-xl shadow-blue-200 hover:bg-blue-700 active:scale-[0.98] transition-all mt-4"
          >
            {initialConfig ? 'Update System' : 'Let\'s Start'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}

function EntryScreen({ area, onCancel, onSave }: { area: number, onCancel: () => void, onSave: (liters: number, rainfall: number) => void }) {
  const [rainfall, setRainfall] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(rainfall);
    if (isNaN(val) || val < 0) {
      setError('Please enter a valid amount');
      return;
    }
    const liters = calculateLiters(area, val);
    onSave(liters, val);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white/90 backdrop-blur-2xl p-10 rounded-[2.5rem] shadow-2xl border border-white max-w-2xl mx-auto"
    >
      <div className="flex justify-between items-center mb-10">
        <div>
          <h2 className="text-3xl font-black tracking-tight underline decoration-blue-600/30 underline-offset-8">Log Rainfall</h2>
          <p className="text-slate-400 mt-2 font-medium">Daily input measured in millimeters</p>
        </div>
        <button onClick={onCancel} className="bg-slate-50 p-3 rounded-full text-slate-300 hover:text-slate-900 transition-colors">
          <Plus size={24} className="rotate-45" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="bg-[#F8FAFC] p-10 rounded-[2rem] border border-slate-100 transition-colors focus-within:bg-blue-50/30">
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] text-center mb-4">Measurement (mm)</label>
          <input 
            type="number"
            autoFocus
            value={rainfall}
            onChange={(e) => setRainfall(e.target.value)}
            placeholder="0.0"
            className="w-full text-7xl font-black text-center bg-transparent outline-none font-mono text-slate-900 placeholder:text-slate-200"
            required
            step="0.1"
          />
        </div>
        
        {rainfall && !isNaN(parseFloat(rainfall)) && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-blue-50/50 p-6 rounded-2xl text-center border border-blue-100/50"
          >
            <p className="text-[10px] text-blue-600 font-black uppercase tracking-widest mb-1">Estimated Yield</p>
            <p className="text-4xl text-blue-600 font-black tracking-tighter">
              {calculateLiters(area, parseFloat(rainfall)).toFixed(1)} <span className="text-xl font-bold opacity-60">Liters</span>
            </p>
          </motion.div>
        )}

        <div className="flex gap-4">
          <button 
            type="button"
            onClick={onCancel}
            className="flex-1 bg-slate-100 text-slate-600 py-5 rounded-2xl font-black text-lg transition-colors hover:bg-slate-200"
          >
            Cancel
          </button>
          <button 
            type="submit"
            className="flex-[2] bg-blue-600 text-white py-5 rounded-2xl font-black text-lg shadow-xl shadow-blue-100 hover:bg-blue-700 active:scale-95 transition-all"
          >
             Confirm Log
          </button>
        </div>
      </form>
    </motion.div>
  );
}

function HistoryScreen({ entries, onBack }: { entries: RainfallEntry[], onBack: () => void }) {
  const currentMonth = new Date().toLocaleString('default', { month: 'long' });
  const monthlyTotal = useMemo(() => {
    const now = new Date();
    return entries
      .filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((acc, curr) => acc + curr.litersSaved, 0);
  }, [entries]);

  return (
    <motion.div
      key="history"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="space-y-8"
    >
      <div className="flex items-center gap-6 mb-4">
        <button onClick={onBack} className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm hover:scale-105 transition-transform">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h2 className="text-3xl font-black tracking-tight text-slate-900">Activity Logs</h2>
          <p className="text-slate-400 font-medium">{currentMonth} Tracking Status</p>
        </div>
      </div>

      <div className="bg-white/80 backdrop-blur-xl p-10 rounded-[2.5rem] border border-white shadow-xl shadow-slate-200/20">
        <div className="flex justify-between items-center mb-8">
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Efficiency Rating</p>
            <div className="flex items-baseline gap-2">
              <p className="text-5xl font-black text-slate-900 tracking-tighter">{monthlyTotal.toFixed(0)}L</p>
              <div className="px-2 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-black rounded-lg border border-emerald-100 uppercase tracking-wider">Harvested</div>
            </div>
          </div>
          <div className="bg-blue-600 text-white p-5 rounded-[2rem] shadow-xl shadow-blue-100">
            <BarChart3 size={32} />
          </div>
        </div>
        <div className="h-4 bg-slate-50 rounded-full overflow-hidden border border-slate-100">
           <div className="h-full bg-blue-600 rounded-full w-[70%]" />
        </div>
        <p className="mt-4 text-xs font-bold text-slate-400 text-center uppercase tracking-widest">Growth trend established</p>
      </div>

      <div className="space-y-4">
        <h3 className="font-black text-slate-400 uppercase tracking-[0.2em] text-[10px] px-2">Timeline</h3>
        {entries.length === 0 ? (
          <div className="text-center p-20 bg-white rounded-[2.5rem] border-2 border-dashed border-slate-100">
            <div className="w-16 h-16 bg-slate-50 text-slate-200 rounded-full flex items-center justify-center mx-auto mb-4">
              <CloudRain size={32} />
            </div>
            <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">No records found</p>
          </div>
        ) : (
          entries.map(entry => (
            <div key={entry.id} className="bg-white/70 backdrop-blur-lg p-6 rounded-[2rem] flex justify-between items-center border border-white shadow-lg shadow-slate-200/10 hover:scale-[1.01] transition-transform">
              <div className="flex items-center gap-6">
                <div className="bg-blue-50 text-blue-600 p-3.5 rounded-2xl">
                  <CloudRain size={24} />
                </div>
                <div>
                  <p className="font-black text-slate-900 tracking-tight">{new Date(entry.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5">{entry.rainfallMm}mm Intensity</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-black text-blue-600 tracking-tighter">+{entry.litersSaved.toFixed(0)}L</p>
                <div className="h-1 w-8 bg-blue-600/20 ml-auto mt-1 rounded-full" />
              </div>
            </div>
          ))
        )}
      </div>
    </motion.div>
  );
}

function TipsScreen({ onBack }: { onBack: () => void }) {
  const tips = [
    { title: "Gutter Purity", desc: "Keep gutters debris-free to prevent stagnation and toxin buildup in your yield.", icon: <Waves size={24} /> },
    { title: "Filtration Strategy", desc: "A dual-mesh intake system removes 95% of physical roof contaminants.", icon: <ArrowLeft size={24} className="rotate-90" /> },
    { title: "First Flush Logic", desc: "Manually divert initial rainfall bytes to ensure only the cleanest water enters storage.", icon: <Droplets size={24} /> },
    { title: "Structure Integrity", desc: "Biannual tank audits prevent micro-cracks and potential local water wastage.", icon: <Info size={24} /> }
  ];

  return (
    <motion.div
      key="tips"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="space-y-8"
    >
      <div className="flex items-center gap-6 mb-4">
        <button onClick={onBack} className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm hover:scale-105 transition-transform">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h2 className="text-3xl font-black tracking-tight text-slate-900">Efficiency Guide</h2>
          <p className="text-slate-400 font-medium">Optimization techniques for your system</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {tips.map((tip, i) => (
          <div key={i} className="bg-white/80 backdrop-blur-xl p-8 rounded-[2.5rem] border border-white shadow-xl shadow-slate-200/20 hover:border-blue-100 transition-colors group">
            <div className="bg-slate-50 text-slate-400 p-5 w-fit rounded-2xl mb-6 group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
              {tip.icon}
            </div>
            <h3 className="font-black text-xl mb-3 tracking-tight text-slate-900">{tip.title}</h3>
            <p className="text-slate-500 text-sm leading-relaxed font-medium">{tip.desc}</p>
          </div>
        ))}
      </div>

      <div className="bg-slate-900 text-white p-12 rounded-[3rem] text-center space-y-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 blur-[80px] -translate-y-1/2 translate-x-1/2 rounded-full" />
        <div className="bg-white/10 w-20 h-20 rounded-full flex items-center justify-center mx-auto relative z-10">
          <Lightbulb size={40} className="text-blue-400 animate-pulse" />
        </div>
        <div className="relative z-10 space-y-3">
          <h3 className="text-2xl font-black tracking-tight">Become a Water Guardian</h3>
          <p className="text-slate-400 text-sm font-medium max-w-sm mx-auto leading-relaxed">
            Your conservation efforts directly impact ground-water security for your local ecosystem.
          </p>
        </div>
      </div>
    </motion.div>
  );
}
