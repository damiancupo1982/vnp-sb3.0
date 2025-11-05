import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  Product,
  Movement,
  Sale,
  SaleItem,
  Court,
  CourtService,
  CourtReservation,
  CourtBill,
  Expense,
  AdminTurn,
  TurnClosure,
  BusinessConfig,
  UserAccount
} from '../types';
import {
  getProducts,
  getMovements,
  getSales,
  getCourts,
  getCourtServices,
  getReservations,
  getCourtBills,
  getExpenses,
  getAdminTurns,
  getTurnClosures,
  getActiveTurn,
  initializeDefaultData,
  getBusinessConfig,
  saveBusinessConfig,
  getUsers,
  addUserAccount as addUserAccountDb,
  updateUserAccount as updateUserAccountDb,
  deleteUserAccount as deleteUserAccountDb
} from '../utils/db';
import { getCarnets } from '../utils/carnetsDb';

/** ---- Helpers internos para retiros ---- */
type PaymentMethod = 'efectivo' | 'transferencia' | 'expensa' | 'combinado';
type TransactionKind = 'kiosk' | 'court' | 'retiro' | 'gasto' | 'caja-inicial';

interface PaymentBreakdown {
  efectivo?: number;
  transferencia?: number;
  expensa?: number;
}

interface GenericTransaction {
  id: string;
  kind: TransactionKind;
  receiptNumber: string;      // RT-YYYY-NNNNNN para retiro
  total: number;              // NEGATIVO para retiro
  paymentMethod: PaymentMethod;
  paymentBreakdown?: PaymentBreakdown; // { efectivo: -monto } en retiro
  adminName?: string;
  notes?: string;
  createdAt: string;
}

function nextReceipt(prefix: string = 'RT') {
  const year = new Date().getFullYear();
  const seq = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
  return `${prefix}-${year}-${seq}`;
}

function pushLocalTransaction(tx: GenericTransaction) {
  const key = 'villanueva-transactions';
  const list: GenericTransaction[] = JSON.parse(localStorage.getItem(key) || '[]');
  list.unshift(tx);
  localStorage.setItem(key, JSON.stringify(list));
}

interface OpenBill {
  reservationId: string;
  courtId: string;
  items: SaleItem[];
  total: number;
  customerName?: string;
  lotNumber?: string;
}

interface StoreState {
  products: Product[];
  movements: Movement[];
  sales: Sale[];
  courts: Court[];
  courtServices: CourtService[];
  reservations: CourtReservation[];
  courtBills: CourtBill[];
  expenses: Expense[];
  adminTurns: AdminTurn[];
  turnClosures: TurnClosure[];
  activeTurn: AdminTurn | null;
  carnets: any[]; // Carnets de socios
  cart: SaleItem[];
  openBills: OpenBill[]; // Facturas abiertas de canchas
  isLoading: boolean;
  isAdmin: boolean;
  businessConfig: BusinessConfig | null;
  users: UserAccount[];
  currentUser: UserAccount | null;

  // Actions
  setProducts: (products: Product[]) => void;
  setMovements: (movements: Movement[]) => void;
  setSales: (sales: Sale[]) => void;
  setCourts: (courts: Court[]) => void;
  setCourtServices: (services: CourtService[]) => void;
  setReservations: (reservations: CourtReservation[]) => void;
  setCourtBills: (bills: CourtBill[]) => void;
  setExpenses: (expenses: Expense[]) => void;
  setAdminTurns: (turns: AdminTurn[]) => void;
  setTurnClosures: (closures: TurnClosure[]) => void;
  setActiveTurn: (turn: AdminTurn | null) => void;
  setCarnets: (carnets: any[]) => void;
  setOpenBills: (bills: OpenBill[]) => void;
  addOpenBill: (bill: OpenBill) => void;
  removeOpenBill: (reservationId: string) => void;
  updateOpenBill: (reservationId: string, updates: Partial<OpenBill>) => void;
  addToCart: (product: Product, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  setLoading: (loading: boolean) => void;
  setAdmin: (isAdmin: boolean) => void;
  setBusinessConfig: (config: BusinessConfig | null) => void;
  setUsers: (users: UserAccount[]) => void;
  setCurrentUser: (user: UserAccount | null) => void;
  updateBusinessProfile: (updates: Partial<BusinessConfig>) => Promise<BusinessConfig>;
  createUserAccount: (
    user: Omit<UserAccount, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<UserAccount>;
  updateUserAccount: (id: string, updates: Partial<UserAccount>) => Promise<UserAccount | null>;
  removeUserAccount: (id: string) => Promise<boolean>;
  login: (username: string, password: string) => Promise<{ success: boolean; message?: string; user?: UserAccount }>;
  logout: () => void;

  /** NUEVO: registrar retiro de efectivo o transferencia y actualizar totales del turno */
  withdrawCash: (amount: number, notes?: string, method?: 'efectivo' | 'transferencia') => Promise<void>;
  
  // Computed
  getCartTotal: () => number;
  refreshData: () => Promise<void>;
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      products: [],
      movements: [],
      sales: [],
      courts: [],
      courtServices: [],
      reservations: [],
      courtBills: [],
      expenses: [],
      adminTurns: [],
      turnClosures: [],
      activeTurn: null,
      carnets: [],
      cart: [],
      openBills: [],
      isLoading: false,
      isAdmin: false,
      businessConfig: null,
      users: [],
      currentUser: null,
      
      setProducts: (products) => set({ products }),
      setMovements: (movements) => set({ movements }),
      setSales: (sales) => set({ sales }),
      setCourts: (courts) => set({ courts }),
      setCourtServices: (courtServices) => set({ courtServices }),
      setReservations: (reservations) => set({ reservations }),
      setCourtBills: (courtBills) => set({ courtBills }),
      setExpenses: (expenses) => set({ expenses }),
      setAdminTurns: (adminTurns) => set({ adminTurns }),
      setTurnClosures: (turnClosures) => set({ turnClosures }),
      setActiveTurn: (activeTurn) => set({ activeTurn }),
      setCarnets: (carnets) => set({ carnets }),
      setOpenBills: (openBills) => set({ openBills }),
      addOpenBill: (bill) => {
        const openBills = get().openBills;
        set({ openBills: [...openBills, bill] });
        localStorage.setItem('villanueva-open-bills', JSON.stringify([...openBills, bill]));
      },
      removeOpenBill: (reservationId) => {
        const openBills = get().openBills;
        const updated = openBills.filter(bill => bill.reservationId !== reservationId);
        set({ openBills: updated });
        localStorage.setItem('villanueva-open-bills', JSON.stringify(updated));
      },
      updateOpenBill: (reservationId, updates) => {
        const openBills = get().openBills;
        const updated = openBills.map(bill =>
          bill.reservationId === reservationId ? { ...bill, ...updates } : bill
        );
        set({ openBills: updated });
        localStorage.setItem('villanueva-open-bills', JSON.stringify(updated));
      },
      setLoading: (isLoading) => set({ isLoading }),
      setAdmin: (isAdmin) => {
        const currentUser = get().currentUser;
        if (!isAdmin && currentUser?.role === 'admin') {
          set({ isAdmin: false, currentUser: null });
        } else {
          set({ isAdmin });
        }
      },
      setBusinessConfig: (businessConfig) => set({ businessConfig }),
      setUsers: (users) => set({ users }),
      setCurrentUser: (user) => set({ currentUser: user, isAdmin: !!user && user.role === 'admin' }),
      updateBusinessProfile: async (updates) => {
        const updated = await saveBusinessConfig(updates);
        set({ businessConfig: updated });
        return updated;
      },
      createUserAccount: async (user) => {
        const newUser = await addUserAccountDb(user);
        set((state) => ({ users: [...state.users, newUser] }));
        return newUser;
      },
      updateUserAccount: async (id, updates) => {
        const updated = await updateUserAccountDb(id, updates);
        if (!updated) return null;
        set((state) => {
          const users = state.users.map(user => user.id === id ? updated : user);
          const next: Partial<StoreState> = { users };
          if (state.currentUser?.id === id) {
            next.currentUser = updated;
            next.isAdmin = updated.role === 'admin';
          }
          return next as Partial<StoreState>;
        });
        return updated;
      },
      removeUserAccount: async (id) => {
        const success = await deleteUserAccountDb(id);
        if (!success) return false;
        set((state) => {
          const users = state.users.filter(user => user.id !== id);
          const next: Partial<StoreState> = { users };
          if (state.currentUser?.id === id) {
            next.currentUser = null;
            next.isAdmin = false;
          }
          return next as Partial<StoreState>;
        });
        return true;
      },
      login: async (username, password) => {
        const trimmed = username.trim();
        if (!trimmed) {
          return { success: false, message: 'Ingrese el usuario' };
        }

        let users = get().users;
        if (!users.length) {
          users = await getUsers();
          set({ users });
        }

        const found = users.find(user => user.username.toLowerCase() === trimmed.toLowerCase());
        if (!found) {
          return { success: false, message: 'Usuario no encontrado' };
        }
        if (!found.isActive) {
          return { success: false, message: 'Usuario desactivado' };
        }
        if (found.password !== password) {
          return { success: false, message: 'Contraseña incorrecta' };
        }

        set({ currentUser: found, isAdmin: found.role === 'admin' });
        return { success: true, user: found };
      },
      logout: () => {
        set({ currentUser: null, isAdmin: false });
      },
      
      addToCart: (product, quantity) => {
        const cart = get().cart;
        const existingItem = cart.find(item => item.product.id === product.id);
        
        if (existingItem) {
          const newQuantity = existingItem.quantity + quantity;
          set({
            cart: cart.map(item =>
              item.product.id === product.id
                ? { ...item, quantity: newQuantity, subtotal: newQuantity * product.price }
                : item
            )
          });
        } else {
          set({
            cart: [...cart, {
              product,
              quantity,
              subtotal: quantity * product.price
            }]
          });
        }
      },
      
      removeFromCart: (productId) => {
        set({
          cart: get().cart.filter(item => item.product.id !== productId)
        });
      },
      
      updateCartQuantity: (productId, quantity) => {
        if (quantity <= 0) {
          get().removeFromCart(productId);
          return;
        }
        
        set({
          cart: get().cart.map(item =>
            item.product.id === productId
              ? { ...item, quantity, subtotal: quantity * item.product.price }
              : item
          )
        });
      },
      
      clearCart: () => set({ cart: [] }),
      
      /** NUEVO: retiro de efectivo o transferencia */
      withdrawCash: async (amount, notes, method = 'efectivo') => {
        if (!amount || amount <= 0) return;

        const state = get();
        const activeTurn = state.activeTurn;

        // 1) Registrar transacción local (para exportación y/o historial)
        const tx: GenericTransaction = {
          id: crypto?.randomUUID ? crypto.randomUUID() : `tx_${Date.now()}`,
          kind: 'retiro',
          receiptNumber: nextReceipt('RT'),
          total: -Math.abs(amount),
          paymentMethod: method,
          paymentBreakdown: method === 'efectivo'
            ? { efectivo: -Math.abs(amount) }
            : { transferencia: -Math.abs(amount) },
          adminName: activeTurn?.adminName ?? 'Admin',
          notes,
          createdAt: new Date().toISOString(),
        };
        pushLocalTransaction(tx);

        // 2) Actualizar totales de turno en memoria
        if (activeTurn) {
          const updatedTurn: AdminTurn = {
            ...activeTurn,
            totals: {
              ...activeTurn.totals,
              efectivo: method === 'efectivo'
                ? (activeTurn.totals?.efectivo ?? 0) - Math.abs(amount)
                : (activeTurn.totals?.efectivo ?? 0),
              transferencia: method === 'transferencia'
                ? (activeTurn.totals?.transferencia ?? 0) - Math.abs(amount)
                : (activeTurn.totals?.transferencia ?? 0),
              total: (activeTurn.totals?.total ?? 0) - Math.abs(amount),
              expensa: activeTurn.totals?.expensa ?? 0,
            }
          };
          set({ activeTurn: updatedTurn });
        }

        // 3) Disparar evento para que otras páginas se actualicen
        window.dispatchEvent(new CustomEvent('withdrawal-added', { detail: tx }));
      },
      
      getCartTotal: () => {
        return get().cart.reduce((total, item) => total + item.subtotal, 0);
      },
      
      refreshData: async () => {
        set({ isLoading: true });
        try {
          await initializeDefaultData();
          const [
            products,
            movements,
            sales,
            courts,
            courtServices,
            reservations,
            courtBills,
            expenses,
            adminTurns,
            turnClosures,
            activeTurn,
            carnets,
            businessConfig,
            users
          ] = await Promise.all([
            getProducts(),
            getMovements(),
            getSales(),
            getCourts(),
            getCourtServices(),
            getReservations(),
            getCourtBills(),
            getExpenses(),
            getAdminTurns(),
            getTurnClosures(),
            getActiveTurn(),
            getCarnets(),
            getBusinessConfig(),
            getUsers()
          ]);

          // Cargar facturas abiertas desde localStorage
          const openBills = JSON.parse(localStorage.getItem('villanueva-open-bills') || '[]');

          set({
            products,
            movements,
            sales,
            courts,
            courtServices,
            reservations,
            courtBills,
            expenses,
            adminTurns,
            turnClosures,
            activeTurn,
            carnets,
            openBills,
            businessConfig: businessConfig || null,
            users
          });

          const currentUser = get().currentUser;
          if (currentUser) {
            const refreshedUser = users.find(user => user.id === currentUser.id);
            if (refreshedUser) {
              set({ currentUser: refreshedUser, isAdmin: refreshedUser.role === 'admin' });
            } else {
              set({ currentUser: null, isAdmin: false });
            }
          }
        } catch (error) {
          console.error('Error refreshing data:', error);
        } finally {
          set({ isLoading: false });
        }
      }
    }),
    {
      name: 'villanueva-padel-store',
      partialize: (state) => ({
        isAdmin: state.isAdmin,
        openBills: state.openBills,
        currentUser: state.currentUser
      }),
      onRehydrateStorage: () => (state) => {
        // Sincronizar openBills con localStorage al rehidratar
        if (state) {
          const openBills = JSON.parse(localStorage.getItem('villanueva-open-bills') || '[]');
          state.openBills = openBills;
          if (state.currentUser) {
            state.isAdmin = state.currentUser.role === 'admin';
          }
        }
      }
    }
  )
);
