import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import { collection, addDoc, query, orderBy, limit, onSnapshot } from "firebase/firestore";
import {
  getFirebaseAuth,
  getFirebaseDb,
  hasFirebaseConfig,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from "@/lib/firebase";
import {
  Store,
  ShoppingBag,
  Bike,
  ClipboardList,
  MapPin,
  Clock,
  Plus,
  Minus,
  CheckCircle2,
  Truck,
  User as UserIcon,
  Search,
  Sparkles,
  Package,
  Pill,
  Utensils,
  ChevronRight,
  Pencil,
  ArrowRight,
  Sun,
  Moon,
  CreditCard,
  Building2,
  Trash2,
  Edit3,
  ShieldCheck,
  LogOut,
  LogIn,
  Store as StoreIcon,
  Percent,
  ShieldAlert,
  CheckCircle,
  XCircle,
  UserCheck,
  Wallet,
  Map as MapIcon,
  Bell,
  Award,
  Zap,
  Navigation,
  Compass,
  Star,
  History,
  TrendingUp,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Acámbaro Go" },
      {
        name: "description",
        content: "Mandados, locales comerciales y entregas a domicilio en Acámbaro, Gto.",
      },
      { property: "og:title", content: "Acámbaro Go" },
      {
        property: "og:description",
        content: "Mandados, locales comerciales y entregas a domicilio en Acámbaro, Gto.",
      },
    ],
  }),
  component: AcambaroGoApp,
});

type Product = {
  id: string;
  localId: string;
  name: string;
  price: number;
  available: boolean;
};

type LocalStore = {
  id: string;
  name: string;
  kind: string;
  hours: string;
  image: string;
  ownerEmail?: string;
  commissionRate?: number;
};

type Driver = {
  id: string;
  name: string;
  phone: string;
  vehicle: "Moto" | "Bicicleta" | "Automóvil";
  plate: string;
  ine: string;
  status: "pendiente" | "aprobado" | "suspendido";
  rating: number;
  totalDeliveries: number;
  balance: number;
};

type CartItem = {
  product: Product;
  localId: string;
  localName: string;
  qty: number;
};

type Order = {
  id: string;
  userId: string;
  kind: "local" | "mandado" | "moto";
  localName?: string;
  items?: { name: string; price: number; qty: number }[];
  detail?: string;
  origin?: string;
  destination?: string;
  address: string;
  total: number;
  commission: number;
  storeEarnings: number;
  driverEarnings: number;
  status: "Pendiente" | "Preparando" | "En camino" | "Entregado";
  driver?: string;
  paymentMethod: "efectivo" | "stripe" | "spei";
  rating?: number;
  review?: string;
  createdAt: string;
};

const SERVICE_FEE_MXN = 5;

const DELIVERY_ZONES = [
  {
    id: "zona1",
    label: "Zona 1",
    shipping: 25,
    driverPay: 18,
    shippingText: "$25",
    driverPayText: "$18",
  },
  {
    id: "zona2",
    label: "Zona 2",
    shipping: 30,
    driverPay: 22,
    shippingText: "$30",
    driverPayText: "$22",
  },
  {
    id: "zona3",
    label: "Zona 3",
    shipping: 35,
    driverPay: 28,
    shippingText: "$35–$40",
    driverPayText: "$28–$32",
  },
] as const;

type DeliveryZoneId = (typeof DELIVERY_ZONES)[number]["id"];

const ACAMBARO_ZONES = [
  { name: "Centro Histórico (Plaza Principal)", distFactor: 1 },
  { name: "Central de Autobuses", distFactor: 1.4 },
  { name: "Mercado Hidalgo", distFactor: 1.1 },
  { name: "Hospital General de Acámbaro", distFactor: 1.8 },
  { name: "Colonia San Isidro", distFactor: 1.3 },
  { name: "Soriana / Plaza Acámbaro", distFactor: 1.6 },
  { name: "Colonia Infonavit 1", distFactor: 1.5 },
];

const DEFAULT_LOCAL_STORES: LocalStore[] = [
  {
    id: "tacos",
    name: "Tacos El Güero",
    kind: "Taquería",
    hours: "6 pm - 12 am",
    image:
      "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=500&auto=format&fit=crop&q=60",
    commissionRate: 0,
  },
  {
    id: "pan",
    name: "Panadería La Tradicional",
    kind: "Pan de Acámbaro",
    hours: "7 am - 9 pm",
    image:
      "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=500&auto=format&fit=crop&q=60",
    commissionRate: 0,
  },
  {
    id: "abarrotes",
    name: "Abarrotes Doña Mary",
    kind: "Tienda y Abarrotes",
    hours: "8 am - 10 pm",
    image:
      "https://images.unsplash.com/photo-1578916171728-46686eac8d58?w=500&auto=format&fit=crop&q=60",
    commissionRate: 0,
  },
  {
    id: "farmacia",
    name: "Farmacia San Francisco",
    kind: "Farmacia 24/7",
    hours: "Abierto 24 hrs",
    image:
      "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500&auto=format&fit=crop&q=60",
    commissionRate: 0,
  },
];

const DEFAULT_PRODUCTS: Product[] = [
  { id: "p1", localId: "tacos", name: "Taco al pastor", price: 18, available: true },
  { id: "p2", localId: "tacos", name: "Taco de bistec", price: 20, available: true },
  { id: "p3", localId: "tacos", name: "Gringa de pastor", price: 55, available: true },
  { id: "p4", localId: "pan", name: "Acambarita tradicional", price: 35, available: true },
  { id: "p5", localId: "pan", name: "Pan de leche", price: 40, available: true },
  { id: "p6", localId: "abarrotes", name: "Tortillas de maíz (1 kg)", price: 24, available: true },
  { id: "p7", localId: "abarrotes", name: "Huevo fresco (12 pzas)", price: 42, available: true },
  { id: "p8", localId: "farmacia", name: "Paracetamol 500mg", price: 22, available: true },
];

const INITIAL_DRIVERS: Driver[] = [
  {
    id: "d1",
    name: "Chuy Ramírez",
    phone: "417 102 3456",
    vehicle: "Moto",
    plate: "ACAM-88",
    ine: "INE***7890",
    status: "aprobado",
    rating: 4.9,
    totalDeliveries: 34,
    balance: 850,
  },
  {
    id: "d2",
    name: "Lupita Ortega",
    phone: "417 119 8877",
    vehicle: "Moto",
    plate: "ACAM-45",
    ine: "INE***4512",
    status: "aprobado",
    rating: 4.8,
    totalDeliveries: 25,
    balance: 620,
  },
  {
    id: "d3",
    name: "Beto Sánchez",
    phone: "417 155 2233",
    vehicle: "Moto",
    plate: "ACAM-12",
    ine: "INE***9081",
    status: "aprobado",
    rating: 4.7,
    totalDeliveries: 41,
    balance: 940,
  },
];

export function AcambaroGoApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingCartSwitch, setPendingCartSwitch] = useState<{
    product: Product;
    store: LocalStore;
  } | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [activeTab, setActiveTab] = useState<
    | "pedidos"
    | "mis-pedidos"
    | "moto"
    | "historial"
    | "dashboard"
    | "gestion"
    | "repartidores"
    | "wallet"
    | "mapa"
  >("pedidos");
  const [selectedLocal, setSelectedLocal] = useState<LocalStore | null>(null);
  const [stores, setStores] = useState<LocalStore[]>(DEFAULT_LOCAL_STORES);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [drivers, setDrivers] = useState<Driver[]>(INITIAL_DRIVERS);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [mandadoText, setMandadoText] = useState("");
  const [address, setAddress] = useState("Av. Hidalgo #120, Centro, Acámbaro");
  const [userPoints, setUserPoints] = useState(150);

  // Rating modal state
  const [ratingModalOrder, setRatingModalOrder] = useState<Order | null>(null);
  const [selectedStars, setSelectedStars] = useState(5);
  const [reviewText, setReviewText] = useState("");

  // Moto taxi form state
  const [motoOrigin, setMotoOrigin] = useState(ACAMBARO_ZONES[0]?.name ?? "");
  const [motoDest, setMotoDest] = useState(ACAMBARO_ZONES[1]?.name ?? "");

  const calculateMotoFare = () => {
    const origObj = ACAMBARO_ZONES.find((z) => z.name === motoOrigin) ?? ACAMBARO_ZONES[0];
    const destObj = ACAMBARO_ZONES.find((z) => z.name === motoDest) ?? ACAMBARO_ZONES[1];
    const baseFee = 30;
    const diff = Math.abs((origObj?.distFactor ?? 1) - (destObj?.distFactor ?? 1.4));
    const calculated = Math.round(baseFee + diff * 25);
    return Math.max(35, calculated);
  };

  const motoFare = calculateMotoFare();

  // Checkout modal
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedZone, setSelectedZone] = useState<DeliveryZoneId>("zona1");
  const [paymentMethod, setPaymentMethod] = useState<"efectivo" | "stripe" | "spei">("efectivo");

  const activeZone = DELIVERY_ZONES.find((z) => z.id === selectedZone) ?? DELIVERY_ZONES[0];

  // Store registration modal
  const [isRegisterStoreOpen, setIsRegisterStoreOpen] = useState(false);
  const [newStoreName, setNewStoreName] = useState("");
  const [newStoreKind, setNewStoreKind] = useState("Restaurante / Antojitos");
  const [newStoreHours, setNewStoreHours] = useState("9 am - 10 pm");

  // Driver registration modal
  const [isRegisterDriverOpen, setIsRegisterDriverOpen] = useState(false);
  const [newDriverName, setNewDriverName] = useState("");
  const [newDriverPhone, setNewDriverPhone] = useState("");
  const [newDriverVehicle, setNewDriverVehicle] = useState<Driver["vehicle"]>("Moto");
  const [newDriverPlate, setNewDriverPlate] = useState("");
  const [newDriverIne, setNewDriverIne] = useState("");
  const [dashboardDriverId, setDashboardDriverId] = useState("chuy");
  const [isCommissionConfigOpen, setIsCommissionConfigOpen] = useState(false);
  const [simulatedFare, setSimulatedFare] = useState("65");
  const [isMonetizationModalOpen, setIsMonetizationModalOpen] = useState(false);
  const [simulatedMonthlyOrders, setSimulatedMonthlyOrders] = useState("500");
  const [simulatedMonthlyMoto, setSimulatedMonthlyMoto] = useState("600");
  const [scratchCardRevealed, setScratchCardRevealed] = useState(false);

  // Store dashboard
  const [dashboardStoreId, setDashboardStoreId] = useState("tacos");
  const [newProdName, setNewProdName] = useState("");
  const [newProdPrice, setNewProdPrice] = useState("");

  const playChime = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch {
      // AudioContext not allowed
    }
  };

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthReady(true);
      return;
    }
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(
      auth,
      (u) => {
        setUser(u);
        setAuthReady(true);
      },
      (err) => {
        console.error("Firebase auth error:", err);
        setAuthError("No se pudo verificar la sesión. Intenta recargar.");
        setAuthReady(true);
      },
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  // Firestore orders listener gated on authenticated user
  useEffect(() => {
    const demoOrders: Order[] = [
      {
        id: "ORD-991",
        userId: "demo",
        kind: "local",
        localName: "Tacos El Güero",
        address: "Av. Hidalgo #120, Centro, Acámbaro",
        total: 105,
        commission: 0,
        storeEarnings: 75,
        driverEarnings: 18,
        status: "Entregado",
        driver: "Chuy Ramírez",
        paymentMethod: "efectivo",
        rating: 5,
        review: "Excelente servicio, muy rápido y seguro.",
        createdAt: new Date().toISOString(),
      },
    ];

    if (!authReady) return;
    const db = getFirebaseDb();
    if (!user?.uid || !db) {
      setOrders(demoOrders);
      return;
    }

    const ordersPath = "orders";
    const q = query(collection(db, ordersPath), orderBy("createdAt", "desc"), limit(50));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const loaded: Order[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push({ id: docSnap.id, ...docSnap.data() } as Order);
        });
        setOrders(loaded.length > 0 ? loaded : demoOrders);
      },
      (err) => {
        console.warn("Firestore offline fallback:", err);
        setOrders(demoOrders);
      },
    );
    return () => unsub();
  }, [authReady, user?.uid]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleGoogleLogin = async () => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthError("Falta configuración de Firebase para iniciar sesión.");
      return;
    }
    setAuthError(null);
    setAuthLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      setNotice("Sesión iniciada correctamente. ¡Bienvenido a Acámbaro Go!");
    } catch (e) {
      console.error("Login error:", e);
      setAuthError(
        "No se pudo iniciar sesión con Google. Verifica que las ventanas emergentes estén permitidas y que el dominio esté autorizado en Firebase.",
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await signOut(auth);
    setNotice("Has cerrado sesión.");
  };

  const activeOrder = orders.find((o) => o.status !== "Entregado");

  const addToCart = (product: Product, store: LocalStore) => {
    if (cart[0] && cart[0].localId !== store.id) {
      setPendingCartSwitch({ product, store });
      return;
    }
    setCart((prev) => {
      const ex = prev.find((i) => i.product.id === product.id);
      if (ex) {
        return prev.map((i) => (i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { product, localId: store.id, localName: store.name, qty: 1 }];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart(
      (prev) =>
        prev
          .map((item) => {
            if (item.product.id === productId) {
              const n = item.qty + delta;
              return n > 0 ? { ...item, qty: n } : null;
            }
            return item;
          })
          .filter(Boolean) as CartItem[],
    );
  };

  const cartTotal = cart.reduce((s, i) => s + i.product.price * i.qty, 0);
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  const handlePlaceOrder = async () => {
    const firstItem = cart[0];
    if (!firstItem) return;
    if (paymentMethod === "stripe") {
      setNotice("Pago con tarjeta próximamente. Elige efectivo o transferencia SPEI.");
      return;
    }
    playChime();
    const shippingFee = activeZone.shipping;
    const total = cartTotal + shippingFee + SERVICE_FEE_MXN;
    const commission = 0;
    const storeEarnings = cartTotal;
    const driverEarnings = activeZone.driverPay;

    const approvedDrivers = drivers.filter((d) => d.status === "aprobado");
    const assignedDriverName =
      approvedDrivers[Math.floor(Math.random() * approvedDrivers.length)]?.name ?? "Chuy Ramírez";

    const newOrd: Omit<Order, "id"> = {
      userId: user?.uid || "anon",
      kind: "local",
      localName: firstItem.localName,
      items: cart.map((i) => ({ name: i.product.name, price: i.product.price, qty: i.qty })),
      address: `${address} (${activeZone.label})`,
      total,
      commission,
      storeEarnings,
      driverEarnings,
      status: "Pendiente",
      driver: assignedDriverName,
      paymentMethod,
      createdAt: new Date().toISOString(),
    };

    const db = getFirebaseDb();
    if (user?.uid && db) {
      try {
        await addDoc(collection(db, "orders"), newOrd);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, "orders");
        } catch {
          setOrders([{ id: `LOC-${Date.now()}`, ...newOrd }, ...orders]);
        }
      }
    } else {
      setOrders([{ id: `LOC-${Date.now()}`, ...newOrd }, ...orders]);
    }

    setUserPoints((prev) => prev + Math.round(cartTotal * 0.1));
    setCart([]);
    setIsCheckoutOpen(false);
    setActiveTab("mis-pedidos");
    setNotice("Pedido enviado correctamente.");
  };

  const handleMandadoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mandadoText.trim()) return;
    playChime();
    const approvedDrivers = drivers.filter((d) => d.status === "aprobado");
    const assignedDriverName = approvedDrivers[0]?.name ?? "Chuy Ramírez";

    const newOrd: Omit<Order, "id"> = {
      userId: user?.uid || "anon",
      kind: "mandado",
      detail: mandadoText,
      address,
      total: activeZone.shipping + SERVICE_FEE_MXN,
      commission: 0,
      storeEarnings: 0,
      driverEarnings: activeZone.driverPay,
      status: "Pendiente",
      driver: assignedDriverName,
      paymentMethod: "efectivo",
      createdAt: new Date().toISOString(),
    };

    const db = getFirebaseDb();
    if (user?.uid && db) {
      try {
        await addDoc(collection(db, "orders"), newOrd);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, "orders");
        } catch {
          setOrders([{ id: `MAN-${Date.now()}`, ...newOrd }, ...orders]);
        }
      }
    } else {
      setOrders([{ id: `MAN-${Date.now()}`, ...newOrd }, ...orders]);
    }
    setMandadoText("");
    setActiveTab("mis-pedidos");
    setNotice("Mandado enviado. Revisa el seguimiento en tus pedidos.");
  };

  const handleMotoRideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!motoOrigin.trim() || !motoDest.trim()) return;
    playChime();
    const approvedDrivers = drivers.filter((d) => d.status === "aprobado");
    const assignedDriverName =
      approvedDrivers[Math.floor(Math.random() * approvedDrivers.length)]?.name ?? "Lupita Ortega";

    const newOrd: Omit<Order, "id"> = {
      userId: user?.uid || "anon",
      kind: "moto",
      origin: motoOrigin,
      destination: motoDest,
      address: `De: ${motoOrigin} a: ${motoDest}`,
      total: motoFare,
      commission: Math.round(motoFare * 0.15),
      storeEarnings: 0,
      driverEarnings: Math.round(motoFare * 0.85),
      status: "En camino",
      driver: assignedDriverName,
      paymentMethod: "efectivo",
      createdAt: new Date().toISOString(),
    };

    const db = getFirebaseDb();
    if (user?.uid && db) {
      try {
        await addDoc(collection(db, "orders"), newOrd);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, "orders");
        } catch {
          setOrders([{ id: `MOT-${Date.now()}`, ...newOrd }, ...orders]);
        }
      }
    } else {
      setOrders([{ id: `MOT-${Date.now()}`, ...newOrd }, ...orders]);
    }

    setActiveTab("mapa");
  };

  const submitRating = (orderId: string, stars: number, review: string) => {
    const updated = orders.map((o) => (o.id === orderId ? { ...o, rating: stars, review } : o));
    setOrders(updated);
    setRatingModalOrder(null);
    setNotice(
      "¡Gracias por calificar tu viaje! Tu opinión ayuda a mantener la seguridad en Acámbaro Go.",
    );
  };

  const acceptOrderOneTap = (orderId: string) => {
    playChime();
    const updated = orders.map((o) =>
      o.id === orderId ? { ...o, status: "Preparando" as const } : o,
    );
    setOrders(updated);
  };

  const handleRegisterStore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName) return;
    const newStore: LocalStore = {
      id: "store-" + Date.now(),
      name: newStoreName,
      kind: newStoreKind,
      hours: newStoreHours,
      image:
        "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=500&auto=format&fit=crop&q=60",
      ownerEmail: user?.email || "socio@acambarogo.com",
      commissionRate: 0,
    };
    setStores([...stores, newStore]);
    setDashboardStoreId(newStore.id);
    setIsRegisterStoreOpen(false);
    setNewStoreName("");
    setActiveTab("dashboard");
    setNotice("Negocio registrado con 0% de comisión para locales.");
  };

  const handleRegisterDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDriverName || !newDriverPhone || !newDriverIne) return;
    const newD: Driver = {
      id: "driver-" + Date.now(),
      name: newDriverName,
      phone: newDriverPhone,
      vehicle: newDriverVehicle,
      plate: newDriverPlate || "Sin placa",
      ine: newDriverIne,
      status: "pendiente",
      rating: 5.0,
      totalDeliveries: 0,
      balance: 0,
    };
    setDrivers([...drivers, newD]);
    setIsRegisterDriverOpen(false);
    setNewDriverName("");
    setNewDriverPhone("");
    setNewDriverPlate("");
    setNewDriverIne("");
    setNotice("¡Registro enviado! Tu perfil de chofer está en validación de seguridad.");
  };

  const updateDriverStatus = (id: string, status: Driver["status"]) => {
    setDrivers(drivers.map((d) => (d.id === id ? { ...d, status } : d)));
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdName || !newProdPrice) return;
    const newP: Product = {
      id: "prod-" + Date.now(),
      localId: dashboardStoreId,
      name: newProdName,
      price: parseFloat(newProdPrice) || 25,
      available: true,
    };
    setProducts([...products, newP]);
    setNewProdName("");
    setNewProdPrice("");
  };

  const toggleProductAvailability = (id: string) => {
    setProducts(products.map((p) => (p.id === id ? { ...p, available: !p.available } : p)));
  };

  const deleteProduct = (id: string) => {
    setProducts(products.filter((p) => p.id !== id));
  };

  return (
    <div
      className={`min-h-screen ${theme === "dark" ? "bg-[#121212] text-white" : "bg-slate-50 text-slate-900"} flex justify-center transition-colors duration-300 selection:bg-amber-400 selection:text-black font-sans`}
    >
      {/* Mobile Simulator Frame Container */}
      <div
        className={`w-full max-w-[430px] min-h-screen ${theme === "dark" ? "bg-[#121212] border-neutral-800" : "bg-white border-slate-200"} flex flex-col relative shadow-2xl border-x pb-28`}
      >
        {/* Top Header */}
        <div className="bg-[#FFC107] text-neutral-900 pt-10 px-6 pb-6 rounded-b-[32px] shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold tracking-[2px] uppercase opacity-80">
              ACÁMBARO GO • MOTO & MANDA
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="w-8 h-8 rounded-full bg-black/10 flex items-center justify-center text-neutral-900 hover:bg-black/20 transition-colors"
                title="Cambiar tema"
              >
                {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              {user ? (
                <button
                  onClick={handleLogout}
                  className="bg-black/10 px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 hover:bg-black/20"
                >
                  <LogOut className="w-3 h-3" /> Salir
                </button>
              ) : (
                <button
                  onClick={handleGoogleLogin}
                  className="bg-neutral-900 text-white px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 hover:bg-black shadow-sm"
                >
                  <LogIn className="w-3 h-3" /> Entrar
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <h1 className="text-[26px] font-black tracking-tight leading-tight text-[#1E293B]">
              ¿A dónde nos vamos?
            </h1>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsRegisterStoreOpen(true)}
                className="bg-[#1E293B] text-white px-2.5 py-1.5 rounded-xl text-[11px] font-bold shadow-md hover:bg-black transition-colors flex items-center gap-1"
              >
                <StoreIcon className="w-3 h-3" /> Local
              </button>
              <button
                onClick={() => setIsRegisterDriverOpen(true)}
                className="bg-emerald-700 text-white px-2.5 py-1.5 rounded-xl text-[11px] font-bold shadow-md hover:bg-emerald-800 transition-colors flex items-center gap-1"
              >
                <ShieldCheck className="w-3 h-3" /> Chofer
              </button>
            </div>
          </div>

          {/* Loyalty Points & Quick Moto Toggle */}
          <div className="flex items-center gap-2 mb-3">
            <div className="flex-1 bg-white/90 backdrop-blur-sm rounded-xl p-2.5 px-3 flex items-center justify-between shadow-sm text-xs text-neutral-900 font-bold">
              <span className="flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-600" /> GoPoints:
              </span>
              <span className="bg-amber-400 text-black px-2 py-0.5 rounded-lg">
                {userPoints} pts
              </span>
            </div>
            <button
              onClick={() => setActiveTab("moto")}
              className="bg-emerald-600 text-white px-3 py-2.5 rounded-xl text-xs font-extrabold shadow-md hover:bg-emerald-700 transition-colors flex items-center gap-1"
            >
              <Bike className="w-4 h-4" /> Viaje Moto
            </button>
          </div>

          {/* Search / Mandado Bar */}
          <form
            onSubmit={handleMandadoSubmit}
            className="bg-white rounded-2xl p-3.5 flex items-center gap-3 shadow-md border border-neutral-200/50"
          >
            <Pencil className="w-5 h-5 text-[#1E293B] flex-shrink-0" />
            <input
              type="text"
              value={mandadoText}
              onChange={(e) => setMandadoText(e.target.value)}
              placeholder="Escribe tu mandado o servicio"
              className="bg-transparent text-[#1E293B] text-[15px] font-medium outline-none flex-1 placeholder:text-neutral-400"
            />
            <button
              type="submit"
              className="w-8 h-8 rounded-xl bg-[#1E293B] text-white flex items-center justify-center hover:bg-black transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 px-5 pt-6 space-y-6 overflow-y-auto">
          {notice && (
            <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="opacity-70 hover:opacity-100 font-bold"
              >
                ✕
              </button>
            </div>
          )}

          {authError && (
            <div className="bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2">
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="opacity-70 hover:opacity-100 font-bold"
              >
                ✕
              </button>
            </div>
          )}

          {pendingCartSwitch && (
            <div className="bg-amber-400/15 border border-amber-400/50 px-4 py-3 rounded-2xl text-xs space-y-2">
              <p className="font-semibold">
                ¿Vaciar tu carrito actual para pedir en {pendingCartSwitch.store.name}?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCart([
                      {
                        product: pendingCartSwitch.product,
                        localId: pendingCartSwitch.store.id,
                        localName: pendingCartSwitch.store.name,
                        qty: 1,
                      },
                    ]);
                    setPendingCartSwitch(null);
                  }}
                  className="bg-amber-400 text-black font-bold px-3 py-1.5 rounded-lg"
                >
                  Sí, cambiar local
                </button>
                <button
                  type="button"
                  onClick={() => setPendingCartSwitch(null)}
                  className="bg-neutral-800 text-white font-semibold px-3 py-1.5 rounded-lg"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/* Prominent sign-in card when signed out */}
          {authReady && !user && (
            <div
              className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-slate-50 border-slate-200"} border rounded-2xl p-4 space-y-3 shadow-sm`}
            >
              <div className="space-y-1">
                <h2 className="text-sm font-extrabold">Inicia sesión en Acámbaro Go</h2>
                <p className="text-xs opacity-75">
                  Entra con tu cuenta de Google para sincronizar tus pedidos, direcciones y mandados
                  en Acámbaro, Gto.
                </p>
              </div>
              <button
                type="button"
                disabled={authLoading || !hasFirebaseConfig}
                onClick={handleGoogleLogin}
                className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-black font-extrabold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                <LogIn className="w-4 h-4" />
                {authLoading ? "Abriendo inicio de sesión..." : "Iniciar sesión con Google"}
              </button>
            </div>
          )}

          {user && activeTab === "pedidos" && (
            <div className="text-xs opacity-75 px-1 flex items-center justify-between">
              <span className="truncate">
                Sesión activa: <strong>{user.displayName || user.email}</strong>
              </span>
              <span className="text-emerald-500 font-bold whitespace-nowrap ml-2">Conectado</span>
            </div>
          )}

          {/* Tab 1: Pedir (Home view) */}
          {activeTab === "pedidos" && (
            <>
              {/* Active Order & Live Map Tracking Widget */}
              {activeOrder && (
                <div
                  onClick={() => setActiveTab("mapa")}
                  className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-slate-100 border-slate-200"} border p-4 rounded-2xl space-y-3 cursor-pointer hover:border-amber-400/50 transition-all shadow-lg relative overflow-hidden`}
                >
                  <div className="absolute top-0 right-0 bg-emerald-500 text-black text-[10px] font-black px-3 py-1 rounded-bl-xl uppercase tracking-wider flex items-center gap-1">
                    <Zap className="w-3 h-3" /> GPS En Vivo
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="font-bold text-base">{activeOrder.status}</span>
                    <span className="text-xs opacity-70">Toca para ver Mapa</span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 h-1.5">
                    <div className="bg-amber-400 rounded-full"></div>
                    <div
                      className={`rounded-full ${activeOrder.status !== "Pendiente" ? "bg-amber-400" : "bg-neutral-700"}`}
                    ></div>
                    <div
                      className={`rounded-full ${activeOrder.status === "En camino" ? "bg-amber-400 animate-pulse" : "bg-neutral-700"}`}
                    ></div>
                    <div className="bg-neutral-700 rounded-full"></div>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-xs opacity-80">
                    <span className="truncate">
                      {activeOrder.kind === "moto"
                        ? "🛵 Viaje en Moto"
                        : activeOrder.kind === "local"
                          ? activeOrder.localName
                          : "Mandado"}{" "}
                      • Chofer: <strong className="text-white">{activeOrder.driver}</strong>
                    </span>
                    <MapIcon className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  </div>
                </div>
              )}

              {/* Store Menu / Detail if selected */}
              {selectedLocal ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => setSelectedLocal(null)}
                      className="text-xs text-amber-500 dark:text-amber-400 font-semibold hover:underline"
                    >
                      ← Volver a todos los locales
                    </button>
                    <span className="text-[11px] bg-emerald-500/15 text-emerald-500 font-bold px-2.5 py-0.5 rounded-full">
                      0% comisión local
                    </span>
                  </div>

                  <div
                    className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-4 rounded-2xl border flex items-center gap-4`}
                  >
                    <img
                      src={selectedLocal.image}
                      alt={selectedLocal.name}
                      className="w-16 h-16 rounded-xl object-cover"
                    />
                    <div>
                      <span className="text-xs text-amber-500 dark:text-amber-400 font-bold">
                        {selectedLocal.kind}
                      </span>
                      <h2 className="text-lg font-bold">{selectedLocal.name}</h2>
                      <p className="text-xs opacity-70">{selectedLocal.hours}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-sm font-bold opacity-80 uppercase tracking-wider">
                      Menú Autogestionado
                    </h3>
                    {products
                      .filter((p) => p.localId === selectedLocal.id && p.available)
                      .map((p) => {
                        const inCart = cart.find((i) => i.product.id === p.id);
                        return (
                          <div
                            key={p.id}
                            className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-3.5 rounded-xl border flex items-center justify-between`}
                          >
                            <div>
                              <p className="font-semibold text-sm">{p.name}</p>
                              <p className="text-amber-500 dark:text-amber-400 text-xs font-bold">
                                ${p.price} MXN
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {inCart ? (
                                <div className="flex items-center gap-2 bg-neutral-800 text-white dark:bg-neutral-800 dark:text-white bg-slate-200 text-slate-900 px-2 py-1 rounded-lg">
                                  <button onClick={() => updateCartQty(p.id, -1)}>
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="text-xs font-bold">{inCart.qty}</span>
                                  <button onClick={() => updateCartQty(p.id, 1)}>
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => addToCart(p, selectedLocal)}
                                  className="bg-amber-400 text-black px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-amber-300"
                                >
                                  Agregar
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              ) : (
                <>
                  {/* Locales Section */}
                  <div>
                    <h2 className="text-[20px] font-bold mb-3 tracking-tight">
                      Comercios Asociados
                    </h2>
                    <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none">
                      {stores.map((store) => (
                        <div
                          key={store.id}
                          onClick={() => setSelectedLocal(store)}
                          className="flex-shrink-0 w-[148px] cursor-pointer group"
                        >
                          <div
                            className={`w-[148px] h-[148px] rounded-[22px] overflow-hidden border ${theme === "dark" ? "border-neutral-800 bg-neutral-900" : "border-slate-200 bg-white shadow-sm"} mb-2 relative`}
                          >
                            <img
                              src={store.image}
                              alt={store.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </div>
                          <p className="font-bold text-[14px] truncate">{store.name}</p>
                          <p className="text-[12px] opacity-70 truncate">{store.kind}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Mandados Section */}
                  <div>
                    <h2 className="text-[20px] font-bold mb-3 tracking-tight">
                      Mandados y Servicios
                    </h2>
                    <div
                      className={`${theme === "dark" ? "bg-neutral-900/80 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} rounded-2xl border overflow-hidden divide-y ${theme === "dark" ? "divide-neutral-800" : "divide-slate-100"}`}
                    >
                      {ERRAND_IDEAS.map((idea) => (
                        <div
                          key={idea.id}
                          onClick={() => setMandadoText(idea.text)}
                          className={`p-3.5 flex items-center justify-between ${theme === "dark" ? "hover:bg-neutral-800/50" : "hover:bg-slate-50"} cursor-pointer transition-colors`}
                        >
                          <span className="text-[14px] font-medium">{idea.label}</span>
                          <ChevronRight className="w-4 h-4 opacity-50" />
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* Tab 2: Mis Pedidos */}
          {activeTab === "mis-pedidos" && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold">Historial de Pedidos y Viajes</h2>
              {orders.length === 0 ? (
                <p className="text-sm opacity-70">No hay viajes o pedidos recientes.</p>
              ) : (
                orders.map((o) => (
                  <div
                    key={o.id}
                    className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-4 rounded-2xl border space-y-3`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-bold">#{o.id}</span>
                      <span className="text-xs bg-amber-400/20 text-amber-500 dark:text-amber-300 px-2 py-0.5 rounded-full font-semibold">
                        {o.status}
                      </span>
                    </div>
                    {o.kind === "moto" ? (
                      <p className="text-sm font-semibold text-emerald-400">
                        🛵 Viaje en Moto: {o.origin} ➔ {o.destination}
                      </p>
                    ) : o.kind === "local" ? (
                      <p className="text-sm opacity-90">{o.localName}</p>
                    ) : (
                      <p className="text-sm opacity-90">Mandado: {o.detail}</p>
                    )}
                    <div className="flex justify-between items-center text-xs opacity-70 pt-2 border-t border-neutral-800 dark:border-neutral-800 border-slate-100">
                      <span>
                        Chofer: <strong className="text-white">{o.driver}</strong>
                      </span>
                      <span className="font-bold text-amber-500 dark:text-amber-400">
                        ${o.total} MXN
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab: Historial y Calificación de Viajes (Nuevo) */}
          {activeTab === "historial" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <History className="w-5 h-5 text-amber-400" /> Historial y Calificaciones
                  </h2>
                  <p className="text-xs opacity-70">Viajes completados y reseñas de usuarios</p>
                </div>
              </div>

              <div className="space-y-3">
                {orders.map((o) => (
                  <div
                    key={o.id}
                    className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-4 rounded-2xl border space-y-3`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-xs uppercase tracking-wider text-amber-400">
                        {o.kind === "moto" ? "🛵 Viaje en Moto" : "📦 Pedido / Mandado"}
                      </span>
                      <span className="text-[11px] opacity-60">#{o.id}</span>
                    </div>

                    {o.kind === "moto" ? (
                      <div className="text-xs space-y-1">
                        <p className="font-semibold">De: {o.origin}</p>
                        <p className="font-semibold">A: {o.destination}</p>
                      </div>
                    ) : (
                      <p className="text-xs font-semibold">{o.localName || o.detail}</p>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-neutral-800 text-xs">
                      <div>
                        <p className="opacity-70">
                          Chofer: <strong className="text-white">{o.driver}</strong>
                        </p>
                        <p className="text-amber-400 font-bold">${o.total} MXN</p>
                      </div>

                      {o.rating ? (
                        <div className="flex items-center gap-1 bg-amber-400/10 px-2.5 py-1 rounded-xl text-amber-400 font-bold">
                          <Star className="w-3.5 h-3.5 fill-amber-400" /> {o.rating}.0
                        </div>
                      ) : (
                        <button
                          onClick={() => setRatingModalOrder(o)}
                          className="bg-amber-400 text-black px-3 py-1.5 rounded-xl font-bold text-xs hover:bg-amber-300 transition-colors shadow-sm flex items-center gap-1"
                        >
                          <Star className="w-3.5 h-3.5" /> Calificar Viaje
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab: Viaje en Moto - Próximamente */}
          {activeTab === "moto" && (
            <div className="space-y-5">
              <div className="bg-gradient-to-r from-emerald-600/20 to-teal-600/20 p-6 rounded-3xl border border-emerald-500/30 space-y-3 text-center">
                <span className="bg-amber-400 text-black text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider">
                  Próximamente en Acámbaro Go
                </span>
                <h2 className="text-2xl font-black">Viajes en Moto-Taxi y Membresía Plus 🛵👑</h2>
                <p className="text-xs opacity-80 leading-relaxed max-w-sm mx-auto">
                  Muy pronto podrás solicitar traslados rápidos y seguros en moto por todo Acámbaro
                  con choferes verificados e INE, además de los beneficios exclusivos de nuestra
                  Membresía Plus.
                </p>
              </div>

              <div
                className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-6 rounded-3xl border space-y-4 text-xs`}
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-neutral-800/60 border border-neutral-700">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold flex-shrink-0">
                      🛵
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-white">Moto-Taxi Seguro en Acámbaro</h4>
                      <p className="opacity-75 mt-0.5">
                        Llega a cualquier colonia o al centro en minutos. Tarifas justas por zona,
                        cascos limpios y la seguridad de viajar con personal verificado.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-neutral-800/60 border border-neutral-700">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold flex-shrink-0">
                      👑
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-sm text-white">Membresía Acámbaro Go Plus</h4>
                        <span className="text-[10px] bg-amber-400/20 text-amber-300 font-bold px-2 py-0.5 rounded-full">
                          $99 MXN/mes o $990/año
                        </span>
                      </div>
                      <p className="opacity-75 text-[11px]">Próximamente. Beneficios oficiales:</p>
                      <ul className="opacity-85 space-y-1 list-disc pl-4 text-[11px]">
                        <li>
                          4 envíos gratis al mes en Zona 1 y 2 (Zona 3 paga diferencia, compra
                          mínima $120, no acumulables)
                        </li>
                        <li>Cuota de servicio $0</li>
                        <li>Prioridad en horas pico</li>
                        <li>Cupones exclusivos Rasca y Gana</li>
                        <li>Soporte prioritario por WhatsApp</li>
                        <li>Cancelación en cualquier momento</li>
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-3 text-center">
                  <p className="font-bold text-amber-400">
                    ¿Quieres ser de los primeros en probarlo?
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setNotice(
                        "¡Gracias! Te avisaremos por WhatsApp en cuanto lancemos oficialmente Moto-Taxi y Acámbaro Go Plus.",
                      );
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Tu WhatsApp (ej. 417 123 4567)"
                      className="flex-1 p-2.5 rounded-xl bg-neutral-900 text-white border border-neutral-700 outline-none text-xs"
                    />
                    <button
                      type="submit"
                      className="bg-amber-400 text-black font-extrabold px-4 py-2.5 rounded-xl text-xs hover:bg-amber-300 transition-colors"
                    >
                      Avísame
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* Tab 6: Live GPS Tracking Map */}
          {activeTab === "mapa" && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <MapIcon className="w-5 h-5 text-amber-400" /> Rastreo GPS en Vivo
              </h2>
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-4 text-xs">
                <div className="h-48 rounded-xl bg-neutral-950 border border-neutral-800 flex flex-col items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px]"></div>

                  <div className="absolute w-3/4 h-1 bg-emerald-400/40 rounded-full top-1/2 -translate-y-1/2"></div>

                  <div className="absolute left-6 top-1/2 -translate-y-1/2 bg-amber-400 text-black px-2.5 py-1 rounded-lg font-bold text-[10px] flex items-center gap-1 shadow-lg">
                    <MapPin className="w-3 h-3" /> Origen
                  </div>

                  <div className="absolute left-1/2 top-1/2 -translate-y-1/2 -translate-x-1/2 bg-emerald-500 text-black px-3 py-1.5 rounded-full font-black text-[11px] flex items-center gap-1.5 shadow-xl animate-bounce">
                    <Bike className="w-4 h-4" /> {activeOrder?.driver || "Chuy"} (En ruta)
                  </div>

                  <div className="absolute right-6 top-1/2 -translate-y-1/2 bg-blue-600 text-white px-2.5 py-1 rounded-lg font-bold text-[10px] flex items-center gap-1 shadow-lg">
                    <Navigation className="w-3 h-3" /> Destino
                  </div>
                </div>

                <div className="space-y-1 bg-neutral-950 p-3 rounded-xl border border-neutral-800">
                  <p className="font-bold text-sm text-amber-400">Tiempo de llegada: 6 - 10 min</p>
                  <p className="opacity-70">
                    {activeOrder?.kind === "moto"
                      ? `Viaje: ${activeOrder.origin} ➔ ${activeOrder.destination}`
                      : `Entrega: ${activeOrder?.address}`}
                  </p>
                </div>

                <div className="flex gap-2">
                  <a
                    href="https://waze.com/ul"
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-3 rounded-xl text-center text-xs flex items-center justify-center gap-1.5 transition-colors shadow-md"
                  >
                    🧭 Abrir en Waze
                  </a>
                  <a
                    href="https://maps.google.com"
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-3 rounded-xl text-center text-xs flex items-center justify-center gap-1.5 transition-colors shadow-md"
                  >
                    🗺️ Google Maps
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Store Owner Dashboard */}
          {activeTab === "dashboard" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold">Panel de Socio Local</h2>
                  <p className="text-xs opacity-70">Acepta pedidos con 1 toque</p>
                </div>
                <select
                  value={dashboardStoreId}
                  onChange={(e) => setDashboardStoreId(e.target.value)}
                  className="bg-neutral-800 text-white text-xs font-bold p-2 rounded-xl border border-neutral-700 outline-none"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Monetization & Revenue Model Banner */}
              <div className="bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/30 p-4 rounded-2xl flex items-center justify-between">
                <div className="space-y-1">
                  <span className="text-[10px] bg-amber-500 text-black font-black px-2 py-0.5 rounded-full uppercase">
                    Estrategia de Ingresos
                  </span>
                  <h4 className="font-bold text-sm">¿Cómo genera ganancias Acámbaro Go?</h4>
                  <p className="text-xs opacity-75">
                    0% de comisión a locales. Revisa tarifas por zona y proyección mensual.
                  </p>
                </div>
                <button
                  onClick={() => setIsMonetizationModalOpen(true)}
                  className="bg-amber-400 hover:bg-amber-300 text-black font-extrabold px-3.5 py-2.5 rounded-xl text-xs shadow-md whitespace-nowrap flex items-center gap-1.5"
                >
                  <TrendingUp className="w-4 h-4" /> Ver Modelo
                </button>
              </div>

              {/* Incoming Orders Alert Banner */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold flex items-center gap-1.5 text-amber-400">
                  <Bell className="w-4 h-4 animate-bounce" /> Pedidos Nuevos (Alerta de Sonido
                  Activa)
                </h3>
                {orders.filter((o) => o.status === "Pendiente").length === 0 ? (
                  <p className="text-xs opacity-60 bg-neutral-900 p-3 rounded-xl border border-neutral-800">
                    No hay pedidos pendientes de aceptación.
                  </p>
                ) : (
                  orders
                    .filter((o) => o.status === "Pendiente")
                    .map((o) => (
                      <div
                        key={o.id}
                        className="bg-amber-400/10 border border-amber-400/40 p-4 rounded-2xl space-y-3"
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-amber-400">
                            Pedido #{o.id} • ${o.total} MXN
                          </span>
                          <span className="text-[10px] bg-amber-400 text-black font-bold px-2 py-0.5 rounded-full">
                            NUEVO
                          </span>
                        </div>
                        <p className="text-xs">
                          {o.kind === "local" ? o.localName : "Mandado"}: {o.detail || o.address}
                        </p>
                        <button
                          onClick={() => acceptOrderOneTap(o.id)}
                          className="w-full bg-amber-400 text-black font-extrabold py-2.5 rounded-xl text-xs hover:bg-amber-300 transition-colors shadow-md flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle className="w-4 h-4" /> Aceptar Pedido con 1 Toque
                        </button>
                      </div>
                    ))
                )}
              </div>

              {/* Add Product Form */}
              <form
                onSubmit={handleAddProduct}
                className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-4 rounded-2xl border space-y-3`}
              >
                <h3 className="text-sm font-bold flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-amber-400" /> Agregar platillo o producto
                </h3>
                <div className="space-y-2">
                  <input
                    type="text"
                    required
                    placeholder="Nombre del platillo..."
                    value={newProdName}
                    onChange={(e) => setNewProdName(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-neutral-800 text-white text-xs border border-neutral-700 outline-none"
                  />
                  <input
                    type="number"
                    required
                    placeholder="Precio en MXN (ej. 45)"
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-neutral-800 text-white text-xs border border-neutral-700 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-amber-400 text-black font-bold py-2.5 rounded-xl text-xs hover:bg-amber-300 transition-colors shadow-sm"
                >
                  Publicar en Menú
                </button>
              </form>

              {/* Products List */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold opacity-80">Tu Catálogo Actual</h3>
                {products
                  .filter((p) => p.localId === dashboardStoreId)
                  .map((p) => (
                    <div
                      key={p.id}
                      className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-3.5 rounded-xl border flex items-center justify-between`}
                    >
                      <div>
                        <p className="font-semibold text-sm">{p.name}</p>
                        <p className="text-amber-500 dark:text-amber-400 text-xs font-bold">
                          ${p.price} MXN
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleProductAvailability(p.id)}
                          className={`text-[10px] px-2.5 py-1 rounded-lg font-bold ${p.available ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"}`}
                        >
                          {p.available ? "Disponible" : "Agotado"}
                        </button>
                        <button
                          onClick={() => deleteProduct(p.id)}
                          className="p-1.5 text-neutral-400 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Tab 5: Driver Earnings Wallet */}
          {activeTab === "wallet" && (
            <div className="space-y-5">
              <div
                className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-5 rounded-3xl border space-y-4`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      Monedero Repartidor
                    </span>
                    <h2 className="text-2xl font-black mt-0.5">$850.00 MXN</h2>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                    <Wallet className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-emerald-500/10 border border-emerald-500/30 p-3.5 rounded-2xl text-xs space-y-1.5">
                  <p className="font-bold text-emerald-400 flex items-center gap-1">
                    <Zap className="w-4 h-4" /> ¡Esquema de Comisiones Atractivo!
                  </p>
                  <p className="opacity-90">
                    Pago a repartidores por zona:{" "}
                    <strong>$18 / $22 / $28–$32 + 100% de propinas</strong>. Retiros a cuenta CLABE
                    con corte semanal.
                  </p>
                </div>

                <button
                  onClick={() =>
                    setNotice(
                      "Solicitud registrada. Los retiros se procesan a tu cuenta CLABE con corte semanal.",
                    )
                  }
                  className="w-full bg-emerald-600 text-white font-extrabold py-3 rounded-2xl hover:bg-emerald-700 transition-colors shadow-lg text-sm"
                >
                  Solicitar retiro (corte semanal)
                </button>
              </div>

              {/* Scratch Card Digital Coupon Widget */}
              <div
                className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-5 rounded-3xl border space-y-3`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                      Promoción Especial
                    </span>
                    <h3 className="font-bold text-sm">Rasca y Gana Cupones Acámbaro Go</h3>
                  </div>
                  <Sparkles className="w-5 h-5 text-amber-400" />
                </div>
                <p className="text-xs opacity-75">
                  ¡Descubre descuentos exclusivos en taquerías y fondas locales para horas de menor
                  afluencia!
                </p>

                <div
                  onClick={() => setScratchCardRevealed(true)}
                  className={`p-5 rounded-2xl text-center cursor-pointer transition-all border ${
                    scratchCardRevealed
                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                      : "bg-gradient-to-r from-amber-500 to-orange-500 text-black font-extrabold shadow-lg hover:scale-[1.02]"
                  }`}
                >
                  {scratchCardRevealed ? (
                    <div className="space-y-1">
                      <p className="text-sm font-black">
                        ¡Felicidades! Ganaste $30 MXN de descuento
                      </p>
                      <p className="text-[10px] font-mono text-white bg-black/40 py-1 px-2 rounded-lg inline-block">
                        Código: ACAMBAROGO30 (Válido en cualquier pedido)
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="text-base">🎟️ ¡Toca aquí para rascar tu cupón sorpresa!</p>
                      <p className="text-[10px] opacity-80 font-normal">
                        Garantizado en tu primera consulta del día
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold opacity-80">Flota y Estado de Choferes</h3>
                {drivers.map((d) => (
                  <div
                    key={d.id}
                    className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-4 rounded-2xl border space-y-2`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-sm">{d.name}</span>
                      <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-bold">
                        {d.totalDeliveries} servicios
                      </span>
                    </div>
                    <p className="text-xs opacity-70">
                      Vehículo: {d.vehicle} • Placa: {d.plate} • Tel: {d.phone}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab Repartidores / Panel de Control para Repartidores */}
          {activeTab === "repartidores" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <Bike className="w-5 h-5 text-emerald-400" /> Panel de Choferes
                  </h2>
                  <p className="text-xs opacity-70">Estadísticas, comisiones y viajes en moto</p>
                </div>
                <button
                  onClick={() => setIsRegisterDriverOpen(true)}
                  className="bg-emerald-600 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-md hover:bg-emerald-700 transition-colors flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Alta Chofer
                </button>
              </div>

              {/* Driver Selector */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {drivers.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setDashboardDriverId(d.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                      dashboardDriverId === d.id
                        ? "bg-emerald-500 text-black shadow-lg"
                        : theme === "dark"
                          ? "bg-neutral-900 border border-neutral-800 text-neutral-300"
                          : "bg-white border border-slate-200 text-slate-700 shadow-sm"
                    }`}
                  >
                    <span>🛵 {d.name}</span>
                    <span className="text-[10px] opacity-75">({d.vehicle})</span>
                  </button>
                ))}
              </div>

              {/* Selected Driver Stats Overview */}
              {(() => {
                const currentDriver = drivers.find((d) => d.id === dashboardDriverId) ||
                  drivers[0] || {
                    id: "d1",
                    name: "Chuy Ramírez",
                    phone: "417 111 2233",
                    vehicle: "Moto",
                    plate: "ACAM-01",
                    ine: "INE123456789",
                    status: "aprobado",
                    rating: 4.9,
                  };

                const totalTrips = 48;
                const totalKm = 192;
                const estEarningsWeek = 2850;
                const estEarningsToday = 480;

                return (
                  <div className="space-y-4">
                    {/* Status & Rating Banner */}
                    <div
                      className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-4 rounded-2xl border space-y-3`}
                    >
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-sm">{currentDriver.name}</h3>
                          <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-bold uppercase">
                            {currentDriver.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-amber-400 font-bold text-xs bg-amber-400/10 px-2 py-1 rounded-lg">
                          <Star className="w-3.5 h-3.5 fill-amber-400" /> {currentDriver.rating}{" "}
                          (124 viajes)
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-neutral-800 text-center">
                        <div className="p-2 rounded-xl bg-neutral-800/50">
                          <p className="text-[10px] opacity-60">Viajes Totales</p>
                          <p className="text-sm font-black text-emerald-400">{totalTrips}</p>
                        </div>
                        <div className="p-2 rounded-xl bg-neutral-800/50">
                          <p className="text-[10px] opacity-60">Km Recorridos</p>
                          <p className="text-sm font-black text-amber-400">{totalKm} km</p>
                        </div>
                        <div className="p-2 rounded-xl bg-neutral-800/50">
                          <p className="text-[10px] opacity-60">Horas Conectado</p>
                          <p className="text-sm font-black text-blue-400">34 hrs</p>
                        </div>
                      </div>
                    </div>

                    {/* Estimated Earnings Card */}
                    <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-5 rounded-3xl shadow-xl space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs uppercase font-black tracking-wider opacity-90">
                          Ganancias Estimadas
                        </span>
                        <Wallet className="w-5 h-5 text-emerald-200" />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-xs opacity-75">Hoy</p>
                          <p className="text-2xl font-black">
                            ${estEarningsToday} <span className="text-xs font-normal">MXN</span>
                          </p>
                        </div>
                        <div>
                          <p className="text-xs opacity-75">Esta Semana</p>
                          <p className="text-2xl font-black">
                            ${estEarningsWeek} <span className="text-xs font-normal">MXN</span>
                          </p>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-white/20 flex justify-between text-[11px] opacity-90">
                        <span>Efectivo cobrado: $1,400</span>
                        <span>Pago vía App / Tarjeta: $1,450</span>
                      </div>
                    </div>

                    {/* Commission Scheme Widget */}
                    <div
                      className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-4 rounded-2xl border space-y-3`}
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-sm flex items-center gap-1.5">
                          <TrendingUp className="w-4 h-4 text-amber-400" /> Esquema de Comisiones &
                          Bonos
                        </h4>
                        <span className="text-[10px] bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full font-bold">
                          85% Chofer / 15% App
                        </span>
                      </div>
                      <p className="text-xs opacity-75 leading-relaxed">
                        En cada servicio de <strong className="text-white">Viaje en Moto</strong> o
                        entrega local en Acámbaro, el repartidor conserva el{" "}
                        <strong className="text-white">85%</strong> de la tarifa y propinas. La
                        plataforma retiene solo el <strong className="text-white">15%</strong> para
                        mantenimiento y soporte técnico.
                      </p>
                      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-1">
                        <p className="font-bold text-amber-400">
                          🎁 Bono Semanal de Productividad:
                        </p>
                        <p className="opacity-80">
                          Completa <strong className="text-white">25 viajes o pedidos</strong> en la
                          semana y obtén un bono extra directo de{" "}
                          <strong className="text-emerald-400">$200 MXN</strong> acreditado a tu
                          billetera los lunes. (Progreso actual: 18/25).
                        </p>
                      </div>

                      <button
                        onClick={() => setIsCommissionConfigOpen(true)}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 shadow-md"
                      >
                        <Percent className="w-4 h-4" /> Configuración y Simulador de Ganancias Netas
                      </button>
                    </div>

                    {/* Security & Verification status for this driver */}
                    <div
                      className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-4 rounded-2xl border space-y-3`}
                    >
                      <h4 className="font-bold text-sm flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" /> Verificación de
                        Seguridad y INE
                      </h4>
                      <div className="grid grid-cols-2 gap-2 text-xs opacity-80">
                        <div>
                          Teléfono: <strong className="text-white">{currentDriver.phone}</strong>
                        </div>
                        <div>
                          Vehículo: <strong className="text-white">{currentDriver.vehicle}</strong>
                        </div>
                        <div>
                          INE: <strong className="text-white font-mono">{currentDriver.ine}</strong>
                        </div>
                        <div>
                          Placas:{" "}
                          <strong className="text-white font-mono">{currentDriver.plate}</strong>
                        </div>
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-neutral-800 text-xs">
                        <span className="text-emerald-400 font-bold">✓ Verificado y Seguro</span>
                        {currentDriver.status !== "aprobado" && (
                          <button
                            onClick={() => updateDriverStatus(currentDriver.id, "aprobado")}
                            className="bg-emerald-600 text-white px-3 py-1 rounded-lg font-bold"
                          >
                            Aprobar Chofer
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Tab 4: Gestión / Repartos */}
          {activeTab === "gestion" && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold">Gestión de Repartos y Comisiones</h2>
              <div className="space-y-3">
                {orders.map((o) => (
                  <div
                    key={o.id}
                    className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200 shadow-sm"} p-4 rounded-2xl border space-y-3`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-bold">#{o.id}</span>
                      <select
                        value={o.status}
                        onChange={(e) => {
                          const updated = orders.map((ord) =>
                            ord.id === o.id
                              ? { ...ord, status: e.target.value as Order["status"] }
                              : ord,
                          );
                          setOrders(updated);
                        }}
                        className="bg-neutral-800 text-xs text-amber-400 font-bold px-2 py-1 rounded-lg border border-neutral-700 outline-none"
                      >
                        <option value="Pendiente">Pendiente</option>
                        <option value="Preparando">Preparando</option>
                        <option value="En camino">En camino</option>
                        <option value="Entregado">Entregado</option>
                      </select>
                    </div>
                    <p className="text-xs opacity-70">
                      Servicio:{" "}
                      {o.kind === "moto" ? `Moto (${o.origin} ➔ ${o.destination})` : o.address} •
                      Chofer: <strong className="text-white">{o.driver}</strong> (Verificado ✓)
                    </p>
                    <div className="flex justify-between text-xs pt-2 border-t border-neutral-800">
                      <span>Comisión local: 0% · Servicio: ${SERVICE_FEE_MXN}</span>
                      <span className="font-bold text-emerald-400">
                        Pago repartidor: ${o.driverEarnings}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Rating Modal */}
        {ratingModalOrder && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div
              className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800 text-white" : "bg-white border-slate-200 text-slate-900"} w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-4 animate-in fade-in`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Star className="w-5 h-5 text-amber-400 fill-amber-400" /> Calificar Viaje #
                  {ratingModalOrder.id}
                </h3>
                <button
                  onClick={() => setRatingModalOrder(null)}
                  className="w-8 h-8 rounded-full bg-neutral-800 text-white flex items-center justify-center text-xs"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs opacity-75">
                ¿Cómo estuvo tu experiencia con {ratingModalOrder.driver}?
              </p>

              <div className="flex justify-center gap-3 py-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedStars(s)}
                    className="p-1 focus:outline-none"
                  >
                    <Star
                      className={`w-8 h-8 ${s <= selectedStars ? "text-amber-400 fill-amber-400" : "text-neutral-600"}`}
                    />
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Escribe un comentario opcional..."
                className="w-full p-3 rounded-xl bg-neutral-800 text-white text-xs border border-neutral-700 outline-none"
              />

              <button
                onClick={() => submitRating(ratingModalOrder.id, selectedStars, reviewText)}
                className="w-full bg-amber-400 text-black font-extrabold py-3 rounded-2xl hover:bg-amber-300 transition-colors shadow-lg text-sm"
              >
                Enviar Calificación
              </button>
            </div>
          </div>
        )}

        {/* Floating Cart Checkout Bar */}
        {cartCount > 0 && (
          <div className="absolute bottom-20 left-4 right-4 bg-amber-400 text-black p-4 rounded-2xl flex items-center justify-between shadow-2xl z-40 animate-in slide-in-from-bottom-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider opacity-80">
                {cart[0]?.localName}
              </p>
              <p className="font-black text-base">
                {cartCount} productos • ${cartTotal} MXN
              </p>
            </div>
            <button
              onClick={() => setIsCheckoutOpen(true)}
              className="bg-neutral-900 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-md hover:bg-black transition-colors flex items-center gap-1.5"
            >
              Pagar <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Register Store Modal */}
        {isRegisterStoreOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div
              className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800 text-white" : "bg-white border-slate-200 text-slate-900"} w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-5 animate-in fade-in`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <StoreIcon className="w-5 h-5 text-amber-400" /> Registro Autogestionado de Local
                </h3>
                <button
                  onClick={() => setIsRegisterStoreOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-800 text-white flex items-center justify-center text-xs"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleRegisterStore} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1 opacity-85">
                    Nombre del establecimiento *
                  </label>
                  <input
                    type="text"
                    required
                    value={newStoreName}
                    onChange={(e) => setNewStoreName(e.target.value)}
                    placeholder="Ej. Antojitos Doña Lety"
                    className="w-full p-2.5 rounded-xl bg-neutral-800 text-white border border-neutral-700 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 opacity-85">Categoría *</label>
                  <input
                    type="text"
                    required
                    value={newStoreKind}
                    onChange={(e) => setNewStoreKind(e.target.value)}
                    placeholder="Ej. Taquería, Postres, Abarrotes..."
                    className="w-full p-2.5 rounded-xl bg-neutral-800 text-white border border-neutral-700 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 opacity-85">Horario *</label>
                  <input
                    type="text"
                    required
                    value={newStoreHours}
                    onChange={(e) => setNewStoreHours(e.target.value)}
                    placeholder="Ej. 10 am - 9 pm"
                    className="w-full p-2.5 rounded-xl bg-neutral-800 text-white border border-neutral-700 outline-none"
                  />
                </div>
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                  <p className="font-bold">Comisión para locales: 0%</p>
                  <p className="opacity-80 mt-0.5">
                    En Acámbaro Go los locales siempre reciben el 100% de sus ventas.
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full bg-amber-400 text-black font-extrabold py-3 rounded-2xl hover:bg-amber-300 transition-colors shadow-lg text-sm mt-3"
                >
                  Registrar mi Negocio
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Register Driver Modal */}
        {isRegisterDriverOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div
              className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800 text-white" : "bg-white border-slate-200 text-slate-900"} w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-4 animate-in fade-in`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" /> Registro Seguro de Chofer
                </h3>
                <button
                  onClick={() => setIsRegisterDriverOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-800 text-white flex items-center justify-center text-xs"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleRegisterDriver} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1 opacity-85">Nombre completo *</label>
                  <input
                    type="text"
                    required
                    value={newDriverName}
                    onChange={(e) => setNewDriverName(e.target.value)}
                    placeholder="Ej. Juan Pérez García"
                    className="w-full p-2.5 rounded-xl bg-neutral-800 text-white border border-neutral-700 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 opacity-85">
                    Teléfono / WhatsApp *
                  </label>
                  <input
                    type="text"
                    required
                    value={newDriverPhone}
                    onChange={(e) => setNewDriverPhone(e.target.value)}
                    placeholder="417 123 4567"
                    className="w-full p-2.5 rounded-xl bg-neutral-800 text-white border border-neutral-700 outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold mb-1 opacity-85">Vehículo *</label>
                    <select
                      value={newDriverVehicle}
                      onChange={(e) =>
                        setNewDriverVehicle(e.target.value as "Moto" | "Bicicleta" | "Automóvil")
                      }
                      className="w-full p-2.5 rounded-xl bg-neutral-800 text-white border border-neutral-700 outline-none"
                    >
                      <option value="Moto">Moto</option>
                      <option value="Bicicleta">Bicicleta</option>
                      <option value="Automóvil">Automóvil</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 opacity-85">Placas</label>
                    <input
                      type="text"
                      value={newDriverPlate}
                      onChange={(e) => setNewDriverPlate(e.target.value)}
                      placeholder="Ej. ACAM-99"
                      className="w-full p-2.5 rounded-xl bg-neutral-800 text-white border border-neutral-700 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1 opacity-85">
                    Número de INE / Identificación Oficial *
                  </label>
                  <input
                    type="text"
                    required
                    value={newDriverIne}
                    onChange={(e) => setNewDriverIne(e.target.value)}
                    placeholder="Clave de elector INE..."
                    className="w-full p-2.5 rounded-xl bg-neutral-800 text-white border border-neutral-700 outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-emerald-600 text-white font-extrabold py-3 rounded-2xl hover:bg-emerald-700 transition-colors shadow-lg text-sm mt-3"
                >
                  Enviar Documentos para Validación
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Commission Configuration & Net Earnings Simulator Modal */}
        {isCommissionConfigOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div
              className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800 text-white" : "bg-white border-slate-200 text-slate-900"} w-full max-w-lg rounded-3xl border shadow-2xl p-6 space-y-5 animate-in fade-in max-h-[90vh] overflow-y-auto`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Percent className="w-5 h-5 text-amber-400" /> Configuración de Comisiones e
                  Incentivos
                </h3>
                <button
                  onClick={() => setIsCommissionConfigOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-800 text-white flex items-center justify-center text-xs"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-4 text-xs">
                {/* Commission Breakdown Section */}
                <div className="p-4 rounded-2xl bg-neutral-800/60 border border-neutral-700 space-y-2">
                  <h4 className="font-bold text-sm text-emerald-400">
                    📊 Esquema de Reparto Acámbaro Go
                  </h4>
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800">
                      <p className="opacity-70">Viajes en Moto (DiDi Style)</p>
                      <p className="text-base font-black text-emerald-400 mt-1">
                        85% Chofer / 15% App
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800">
                      <p className="opacity-70">Entregas de Comida & Mandados</p>
                      <p className="text-base font-black text-amber-400 mt-1">
                        90% Chofer / 10% App
                      </p>
                    </div>
                  </div>
                  <p className="opacity-70 pt-1">
                    Las propinas de los clientes se abonan al{" "}
                    <strong className="text-white">100%</strong> al repartidor sin deducción de
                    comisión.
                  </p>
                </div>

                {/* Daily Incentives Section */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 to-orange-500/15 border border-amber-500/30 space-y-3">
                  <h4 className="font-bold text-sm text-amber-400 flex items-center gap-1.5">
                    <Zap className="w-4 h-4" /> Incentivos Diarios & Bonos Activos
                  </h4>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center bg-neutral-900/60 p-2.5 rounded-xl">
                      <span>⏰ Bono Hora Pico (7:00 AM - 10:00 AM)</span>
                      <strong className="text-emerald-400">+$15 MXN / viaje</strong>
                    </div>
                    <div className="flex justify-between items-center bg-neutral-900/60 p-2.5 rounded-xl">
                      <span>🎯 Meta Diaria (8 viajes completados)</span>
                      <strong className="text-amber-400">+$120 MXN extra</strong>
                    </div>
                    <div className="flex justify-between items-center bg-neutral-900/60 p-2.5 rounded-xl">
                      <span>🌟 Bono Fin de Semana (Vie - Dom)</span>
                      <strong className="text-blue-400">+15% en tarifas</strong>
                    </div>
                  </div>
                </div>

                {/* Interactive Net Earnings Simulator */}
                <div className="p-4 rounded-2xl bg-neutral-800/60 border border-neutral-700 space-y-3">
                  <h4 className="font-bold text-sm text-white flex items-center gap-1.5">
                    <Wallet className="w-4 h-4 text-emerald-400" /> Simulador de Ganancias Netas por
                    Viaje
                  </h4>
                  <div>
                    <label className="block opacity-75 mb-1">
                      Tarifa bruta estimada del viaje (MXN):
                    </label>
                    <input
                      type="number"
                      value={simulatedFare}
                      onChange={(e) => setSimulatedFare(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-neutral-900 text-white border border-neutral-700 font-bold text-sm outline-none"
                    />
                  </div>
                  {(() => {
                    const gross = parseFloat(simulatedFare) || 0;
                    const commission = Math.round(gross * 0.15 * 100) / 100;
                    const net = Math.round((gross - commission) * 100) / 100;
                    return (
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800">
                          <p className="opacity-60 text-[10px]">Comisión Plataforma (15%)</p>
                          <p className="text-base font-bold text-rose-400">-${commission} MXN</p>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30">
                          <p className="opacity-75 text-[10px] text-emerald-300">
                            Tu Ganancia Neta
                          </p>
                          <p className="text-lg font-black text-emerald-400">${net} MXN</p>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <button
                  onClick={() => setIsCommissionConfigOpen(false)}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-2xl transition-colors shadow-lg text-sm mt-2"
                >
                  Entendido y Guardar Configuración
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Monetization Strategy & Revenue Projection Modal */}
        {isMonetizationModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div
              className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800 text-white" : "bg-white border-slate-200 text-slate-900"} w-full max-w-lg rounded-3xl border shadow-2xl p-6 space-y-5 animate-in fade-in max-h-[90vh] overflow-y-auto`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-amber-400" /> Modelo de Ganancias y
                  Monetización
                </h3>
                <button
                  onClick={() => setIsMonetizationModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-800 text-white flex items-center justify-center text-xs"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-4 text-xs">
                {/* Core Revenue Streams */}
                <div className="p-4 rounded-2xl bg-neutral-800/60 border border-neutral-700 space-y-3">
                  <h4 className="font-bold text-sm text-amber-400">
                    💡 Modelo Sostenible para Acámbaro Go (Sin Espantar Locales)
                  </h4>
                  <div className="space-y-2.5">
                    <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 space-y-1">
                      <div className="flex justify-between font-bold text-white">
                        <span>1. Plan Básico para Locales</span>
                        <span className="text-emerald-400">0% Comisión</span>
                      </div>
                      <p className="opacity-70">
                        El local recibe el 100% de su venta y mantiene su precio de mostrador. Cero
                        fricción para afiliar taquerías, fondas y tienditas rápidamente.
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 space-y-1">
                      <div className="flex justify-between font-bold text-white">
                        <span>2. Envío por Zona + Cuota Fija de Servicio</span>
                        <span className="text-emerald-400">Zona 1 $25 · Z2 $30 · Z3 $35–$40</span>
                      </div>
                      <p className="opacity-70">
                        Cuota de servicio fija: <strong>$5 MXN</strong>. Pago a repartidores:{" "}
                        <strong>$18 / $22 / $28–$32 MXN</strong> por zona (el local paga 0% de
                        comisión).
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 space-y-1">
                      <div className="flex justify-between font-bold text-white">
                        <span>3. Plan Socio Opcional para Locales</span>
                        <span className="text-amber-400">$199 - $349 MXN / mes</span>
                      </div>
                      <p className="opacity-70">
                        Para negocios con gran volumen: menú completo, botón de promociones,
                        analíticas y mejor posicionamiento en la app.
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 space-y-1">
                      <div className="flex justify-between font-bold text-white">
                        <span>4. Publicidad Semanal y Moto-Taxi Ajustada</span>
                        <span className="text-blue-400">Impulsos $100-$200 / Cuota fija</span>
                      </div>
                      <p className="opacity-70">
                        Promociones semanales (comida del día) y cobro justo por viaje en moto-taxi
                        para retener conductores.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Revenue Projection Simulator */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-neutral-900 to-neutral-950 border border-amber-500/30 space-y-3">
                  <h4 className="font-bold text-sm text-emerald-400 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" /> Simulador de Ingresos Mensuales
                    de la App
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block opacity-75 mb-1">Pedidos de Comida / mes:</label>
                      <input
                        type="number"
                        value={simulatedMonthlyOrders}
                        onChange={(e) => setSimulatedMonthlyOrders(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-neutral-800 text-white border border-neutral-700 font-bold outline-none"
                      />
                    </div>
                    <div>
                      <label className="block opacity-75 mb-1">Viajes en Moto / mes:</label>
                      <input
                        type="number"
                        value={simulatedMonthlyMoto}
                        onChange={(e) => setSimulatedMonthlyMoto(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-neutral-800 text-white border border-neutral-700 font-bold outline-none"
                      />
                    </div>
                  </div>

                  {(() => {
                    const ordersCount = parseInt(simulatedMonthlyOrders) || 0;
                    const motoCount = parseInt(simulatedMonthlyMoto) || 0;
                    // 0% store commission: platform earns $5 service fee + ~$7 delivery margin (~$12/order)
                    const ordersRevenue = ordersCount * 12;
                    // Moto-taxi coming soon; illustrative flat margin $7.5 per trip
                    const motoRevenue = motoCount * 7.5;
                    const adsRevenue = 5 * 500; // 5 sponsored stores
                    const totalMonthly = Math.round(ordersRevenue + motoRevenue + adsRevenue);

                    return (
                      <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 space-y-2 text-center">
                        <p className="text-xs opacity-75 text-emerald-300">
                          Ingresos Mensuales Proyectados para la App
                        </p>
                        <p className="text-3xl font-black text-emerald-400">
                          ${totalMonthly.toLocaleString()}{" "}
                          <span className="text-xs font-normal">MXN / mes</span>
                        </p>
                        <div className="flex justify-around text-[10px] opacity-75 pt-1 border-t border-emerald-500/20">
                          <span>Comidas: ${Math.round(ordersRevenue).toLocaleString()}</span>
                          <span>Motos: ${Math.round(motoRevenue).toLocaleString()}</span>
                          <span>Publicidad: ${adsRevenue}</span>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <button
                  onClick={() => setIsMonetizationModalOpen(false)}
                  className="w-full bg-amber-400 hover:bg-amber-300 text-black font-extrabold py-3 rounded-2xl transition-colors shadow-lg text-sm mt-2"
                >
                  Guardar y Cerrar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Checkout Modal */}
        {isCheckoutOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div
              className={`${theme === "dark" ? "bg-neutral-900 border-neutral-800 text-white" : "bg-white border-slate-200 text-slate-900"} w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-5 animate-in fade-in`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">Método de Pago</h3>
                <button
                  onClick={() => setIsCheckoutOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-800 text-white flex items-center justify-center text-xs"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold opacity-80">Selecciona tu zona de entrega</p>
                <div className="grid grid-cols-3 gap-2">
                  {DELIVERY_ZONES.map((zone) => (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => setSelectedZone(zone.id)}
                      className={`p-2 rounded-xl border text-[11px] font-bold transition-all ${
                        selectedZone === zone.id
                          ? "border-amber-400 bg-amber-400/15 text-amber-400"
                          : "border-neutral-700 opacity-70"
                      }`}
                    >
                      <div>{zone.label}</div>
                      <div className="text-[10px] font-normal">{zone.shippingText} MXN</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("efectivo")}
                  className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${paymentMethod === "efectivo" ? "border-amber-400 bg-amber-400/10 text-amber-400" : "border-neutral-700 opacity-60"}`}
                >
                  <Bike className="w-5 h-5" /> Efectivo
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("spei")}
                  className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${paymentMethod === "spei" ? "border-amber-400 bg-amber-400/10 text-amber-400" : "border-neutral-700 opacity-60"}`}
                >
                  <Building2 className="w-5 h-5" /> SPEI
                </button>
                <button
                  type="button"
                  disabled
                  className="p-3 rounded-xl border border-neutral-700 text-xs font-bold flex flex-col items-center gap-1 opacity-50 cursor-not-allowed"
                >
                  <CreditCard className="w-5 h-5" />
                  <span>Tarjeta</span>
                  <span className="text-[9px] font-semibold text-amber-400">Próximamente</span>
                </button>
              </div>

              <p className="text-[11px] opacity-70">
                Pago con tarjeta próximamente. Por ahora puedes pagar en efectivo o transferencia
                SPEI.
              </p>

              {paymentMethod === "spei" && (
                <div className="bg-neutral-800 p-4 rounded-2xl space-y-2 text-xs text-neutral-300">
                  <div className="flex items-center gap-2 text-amber-400 font-bold">
                    <Building2 className="w-4 h-4" /> Transferencia Bancaria SPEI
                  </div>
                  <p>
                    Banco: <strong className="text-white">BBVA México</strong>
                  </p>
                  <p>
                    CLABE Interbancaria:{" "}
                    <strong className="text-white font-mono">012180001234567890</strong>
                  </p>
                  <p>
                    Beneficiario: <strong className="text-white">Acámbaro Go</strong>
                  </p>
                </div>
              )}

              <div className="space-y-1 text-xs pt-2">
                <div className="flex justify-between opacity-70">
                  <span>Subtotal</span>
                  <span>${cartTotal} MXN</span>
                </div>
                <div className="flex justify-between opacity-70">
                  <span>Envío ({activeZone.label})</span>
                  <span>{activeZone.shippingText} MXN</span>
                </div>
                <div className="flex justify-between opacity-70">
                  <span>Cuota de servicio</span>
                  <span>${SERVICE_FEE_MXN} MXN</span>
                </div>
                <div className="flex justify-between font-bold text-sm pt-2 border-t border-neutral-800">
                  <span>Total estimado</span>
                  <span className="text-amber-400">
                    ${cartTotal + activeZone.shipping + SERVICE_FEE_MXN} MXN
                  </span>
                </div>
              </div>

              <button
                onClick={handlePlaceOrder}
                className="w-full bg-amber-400 text-black font-extrabold py-3 rounded-2xl hover:bg-amber-300 transition-colors shadow-lg text-sm"
              >
                Confirmar pedido (${cartTotal + activeZone.shipping + SERVICE_FEE_MXN} MXN)
              </button>
            </div>
          </div>
        )}

        {/* Floating Bottom Tab Bar */}
        <div className="absolute bottom-6 left-6 right-6 z-30">
          <div
            className={`${theme === "dark" ? "bg-neutral-900/90 border-neutral-800/80 text-neutral-400" : "bg-slate-900/90 border-slate-800 text-slate-300"} backdrop-blur-md border p-1.5 rounded-full flex items-center justify-around shadow-2xl`}
          >
            <button
              onClick={() => {
                setActiveTab("pedidos");
                setSelectedLocal(null);
              }}
              className={`flex-1 py-2 rounded-full flex flex-col items-center justify-center text-[8px] font-bold transition-all ${
                activeTab === "pedidos" ? "bg-amber-400 text-black shadow-md" : "hover:text-white"
              }`}
            >
              <ShoppingBag className="w-3 h-3" />
              <span>Pedir</span>
            </button>
            <button
              onClick={() => setActiveTab("moto")}
              className={`flex-1 py-2 rounded-full flex flex-col items-center justify-center text-[8px] font-bold transition-all ${
                activeTab === "moto" ? "bg-emerald-500 text-black shadow-md" : "hover:text-white"
              }`}
            >
              <Bike className="w-3 h-3" />
              <span>Moto</span>
            </button>
            <button
              onClick={() => setActiveTab("historial")}
              className={`flex-1 py-2 rounded-full flex flex-col items-center justify-center text-[8px] font-bold transition-all ${
                activeTab === "historial" ? "bg-amber-400 text-black shadow-md" : "hover:text-white"
              }`}
            >
              <History className="w-3 h-3" />
              <span>Historial</span>
            </button>
            <button
              onClick={() => setActiveTab("wallet")}
              className={`flex-1 py-2 rounded-full flex flex-col items-center justify-center text-[8px] font-bold transition-all ${
                activeTab === "wallet" ? "bg-amber-400 text-black shadow-md" : "hover:text-white"
              }`}
            >
              <Wallet className="w-3 h-3" />
              <span>Billetera</span>
            </button>
            <button
              onClick={() => setActiveTab("repartidores")}
              className={`flex-1 py-2 rounded-full flex flex-col items-center justify-center text-[8px] font-bold transition-all ${
                activeTab === "repartidores"
                  ? "bg-amber-400 text-black shadow-md"
                  : "hover:text-white"
              }`}
            >
              <UserCheck className="w-3 h-3" />
              <span>Choferes</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const ERRAND_IDEAS = [
  { id: "tienda", label: "Algo de la tienda", text: "De la tienda: " },
  { id: "medicina", label: "Medicina de farmacia", text: "De la farmacia: " },
  { id: "paquete", label: "Recoger un paquete", text: "Recoger un paquete en " },
  { id: "recibo", label: "Pagar un recibo", text: "Pagar el recibo de " },
];
