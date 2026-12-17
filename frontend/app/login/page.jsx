"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "../../components/Branding";

const GROUP = "GROUP"; // login Direktur Operasional untuk seluruh grup, tanpa memilih plant
const DIREKSI = "DIREKSI"; // review acara: baca semua laporan + isi arahan, PIN dibuat super admin
const noDept = (v) => v === GROUP || v === DIREKSI;

export default function LoginPage() {
  const router = useRouter();
  
  // State Mode Login: "passcode" (Divisi Plant) atau "email" (Super Admin)
  const [loginMode, setLoginMode] = useState("passcode");

  // State Form Email Login (DIKOSONGKAN AGAR TIDAK KEBAWA TERISI OTOMATIS)
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // State Form Passcode Login
  const [plants, setPlants] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedPlant, setSelectedPlant] = useState("");
  const [selectedDept, setSelectedDept] = useState("");
  const [accessCode, setAccessCode] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Load daftar Plant saat mode passcode aktif
  useEffect(() => {
    if (loginMode === "passcode") {
      fetch("/api/plants")
        .then(res => res.json())
        .then(data => {
          const plantList = Array.isArray(data) ? data : (data.data || data.plants || []);
          setPlants(plantList);
        })
        .catch(err => console.error("Gagal load plant:", err));
    }
  }, [loginMode]);

  // Load daftar Departemen otomatis saat Plant dipilih
  useEffect(() => {
    if (!selectedPlant || noDept(selectedPlant)) {
      setDepartments([]);
      setSelectedDept("");
      return;
    }

    fetch(`/api/plants/${selectedPlant}/departments`)
      .then(res => res.json())
      .then(data => {
        const deptList = Array.isArray(data) ? data : (data.data || data.departments || []);
        // laporan Direktur Operasional di holding = laporan grup: masuknya lewat pilihan "Ekasurya Group"
        const holding = plants.find(p => p.id === selectedPlant)?.isHolding;
        setDepartments(holding ? deptList.filter(d => !/direktur operasional/i.test(d.name || "")) : deptList);
      })
      .catch(err => console.error("Gagal load departemen:", err));
  }, [selectedPlant, plants]);

  // Handler Login Email (Super Admin)
  async function handleEmailLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login gagal, cek email/password");

      saveSessionAndRedirect(data);
    } catch (err) {
      setError(err.message || "Gagal terhubung ke server.");
      setLoading(false);
    }
  }

  // Handler Login Passcode (Plant & Divisi)
  async function handlePasscodeLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login-passcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(selectedPlant === DIREKSI ? { direksi: true, accessCode } : selectedPlant === GROUP
          ? { group: true, accessCode }
          : { plantId: selectedPlant, departmentId: selectedDept, accessCode }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal login dengan passcode");

      saveSessionAndRedirect(data);
    } catch (err) {
      setError(err.message || "Kode Akses atau Plant/Divisi salah");
      setLoading(false);
    }
  }

  // Helper Simpan Sesi & Redirect
  function saveSessionAndRedirect(data) {
    localStorage.setItem("accessToken", data.accessToken);
    localStorage.setItem("refreshToken", data.refreshToken);
    try { sessionStorage.removeItem("sambutan"); } catch {} // sambutan direksi tampil lagi setiap login
    
    const loggedUser = data.user || data;
    localStorage.setItem("user", JSON.stringify({
      ...loggedUser,
      departmentId: loggedUser.departmentId || loggedUser.departments?.[0]?.departmentId || loggedUser.department?.id
    }));

    router.push(loggedUser.role === "REVIEWER" ? "/presentation/review" : "/dashboard");
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg p-4">
      <div className="bg-card border border-line rounded-2xl p-8 w-full max-w-md space-y-5">
        <div className="flex justify-center mb-1"><BrandLogo size={44} /></div>
        <h1 className="text-lg font-bold text-center text-white">Masuk — Kickoff & EOY Reporting</h1>

        {/* Tab Switcher Mode Login */}
        <div className="flex bg-bg2 p-1 rounded-lg border border-line text-xs font-medium">
          <button
            type="button"
            onClick={() => { setLoginMode("passcode"); setError(""); }}
            className={`flex-1 py-2 rounded-md transition ${loginMode === "passcode" ? "bg-accent text-bg font-bold" : "text-sub hover:text-white"}`}
          >
            PIN Divisi / Plant
          </button>
          <button
            type="button"
            onClick={() => { setLoginMode("email"); setError(""); }}
            className={`flex-1 py-2 rounded-md transition ${loginMode === "email" ? "bg-accent text-bg font-bold" : "text-sub hover:text-white"}`}
          >
            Super Admin (Email)
          </button>
        </div>

        {error && <p className="text-red-400 text-xs bg-red-500/10 p-2.5 rounded border border-red-500/20">{error}</p>}

        {/* FORM 1: LOGIN PASSCODE / PIN DIVISI */}
        {loginMode === "passcode" ? (
          <form onSubmit={handlePasscodeLogin} className="space-y-4" autoComplete="off">
            <div>
              <label className="block text-xs text-sub mb-1">Pilih Plant / Cabang</label>
              <select
                value={selectedPlant}
                onChange={(e) => setSelectedPlant(e.target.value)}
                className="w-full bg-bg2 border border-line rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent"
                required
                autoComplete="off"
              >
                <option value="">-- Pilih Plant --</option>
                {plants.some((plant) => plant.isHolding) && <option value={GROUP}>Ekasurya Group (semua plant)</option>}
                <option value={DIREKSI}>Direksi (review acara)</option>
                {plants.map((plant) => (
                  <option key={plant.id} value={plant.id}>
                    {plant.name} ({plant.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-sub mb-1">Pilih Divisi / Departemen</label>
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full bg-bg2 border border-line rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent"
                required={!noDept(selectedPlant)}
                disabled={!selectedPlant || noDept(selectedPlant)}
                autoComplete="off"
              >
                <option value="">{selectedPlant === DIREKSI ? "Semua laporan" : selectedPlant === GROUP ? "Direktur Operasional" : "-- Pilih Divisi --"}</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-sub mb-1">Passcode / PIN Akses</label>
              <input
                type="password"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                placeholder="Contoh: CKR-01-FINAN-2026"
                className="w-full bg-bg2 border border-line rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent font-mono"
                required
                autoComplete="new-password"
              />
            </div>

            <button 
              disabled={loading}
              className="w-full bg-accent text-bg font-semibold rounded-lg py-2.5 text-sm transition-opacity hover:opacity-90 disabled:opacity-50 mt-2 cursor-pointer"
            >
              {loading ? "Memproses..." : "Masuk Sesi Divisi"}
            </button>
          </form>
        ) : (
          /* FORM 2: LOGIN EMAIL (SUPER ADMIN) - KOSONG TANPA DEFAULT VALUE */
          <form onSubmit={handleEmailLogin} className="space-y-4" autoComplete="off">
            <div>
              <label className="block text-xs text-sub mb-1">Email Administrator</label>
              <input 
                className="w-full bg-bg2 border border-line rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent" 
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)} 
                placeholder="Masukkan email admin..." 
                required 
                autoComplete="off"
              />
            </div>

            <div>
              <label className="block text-xs text-sub mb-1">Password</label>
              <input 
                className="w-full bg-bg2 border border-line rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent" 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)} 
                placeholder="Masukkan password..." 
                required 
                autoComplete="new-password"
              />
            </div>

            <button 
              disabled={loading}
              className="w-full bg-accent text-bg font-semibold rounded-lg py-2.5 text-sm transition-opacity hover:opacity-90 disabled:opacity-50 mt-2 cursor-pointer"
            >
              {loading ? "Sedang masuk..." : "Login Admin"}
            </button>
          </form>
        )}
      </div>
    </div> 
  );
}