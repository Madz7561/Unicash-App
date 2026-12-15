import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  INITIAL_SETTINGS,
  CATEGORIES,
  QUICK_ADD_EXPENSES,
  QUICK_ADD_INCOME,
} from './constants';
import CategoryIcon from './components/CategoryIcon';
import Charts from './components/Charts';
import {
  fetchNetworkInfo,
  loginApi,
  registerApi,
  fetchUserDataApi,
  saveUserDataApi,
  fetchAllUsersAdminApi,
  resetUserPasswordAdminApi,
  toggleUserSuspensionAdminApi,
  deleteUserAdminApi,
  fetchNotificationsApi,
  createNotificationApi,
  deleteNotificationApi,
  submitFeedbackApi,
  fetchFeedbacksApi,
  deleteFeedbackApi,
  resetUserPasswordSelfApi,
  googleLoginApi,
  linkLegacyAccountApi,
  saveCloudDailyBackupApi,
  setUsernamePasswordApi,
} from './apiService';
import {
  Plus,
  Trash2,
  Calendar,
  Settings,
  PieChart,
  Sun,
  Moon,
  Download,
  Search,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Edit3,
  AlertTriangle,
  Clock,
  Smartphone,
  Copy,
  Check,
  Share2,
  LogOut,
  Lock,
  User,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  ChevronDown,
  PhoneCall,
  MessageSquare,
  Users,
  HandCoins,
  CheckCircle2,
  MessageCircle,
  Send,
  Sparkles,
  Receipt,
  Landmark,
  CreditCard,
  ArrowLeftRight,
  Banknote,
  StickyNote,
  Pin,
  Bell,
  FileText,
  CheckSquare,
  Square,
  Shield,
  RefreshCw,
  UserX,
  UserCheck,
  Ban,
} from 'lucide-react';
import './App.css';

const AVATARS = ['🎓', '⚡', '🎒', '☕', '🚀', '💡', '🦁', '🌸', '💻', '🎧'];

// Helper to detect if a transaction is an internal transfer (ATM withdrawal / deposit)
export const isTransferTx = (t) => {
  if (!t) return false;
  if (t.isTransfer === true) return true;
  if (t.category === 'transfer') return true;
  const idStr = String(t.id || '');
  if (idStr.startsWith('tx-tf-')) return true;
  const note = String(t.note || '').toLowerCase();
  if (note.includes('atm') || note.includes('bank ➔ cash') || note.includes('cash ➔ bank') || note.includes('තැන්පතුව') || note.includes('මුදල් ගැනීම')) {
    return true;
  }
  return false;
};

// Helper to get local date in YYYY-MM-DD format (resets exactly at 12:00 AM local time)
const getLocalDateString = (dateObj = new Date()) => {
  const d = new Date(dateObj);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function App() {
  // Current logged in user profile: { id, username, name, avatar }
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('unicash_auth_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Auth screen mode: 'login' | 'register'
  const [authMode, setAuthMode] = useState('login');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Register fields
  const [regName, setRegName] = useState('');
  const [regAvatar, setRegAvatar] = useState('🎓');
  const [regBalance, setRegBalance] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  // Active user data
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [transactions, setTransactions] = useState([]);
  const [loans, setLoans] = useState([]);
  const [notes, setNotes] = useState([]);

  // Notes & Reminders State
  const [noteFormOpen, setNoteFormOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteTag, setNoteTag] = useState('debt'); // 'debt' | 'reminder' | 'expense' | 'general'
  const [noteColor, setNoteColor] = useState('amber'); // 'amber' | 'emerald' | 'purple' | 'blue' | 'rose' | 'slate'
  const [noteDueDate, setNoteDueDate] = useState('');
  const [noteIsPinned, setNoteIsPinned] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteFilter, setNoteFilter] = useState('all'); // 'all' | 'active' | 'debt' | 'reminder' | 'done'
  const [noteSearch, setNoteSearch] = useState('');

  // Active navigation tab: 'wallet' | 'history' | 'loans' | 'analytics' | 'settings'
  const [activeTab, setActiveTab] = useState('wallet');
  // Privacy blur toggle for account balances (individual per card, controlled by settings.privacyBlur)
  const [showTotalBalance, setShowTotalBalance] = useState(false);
  const [showCashBalance, setShowCashBalance] = useState(false);
  const [showBankBalance, setShowBankBalance] = useState(false);
  const [lastAutoBackupAt, setLastAutoBackupAt] = useState(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const loadedBuildTimeRef = useRef(null);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);

  // Global Admin Notifications + Bell Icon Drawer
  const [notifications, setNotifications] = useState([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [lastReadNotifTs, setLastReadNotifTs] = useState(0);
  const [adminNotifTitle, setAdminNotifTitle] = useState('');
  const [adminNotifMsg, setAdminNotifMsg] = useState('');
  const [adminNotifType, setAdminNotifType] = useState('update');
  const [adminNotifSending, setAdminNotifSending] = useState(false);

  // Customer Feedback & Feature Requests
  const [feedbackType, setFeedbackType] = useState('feature');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [feedbackSending, setFeedbackSending] = useState(false);
  const [adminFeedbacks, setAdminFeedbacks] = useState([]);
  const [forgotPwOpen, setForgotPwOpen] = useState(false);
  const [forgotPwUsername, setForgotPwUsername] = useState('');
  const [forgotPwNewPass, setForgotPwNewPass] = useState('');
  const [forgotPwSent, setForgotPwSent] = useState(false);
  const [forgotPwLoading, setForgotPwLoading] = useState(false);
  const [forgotPwError, setForgotPwError] = useState('');

  // Customer Feature Request & Feedback States
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState('feature'); // 'feature' | 'improvement' | 'bug'
  const [feedbackText, setFeedbackText] = useState('');

  // Quick Expense Widget Mode (?quick=1 for Android & iOS Home/Lock Screen Widgets)
  const [isQuickWidgetOpen, setIsQuickWidgetOpen] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      return p.get('quick') === '1' || p.get('quick') === 'true';
    } catch { return false; }
  });
  const [quickWidgetAmount, setQuickWidgetAmount] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('amount') || '';
    } catch { return ''; }
  });
  const [quickWidgetCategory, setQuickWidgetCategory] = useState(() => {
    try {
      const c = new URLSearchParams(window.location.search).get('cat');
      return c && CATEGORIES[c] ? c : 'lunch';
    } catch { return 'lunch'; }
  });
  const [quickWidgetAccount, setQuickWidgetAccount] = useState('cash');
  const [quickWidgetNote, setQuickWidgetNote] = useState('');
  const [quickWidgetSavedMsg, setQuickWidgetSavedMsg] = useState('');
  const [widgetGuidePlatform, setWidgetGuidePlatform] = useState(() => {
    try {
      return /android/i.test(navigator.userAgent) ? 'android' : 'ios';
    } catch { return 'ios'; }
  });
  const [copiedWidgetUrl, setCopiedWidgetUrl] = useState(false);

  // Input form state (Expenses / Cash additions)
  const [entryType, setEntryType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState('lunch');
  const [entryAccount, setEntryAccount] = useState('cash'); // 'cash' | 'bank'
  const [entryDate, setEntryDate] = useState(() => getLocalDateString());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [selectedAccountFilter, setSelectedAccountFilter] = useState('all'); // 'all' | 'cash' | 'bank'

  // Loan & Debt Modal state (Tracking both Lent & Borrowed money)
  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [loanType, setLoanType] = useState('lent'); // 'lent' | 'borrowed'
  const [loanFriendName, setLoanFriendName] = useState('');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanNote, setLoanNote] = useState('');
  const [loanPhone, setLoanPhone] = useState('');
  const [loanDate, setLoanDate] = useState(() => getLocalDateString());
  const [loanPaymentSource, setLoanPaymentSource] = useState('cash'); // 'cash' | 'bank' | 'direct_bill' | 'none'
  const [debtDirectionFilter, setDebtDirectionFilter] = useState('all'); // 'all' | 'lent' | 'borrowed'
  const [loanFilter, setLoanFilter] = useState('all'); // 'all' | 'pending' | 'settled'
  const [loanSearch, setLoanSearch] = useState('');

  // Edit current balance directly
  const [isEditingBalance, setIsEditingBalance] = useState(false);
  const [balanceEditTarget, setBalanceEditTarget] = useState('cash'); // 'cash' | 'bank'
  const [directBalanceInput, setDirectBalanceInput] = useState('');

  // ATM Transfer Modal (Bank to Cash in Hand / Deposit)
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferAmount, setTransferAmount] = useState('');
  const [transferDirection, setTransferDirection] = useState('bank-to-cash'); // 'bank-to-cash' | 'cash-to-bank'

  // Toast feedback state
  const [toastMsg, setToastMsg] = useState('');

  // User menu dropdown & iPhone modal
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isPhoneModalOpen, setIsPhoneModalOpen] = useState(false);
  const [networkInfo, setNetworkInfo] = useState({
    ip: '172.20.10.6',
    port: 5173,
    url: 'http://172.20.10.6:5173',
    tunnelUrl: 'https://korean-planet-valuable-jet.trycloudflare.com',
  });
  const [copied, setCopied] = useState(false);
  const [syncStatus, setSyncStatus] = useState('synced'); // 'synced' | 'syncing' | 'offline'

  // Custom Daily Spending Limit (0 extra API / DB cost - LocalStorage Cache)
  const [dailyLimit, setDailyLimit] = useState(() => {
    try {
      const saved = localStorage.getItem('unicash_daily_limit');
      return saved !== null ? Number(saved) : 1500;
    } catch {
      return 1500;
    }
  });
  const [isEditingLimit, setIsEditingLimit] = useState(false);
  const [limitInput, setLimitInput] = useState('');

  // Category-specific budget limitations (e.g. { breakfast: 300, lunch: 400, dinner: 400, reload: 500 })
  const [categoryLimits, setCategoryLimits] = useState(() => {
    try {
      const saved = localStorage.getItem('unicash_category_limits');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [isCatLimitModalOpen, setIsCatLimitModalOpen] = useState(false);

  // Auto-detect 12:00 AM Midnight New Day Transition
  const [currentDateStr, setCurrentDateStr] = useState(() => getLocalDateString());

  // Admin Control Panel States
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminSearch, setAdminSearch] = useState('');
  const [adminResetModalUser, setAdminResetModalUser] = useState(null);
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminResetting, setAdminResetting] = useState(false);

  // Check if current user has Admin privileges (dedicated ADMIN account only; madz7561 is a normal user)
  const isAdmin = useMemo(() => {
    if (!currentUser) return false;
    const u = String(currentUser.username || '').toLowerCase().trim();
    return u === 'admin' || currentUser.role === 'admin';
  }, [currentUser]);

  // Load all users whenever Admin tab is opened
  const loadAdminUsers = async () => {
    setAdminLoading(true);
    try {
      const list = await fetchAllUsersAdminApi();
      setAdminUsers(list);
    } catch (err) {
      console.error(err);
      showToast('Error loading user database');
    } finally {
      setAdminLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin && activeTab === 'admin') {
      loadAdminUsers();
      fetchFeedbacksApi().then(setAdminFeedbacks);
    }
  }, [isAdmin, activeTab]);

  // Dedicated ADMIN account opens directly into Admin tab only
  useEffect(() => {
    if (isAdmin) {
      setActiveTab('admin');
    }
  }, [isAdmin]);

  // Always scroll to top when switching tabs (fixes landing at bottom from View All CTA)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  // In-App Live Update Checker (polls /version.json for Capacitor APK & PWA)
  const checkForAppUpdate = async (manual = false) => {
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const info = await res.json();
      if (!info || !info.buildTime) return;
      if (!loadedBuildTimeRef.current) {
        loadedBuildTimeRef.current = info.buildTime;
        if (manual) showToast(settings.language === 'si' ? '✅ ඔබ භාවිතා කරන්නේ අලුත්ම Version එකයි!' : '✅ You are on the latest version!');
      } else if (info.buildTime > loadedBuildTimeRef.current) {
        setUpdateAvailable(true);
      } else if (manual) {
        showToast(settings.language === 'si' ? '✅ ඔබ භාවිතා කරන්නේ අලුත්ම Version එකයි!' : '✅ You are on the latest version!');
      }
    } catch {}
  };

  const applyAppUpdate = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
    } catch {}
    window.location.reload();
  };

  useEffect(() => {
    checkForAppUpdate(false);
    const timer = setInterval(() => checkForAppUpdate(false), 60000);
    const onVis = () => {
      if (document.visibilityState === 'visible') checkForAppUpdate(false);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Capture PWA Install Prompt for "Download / Install App" in Settings
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallWebApp = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        showToast(isSi ? '📲 UniCash App එක Install වෙමින් පවතී!' : '📲 Installing UniCash App!');
      }
      setDeferredInstallPrompt(null);
    } else {
      setIsPhoneModalOpen(true);
    }
  };

  const handleDownloadApk = async () => {
    try {
      const res = await fetch('/unicash-app.apk', { method: 'HEAD' });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && !contentType.includes('text/html')) {
        const a = document.createElement('a');
        a.href = '/unicash-app.apk';
        a.download = 'UniCash.apk';
        a.click();
        showToast(isSi ? '📥 UniCash.apk බාගත වෙමින් පවතී...' : '📥 Downloading UniCash.apk...');
      } else {
        showToast(isSi ? '⚠️ APK file එක තවම upload කර නැත. "Install App" භාවිතා කරන්න.' : '⚠️ APK not uploaded yet. Use "Install App" instead.');
      }
    } catch {
      showToast(isSi ? '⚠️ APK download කළ නොහැක.' : '⚠️ Could not download APK.');
    }
  };

  // Load & poll global notifications from Admin
  const loadNotifications = async () => {
    const list = await fetchNotificationsApi();
    setNotifications(list);
  };

  useEffect(() => {
    if (!currentUser?.id) return;
    const savedRead = Number(localStorage.getItem(`unicash_last_read_notif_${currentUser.id}`) || 0);
    setLastReadNotifTs(savedRead);
    loadNotifications();
    const timer = setInterval(loadNotifications, 30000);
    return () => clearInterval(timer);
  }, [currentUser?.id]);

  const publicNotifications = notifications.filter(n => n.type !== 'feedback');
  const customerFeedbackList = notifications.filter(n => n.type === 'feedback');

  const unreadNotifsCount =
    publicNotifications.filter(n => (n.createdAt || 0) > lastReadNotifTs).length + (updateAvailable ? 1 : 0);

  const handleSendCustomerFeedback = async (e) => {
    e.preventDefault();
    if (!feedbackText.trim()) return;
    setFeedbackSending(true);

    const categoryLabels = {
      feature: '✨ New Feature Request',
      improvement: '⚡ App Improvement',
      bug: '🐞 Bug / Issue Report',
    };

    const newFeedback = {
      id: 'fb-' + Date.now(),
      title: `${categoryLabels[feedbackCategory] || '💡 Feedback'} (@${currentUser?.username || 'user'})`,
      message: feedbackText.trim(),
      type: 'feedback',
      author: `${currentUser?.name || 'User'} (@${currentUser?.username || ''})`,
      createdAt: Date.now(),
    };

    const ok = await createNotificationApi(newFeedback);
    setFeedbackSending(false);

    if (ok) {
      setNotifications(prev => [newFeedback, ...prev]);
      setFeedbackText('');
      setFeedbackModalOpen(false);
      showToast(isSi ? '🙏 ඔබගේ අදහස සාර්ථකව යවන ලදී! ස්තූතියි.' : '🙏 Thank you! Your suggestion has been sent.');
    } else {
      showToast(isSi ? '❌ යැවීමට නොහැකි විය. නැවත උත්සාහ කරන්න.' : '❌ Failed to send feedback. Please try again.');
    }
  };

  const handleOpenNotifications = () => {
    setIsNotifOpen(true);
    if (currentUser?.id) {
      const now = Date.now();
      setLastReadNotifTs(now);
      localStorage.setItem(`unicash_last_read_notif_${currentUser.id}`, String(now));
    }
  };

  const handleSendAdminNotification = async (e) => {
    e.preventDefault();
    if (!adminNotifTitle.trim() || !adminNotifMsg.trim()) return;
    setAdminNotifSending(true);
    const newNotif = {
      id: 'notif-' + Date.now(),
      title: adminNotifTitle.trim(),
      message: adminNotifMsg.trim(),
      type: adminNotifType,
      author: currentUser?.name || 'Admin',
      createdAt: Date.now(),
    };
    const ok = await createNotificationApi(newNotif);
    setAdminNotifSending(false);
    if (ok) {
      setAdminNotifTitle('');
      setAdminNotifMsg('');
      setNotifications(prev => [newNotif, ...prev]);
      showToast(isSi ? '📢 Notification එක සියලුම දෙනාට යවන ලදී!' : '📢 Notification sent to all users!');
    } else {
      showToast(isSi ? '❌ Notification යැවීමට නොහැකි විය.' : '❌ Failed to send notification.');
    }
  };

  const handleDeleteAdminNotification = async (id) => {
    const ok = await deleteNotificationApi(id);
    if (ok) {
      setNotifications(prev => prev.filter(n => n.id !== id));
      showToast(isSi ? '🗑️ Notification මකන ලදී' : '🗑️ Notification deleted');
    }
  };

  const handleSendFeedback = async (e) => {
    e.preventDefault();
    if (!feedbackMsg.trim() || !currentUser) return;
    setFeedbackSending(true);
    const fb = {
      id: 'fb-' + Date.now(),
      userId: currentUser.id,
      username: currentUser.username,
      name: currentUser.name,
      type: feedbackType,
      message: feedbackMsg.trim(),
      createdAt: Date.now(),
    };
    const ok = await submitFeedbackApi(fb);
    setFeedbackSending(false);
    if (ok) {
      setFeedbackMsg('');
      showToast(isSi ? '🙏 ඔබගේ අදහස Admin වෙත යවන ලදී!' : '🙏 Feedback sent to Admin! Thank you!');
    } else {
      showToast(isSi ? '❌ යැවීමට නොහැකි විය.' : '❌ Failed to send feedback.');
    }
  };

  const handleDeleteFeedback = async (id) => {
    const ok = await deleteFeedbackApi(id);
    if (ok) {
      setAdminFeedbacks(prev => prev.filter(f => f.id !== id));
      showToast(isSi ? '🗑️ Feedback මකන ලදී' : '🗑️ Feedback deleted');
    }
  };

  useEffect(() => {
    // Check every 30 seconds if day has rolled over at 12:00 AM midnight
    const checkMidnightInterval = setInterval(() => {
      const actualToday = getLocalDateString();
      if (actualToday !== currentDateStr) {
        setCurrentDateStr(actualToday);
        setEntryDate(actualToday);
        showToast(settings.language === 'si' ? '🌅 නව දිනයක් ආරම්භ විය (12:00 AM)!' : '🌅 New day started (12:00 AM)!');
      }
    }, 30000);

    return () => clearInterval(checkMidnightInterval);
  }, [currentDateStr, settings.language]);

  const lastUpdatedRef = useRef(0);
  const isSavingRef = useRef(false);
  const toastTimeoutRef = useRef(null);

  const showToast = (msg) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMsg(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMsg('');
    }, 3500);
  };

  // Fetch server network info (if local server is running)
  useEffect(() => {
    fetchNetworkInfo().then(data => {
      if (data && data.url) setNetworkInfo(data);
    });
  }, []);

  // Save active user in localStorage
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('unicash_auth_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('unicash_auth_user');
    }
  }, [currentUser]);

  // Load user data when currentUser is logged in
  useEffect(() => {
    if (!currentUser) return;

    const loadUserData = async () => {
      try {
        setSyncStatus('syncing');
        const data = await fetchUserDataApi(currentUser.id);
        if (data) {
          setTransactions(data.transactions || []);
          setSettings(data.settings || INITIAL_SETTINGS);
          setLoans(data.loans || []);
          setNotes(data.notes || []);
          lastUpdatedRef.current = data.lastUpdated || Date.now();
          setSyncStatus('synced');
        } else {
          setSyncStatus('offline');
        }
      } catch {
        setSyncStatus('offline');
      }
    };

    loadUserData();

    // 2-Way Sync polling from Firebase Cloud Database
    const interval = setInterval(async () => {
      if (isSavingRef.current || !currentUser) return;
      try {
        const data = await fetchUserDataApi(currentUser.id);
        if (data && (data.lastUpdated || 0) > lastUpdatedRef.current) {
          lastUpdatedRef.current = data.lastUpdated || Date.now();
          setTransactions(data.transactions || []);
          if (data.settings) setSettings(data.settings);
          if (data.loans) setLoans(data.loans);
          if (data.notes) setNotes(data.notes);
          setSyncStatus('synced');
        }
      } catch {
        setSyncStatus('offline');
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [currentUser?.id]);

  // Sync individual privacy blur states when user toggles Privacy Blur in Settings
  useEffect(() => {
    const blurEnabled = settings.privacyBlur !== false;
    setShowTotalBalance(!blurEnabled);
    setShowCashBalance(!blurEnabled);
    setShowBankBalance(!blurEnabled);
  }, [settings.privacyBlur, currentUser?.id]);

  // Daily Auto Cloud Backup (saves snapshot to Firebase Cloud once per day after 12:00 AM, no device file download)
  useEffect(() => {
    if (!currentUser?.id) return;
    const keyLastDate = `unicash_last_cloud_backup_date_${currentUser.id}`;
    const lastDate = localStorage.getItem(keyLastDate) || '';
    if (lastDate) setLastAutoBackupAt(lastDate);

    if (settings.autoBackup3Days === false) return;
    if (transactions.length === 0 && loans.length === 0 && notes.length === 0) return;

    if (lastDate !== todayStr) {
      const snapshot = {
        user: { id: currentUser.id, username: currentUser.username, name: currentUser.name },
        balances: { totalBalance, cashBalance, bankBalance },
        settings,
        transactions,
        loans,
        notes,
        backupDate: todayStr,
        backedUpAt: Date.now(),
      };
      saveCloudDailyBackupApi(currentUser.id, todayStr, snapshot).then(ok => {
        if (ok) {
          localStorage.setItem(keyLastDate, todayStr);
          setLastAutoBackupAt(todayStr);
        }
      });
    }
  }, [currentUser?.id, todayStr, transactions.length, settings.autoBackup3Days]);

  // Save current user data to Firebase Cloud Database
  const saveUserData = async (newTx, newStg, newLoans, newNotes) => {
    if (!currentUser) return;
    try {
      setSyncStatus('syncing');
      isSavingRef.current = true;
      const txToSave = newTx !== undefined ? newTx : transactions;
      const stgToSave = newStg !== undefined ? newStg : settings;
      const loansToSave = newLoans !== undefined ? newLoans : loans;
      const notesToSave = newNotes !== undefined ? newNotes : notes;

      const payload = {
        id: currentUser.id,
        transactions: txToSave,
        settings: stgToSave,
        loans: loansToSave,
        notes: notesToSave,
        lastUpdated: Date.now(),
      };
      lastUpdatedRef.current = payload.lastUpdated;

      const success = await saveUserDataApi(payload);
      if (success) setSyncStatus('synced');
      else setSyncStatus('offline');
    } catch {
      setSyncStatus('offline');
    } finally {
      setTimeout(() => { isSavingRef.current = false; }, 500);
    }
  };

  // Auth: Login handler
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    try {
      const data = await loginApi(authUsername.trim(), authPassword.trim());
      if (data.success) {
        setCurrentUser(data.user);
        setTransactions(data.data.transactions || []);
        setSettings(data.data.settings || INITIAL_SETTINGS);
        setLoans(data.data.loans || []);
        setNotes(data.data.notes || []);
        lastUpdatedRef.current = data.data.lastUpdated || Date.now();
        setAuthUsername('');
        setAuthPassword('');
      } else {
        setAuthError(data.error || 'Invalid credentials');
      }
    } catch (err) {
      setAuthError('Connection error: ' + err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  // Auth: Register handler
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');

    if (authPassword.length < 4) {
      setAuthError('Password must be at least 4 characters');
      return;
    }

    if (authPassword !== regConfirmPassword) {
      setAuthError('Passwords do not match');
      return;
    }

    setAuthLoading(true);

    try {
      const data = await registerApi({
        username: authUsername.trim(),
        password: authPassword.trim(),
        name: regName.trim(),
        avatar: regAvatar,
        initialBalance: parseFloat(regBalance) || 0,
      });

      if (data.success) {
        setCurrentUser(data.user);
        setTransactions(data.data.transactions || []);
        setSettings(data.data.settings || INITIAL_SETTINGS);
        setLoans(data.data.loans || []);
        setNotes(data.data.notes || []);
        lastUpdatedRef.current = data.data.lastUpdated || Date.now();
        setAuthUsername('');
        setAuthPassword('');
        setRegName('');
        setRegConfirmPassword('');
        setRegBalance('');
      } else {
        setAuthError(data.error || 'Registration failed');
      }
    } catch (err) {
      setAuthError('Error: ' + err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setIsUserMenuOpen(false);
    setAuthError('');
  };

  // Dark mode class on root
  useEffect(() => {
    if (settings.darkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark-theme');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark-theme');
    }
  }, [settings.darkMode]);

  // Exact local date (flips to new day automatically at 12:00 AM midnight local time)
  const todayStr = currentDateStr || getLocalDateString();
  const currency = settings.currency || 'Rs.';
  const isSi = settings.language === 'si';

  // Totals calculations for active user
  // Internal transfers (e.g. Bank to Cash ATM withdrawal) do NOT count as external expenses or income
  const totalIncome = transactions
    .filter(t => t.type === 'income' && !isTransferTx(t))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const totalExpense = transactions
    .filter(t => t.type === 'expense' && !isTransferTx(t))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  // 1. Cash in Hand calculations (default is 'cash' for backward compatibility)
  const cashIncome = transactions
    .filter(t => t.type === 'income' && (t.account || 'cash') === 'cash')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const cashExpense = transactions
    .filter(t => t.type === 'expense' && (t.account || 'cash') === 'cash')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const cashBalance = cashIncome - cashExpense;

  // 2. Bank Account calculations (Reloads, Online payments, Transfers)
  const bankIncome = transactions
    .filter(t => t.type === 'income' && t.account === 'bank')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const bankExpense = transactions
    .filter(t => t.type === 'expense' && t.account === 'bank')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const bankBalance = bankIncome - bankExpense;

  // 3. Combined Total Net Balance
  const totalBalance = cashBalance + bankBalance;
  const currentBalance = cashBalance; // For cash survival estimate

  // Daily spending does not include internal transfers (ATM withdrawal is not spending)
  const todaySpent = transactions
    .filter(t => t.type === 'expense' && t.date === todayStr && !isTransferTx(t))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  // Pure Client-side Custom Limit Evaluation (0 Token / 0 API call)
  const isLimitActive = dailyLimit > 0;
  const isLimitExceeded = isLimitActive && todaySpent >= dailyLimit;
  const remainingTodayLimit = Math.max(0, dailyLimit - todaySpent);
  const limitUsagePct = isLimitActive ? Math.min(100, Math.round((todaySpent / dailyLimit) * 100)) : 0;

  // Category-specific spending breakdown for TODAY (excluding transfers)
  const todayCategorySpent = useMemo(() => {
    const map = {};
    transactions
      .filter(t => t.type === 'expense' && t.date === todayStr && !isTransferTx(t))
      .forEach(t => {
        const cat = t.category || 'other';
        map[cat] = (map[cat] || 0) + Number(t.amount || 0);
      });
    return map;
  }, [transactions, todayStr]);

  // Check any category limit violations for TODAY
  const exceededCategories = useMemo(() => {
    const list = [];
    Object.entries(categoryLimits).forEach(([catId, limitVal]) => {
      const numLimit = Number(limitVal);
      if (numLimit > 0) {
        const spent = todayCategorySpent[catId] || 0;
        if (spent >= numLimit) {
          const catInfo = CATEGORIES[catId] || { nameEn: catId, nameSi: catId, badge: '🏷️' };
          list.push({
            id: catId,
            name: isSi ? catInfo.nameSi : catInfo.nameEn,
            badge: catInfo.badge,
            limit: numLimit,
            spent,
            over: spent - numLimit,
          });
        }
      }
    });
    return list;
  }, [categoryLimits, todayCategorySpent, isSi]);

  const recentExpenses = transactions.filter(t => t.type === 'expense' && !isTransferTx(t));
  const uniqueDates = [...new Set(recentExpenses.map(t => t.date))];
  const numDaysActive = Math.max(1, uniqueDates.length);
  const avgDailySpend = Math.round(totalExpense / numDaysActive) || 450;

  const estimatedDaysLeft = cashBalance > 0 && avgDailySpend > 0
    ? Math.max(1, Math.floor(cashBalance / avgDailySpend))
    : 0;

  // ================= FRIEND DEBT CALCULATIONS =================
  // 1. Money Lent to Friends (Owed to Me)
  const lentLoans = loans.filter(l => (l.type || 'lent') === 'lent');
  const pendingLent = lentLoans.filter(l => l.status === 'pending');
  const settledLent = lentLoans.filter(l => l.status === 'settled');
  const totalPendingLent = pendingLent.reduce((sum, l) => sum + Number(l.amount || 0), 0);
  const totalSettledLent = settledLent.reduce((sum, l) => sum + Number(l.amount || 0), 0);
  const pendingLentFriendsCount = new Set(pendingLent.map(l => (l.friendName || '').trim().toLowerCase())).size;

  // 2. Money Borrowed from Friends (I Owe)
  const borrowedLoans = loans.filter(l => l.type === 'borrowed');
  const pendingBorrowed = borrowedLoans.filter(l => l.status === 'pending');
  const settledBorrowed = borrowedLoans.filter(l => l.status === 'settled');
  const totalPendingBorrowed = pendingBorrowed.reduce((sum, l) => sum + Number(l.amount || 0), 0);
  const totalSettledBorrowed = settledBorrowed.reduce((sum, l) => sum + Number(l.amount || 0), 0);
  const pendingBorrowedFriendsCount = new Set(pendingBorrowed.map(l => (l.friendName || '').trim().toLowerCase())).size;

  // 3. Net Balance & Open Debts Count
  const netFriendBalance = totalPendingLent - totalPendingBorrowed;
  const totalPendingDebtsCount = pendingLent.length + pendingBorrowed.length;

  // ================= CAMPUS NOTES & REMINDERS CALCULATIONS =================
  const activeNotesCount = notes.filter(n => !n.isCompleted).length;
  const friendMemosCount = notes.filter(n => n.tag === 'debt' && !n.isCompleted).length;
  const remindersCount = notes.filter(n => n.tag === 'reminder' && !n.isCompleted).length;

  const filteredNotes = notes.filter(n => {
    if (noteFilter === 'active' && n.isCompleted) return false;
    if (noteFilter === 'done' && !n.isCompleted) return false;
    if (noteFilter === 'debt' && n.tag !== 'debt') return false;
    if (noteFilter === 'reminder' && n.tag !== 'reminder') return false;
    if (noteFilter === 'expense' && n.tag !== 'expense') return false;

    if (noteSearch.trim()) {
      const q = noteSearch.trim().toLowerCase();
      const matchTitle = (n.title || '').toLowerCase().includes(q);
      const matchContent = (n.content || '').toLowerCase().includes(q);
      return matchTitle || matchContent;
    }
    return true;
  }).sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    if (!a.isCompleted && b.isCompleted) return -1;
    if (a.isCompleted && !b.isCompleted) return 1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  // Add regular transaction (Expense or Income)
  const handleSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) return;

    const cat = CATEGORIES[category] || CATEGORIES.other;
    const isBank = entryAccount === 'bank';
    const defaultNote = entryType === 'income'
      ? (isSi ? (isBank ? 'ගෙදරින් Bank එකට දැම්මා' : 'ගෙදරින් ලැබුණු මුදල්') : (isBank ? 'Bank Deposit from Home' : 'Received from Home'))
      : (isSi ? cat.nameSi : cat.nameEn);

    const loanId = (category === 'lent' || category === 'borrowed') ? ('loan-' + Date.now()) : undefined;

    const newTx = {
      id: 'tx-' + Date.now(),
      type: entryType,
      amount: amt,
      account: entryAccount,
      category: (category === 'lent' || category === 'borrowed') ? category : (entryType === 'income' ? 'other' : category),
      date: entryDate || todayStr,
      note: note.trim() || defaultNote,
      ...(loanId ? { loanId } : {}),
    };

    let updatedLoans = loans;
    if (category === 'lent' || category === 'borrowed') {
      const newLoan = {
        id: loanId,
        type: category,
        friendName: note.trim() || (isSi ? 'මිතුරෙක්' : 'Friend'),
        amount: amt,
        account: entryAccount,
        date: entryDate || todayStr,
        note: note.trim() || defaultNote,
        status: 'pending',
        createdAt: Date.now(),
      };
      updatedLoans = [newLoan, ...loans];
      setLoans(updatedLoans);
    }

    const updated = [newTx, ...transactions];
    setTransactions(updated);
    saveUserData(updated, settings, updatedLoans, notes);
    setAmount('');
    setNote('');
    setEntryDate(todayStr);
    showToast(entryType === 'expense' 
      ? `Spent ${currency} ${amt.toLocaleString()} via ${isBank ? '🏦 Bank' : '💵 Cash'}` 
      : `Added ${currency} ${amt.toLocaleString()} to ${isBank ? '🏦 Bank' : '💵 Cash'}`);
  };

  const closeQuickWidget = () => {
    setIsQuickWidgetOpen(false);
    setQuickWidgetSavedMsg('');
    try {
      if (window.location.search.includes('quick=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {}
  };

  const handleQuickWidgetSave = (e) => {
    e.preventDefault();
    const amt = parseFloat(quickWidgetAmount);
    if (isNaN(amt) || amt <= 0) return;

    const cat = CATEGORIES[quickWidgetCategory] || CATEGORIES.other;
    const acc = quickWidgetCategory === 'reload' ? 'bank' : quickWidgetAccount;
    const finalNote = quickWidgetNote.trim() || (isSi ? cat.nameSi : cat.nameEn);

    const newTx = {
      id: 'tx-' + Date.now(),
      type: 'expense',
      amount: amt,
      account: acc,
      category: quickWidgetCategory,
      date: todayStr,
      note: finalNote,
    };

    const updated = [newTx, ...transactions];
    setTransactions(updated);
    saveUserData(updated, settings, loans, notes);
    setQuickWidgetAmount('');
    setQuickWidgetNote('');
    const msg = isSi
      ? `✅ සුරකින ලදී: ${finalNote} (${currency} ${amt.toLocaleString()})`
      : `✅ Saved: ${finalNote} (${currency} ${amt.toLocaleString()})`;
    setQuickWidgetSavedMsg(msg);
    showToast(msg);
    setTimeout(() => setQuickWidgetSavedMsg(''), 3000);
  };

  const handleQuickExpense = (item) => {
    const acc = item.account || (item.category === 'reload' ? 'bank' : 'cash');
    const newTx = {
      id: 'tx-' + Date.now(),
      type: 'expense',
      amount: item.amount,
      account: acc,
      category: item.category,
      date: todayStr,
      note: isSi ? item.labelSi : item.labelEn,
    };
    const updated = [newTx, ...transactions];
    setTransactions(updated);
    saveUserData(updated, settings, loans);
    showToast(`Quick Expense: ${item.labelEn} (${currency} ${item.amount} via ${acc === 'bank' ? '🏦 Bank' : '💵 Cash'})`);
  };

  const handleQuickIncome = (item) => {
    const acc = item.account || 'cash';
    const newTx = {
      id: 'tx-' + Date.now(),
      type: 'income',
      amount: item.amount,
      account: acc,
      category: 'other',
      date: todayStr,
      note: isSi ? item.labelSi : item.labelEn,
    };
    const updated = [newTx, ...transactions];
    setTransactions(updated);
    saveUserData(updated, settings, loans);
    showToast(`Added ${currency} ${item.amount.toLocaleString()} to ${acc === 'bank' ? '🏦 Bank' : '💵 Cash'}`);
  };

  const handleDirectBalanceSave = (e) => {
    e.preventDefault();
    const targetVal = parseFloat(directBalanceInput);
    if (isNaN(targetVal)) return;

    const isBank = balanceEditTarget === 'bank';
    const currentVal = isBank ? bankBalance : cashBalance;
    const difference = targetVal - currentVal;
    if (difference !== 0) {
      const adjustmentTx = {
        id: 'tx-' + Date.now(),
        type: difference > 0 ? 'income' : 'expense',
        amount: Math.abs(difference),
        account: isBank ? 'bank' : 'cash',
        category: 'other',
        date: todayStr,
        note: isSi
          ? (isBank 
              ? `බැංකු ශේෂය සකස් කිරීම (${currency} ${targetVal.toLocaleString()})`
              : `අතේ ඇති මුදල සකස් කිරීම (${currency} ${targetVal.toLocaleString()})`)
          : (isBank 
              ? `Direct Bank Balance Adjustment to ${currency} ${targetVal.toLocaleString()}`
              : `Direct Cash Balance Adjustment to ${currency} ${targetVal.toLocaleString()}`),
      };
      const updated = [adjustmentTx, ...transactions];
      setTransactions(updated);
      saveUserData(updated, settings, loans);
    }

    setIsEditingBalance(false);
    setDirectBalanceInput('');
    showToast(isSi 
      ? `${isBank ? 'බැංකු ශේෂය' : 'අතේ ඇති මුදල'} ${currency} ${targetVal.toLocaleString()} ලෙස සකසන ලදී` 
      : `${isBank ? 'Bank' : 'Cash'} balance set to ${currency} ${targetVal.toLocaleString()}`);
  };

  // ATM Cash Withdrawal or Cash Deposit
  const handleTransferSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(transferAmount);
    if (isNaN(amt) || amt <= 0) return;

    if (transferDirection === 'bank-to-cash') {
      const bankTx = {
        id: 'tx-tf-bank-' + Date.now(),
        type: 'expense',
        amount: amt,
        account: 'bank',
        category: 'transfer',
        isTransfer: true,
        date: todayStr,
        note: isSi ? 'ATM එකෙන් මුදල් ගැනීම (Bank ➔ Cash)' : 'ATM Cash Withdrawal (Bank ➔ Cash)',
      };
      const cashTx = {
        id: 'tx-tf-cash-' + (Date.now() + 1),
        type: 'income',
        amount: amt,
        account: 'cash',
        category: 'transfer',
        isTransfer: true,
        date: todayStr,
        note: isSi ? 'ATM මුදල් පසුම්බියට (Cash in Hand)' : 'ATM Cash in Hand',
      };
      const updated = [cashTx, bankTx, ...transactions];
      setTransactions(updated);
      saveUserData(updated, settings, loans);
      showToast(isSi 
        ? `ATM මාරුව සාර්ථකයි! ${currency} ${amt.toLocaleString()} අතේ මුදලට එකතු විය.` 
        : `ATM transfer complete! Added ${currency} ${amt.toLocaleString()} to Cash in Hand.`);
    } else {
      const cashTx = {
        id: 'tx-tf-cash-' + Date.now(),
        type: 'expense',
        amount: amt,
        account: 'cash',
        category: 'transfer',
        isTransfer: true,
        date: todayStr,
        note: isSi ? 'බැංකුවට දැමූ මුදල් (Cash ➔ Bank)' : 'Cash Deposit to Bank',
      };
      const bankTx = {
        id: 'tx-tf-bank-' + (Date.now() + 1),
        type: 'income',
        amount: amt,
        account: 'bank',
        category: 'transfer',
        isTransfer: true,
        date: todayStr,
        note: isSi ? 'බැංකු තැන්පතුව (Bank Deposit)' : 'Bank Account Deposit',
      };
      const updated = [bankTx, cashTx, ...transactions];
      setTransactions(updated);
      saveUserData(updated, settings, loans);
      showToast(isSi 
        ? `තැන්පතුව සාර්ථකයි! ${currency} ${amt.toLocaleString()} බැංකුවට එකතු විය.` 
        : `Deposit complete! Added ${currency} ${amt.toLocaleString()} to Bank.`);
    }

    setTransferModalOpen(false);
    setTransferAmount('');
  };

  const handleDelete = (id) => {
    const updated = transactions.filter(t => t.id !== id);
    setTransactions(updated);
    saveUserData(updated, settings, loans);
    showToast('Transaction removed');
  };

  // ================= FRIEND LOANS & DEBTS HANDLERS =================
  const handleAddLoanSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(loanAmount);
    if (!loanFriendName.trim() || isNaN(amt) || amt <= 0) return;

    const newLoan = {
      id: 'loan-' + Date.now(),
      type: loanType, // 'lent' or 'borrowed'
      friendName: loanFriendName.trim(),
      amount: amt,
      note: loanNote.trim(),
      phone: loanPhone.trim(),
      date: loanDate || todayStr,
      status: 'pending',
      paymentSource: loanPaymentSource, // 'cash' | 'bank' | 'direct_bill' | 'none'
      createdAt: Date.now(),
    };

    let updatedTx = transactions;

    if (loanType === 'lent') {
      // 🤝 I paid for friend / lent money
      if (loanPaymentSource === 'cash') {
        const tx = {
          id: 'tx-loan-' + Date.now(),
          type: 'expense',
          amount: amt,
          account: 'cash',
          category: 'lent',
          date: newLoan.date,
          note: `Paid for ${newLoan.friendName}${newLoan.note ? ` (${newLoan.note})` : ''}`,
          loanId: newLoan.id,
        };
        updatedTx = [tx, ...transactions];
      } else if (loanPaymentSource === 'bank') {
        const tx = {
          id: 'tx-loan-' + Date.now(),
          type: 'expense',
          amount: amt,
          account: 'bank',
          category: 'lent',
          date: newLoan.date,
          note: `Paid from Bank for ${newLoan.friendName}${newLoan.note ? ` (${newLoan.note})` : ''}`,
          loanId: newLoan.id,
        };
        updatedTx = [tx, ...transactions];
      }
      // If 'none', no wallet deduction
    } else {
      // 📥 Friend paid for me / I borrowed
      if (loanPaymentSource === 'cash') {
        const tx = {
          id: 'tx-borrow-' + Date.now(),
          type: 'income',
          amount: amt,
          account: 'cash',
          category: 'borrowed',
          date: newLoan.date,
          note: `Cash borrowed from ${newLoan.friendName}${newLoan.note ? ` (${newLoan.note})` : ''}`,
          loanId: newLoan.id,
        };
        updatedTx = [tx, ...transactions];
      } else if (loanPaymentSource === 'bank') {
        const tx = {
          id: 'tx-borrow-' + Date.now(),
          type: 'income',
          amount: amt,
          account: 'bank',
          category: 'borrowed',
          date: newLoan.date,
          note: `Bank transfer from ${newLoan.friendName}${newLoan.note ? ` (${newLoan.note})` : ''}`,
          loanId: newLoan.id,
        };
        updatedTx = [tx, ...transactions];
      }
      // If 'direct_bill', friend paid directly at counter/canteen, so physical cash is NOT falsely added!
    }

    const updatedLoans = [newLoan, ...loans];
    setLoans(updatedLoans);
    setTransactions(updatedTx);
    saveUserData(updatedTx, settings, updatedLoans);

    // Reset form
    setLoanFriendName('');
    setLoanAmount('');
    setLoanNote('');
    setLoanPhone('');
    setLoanDate(todayStr);
    setLoanModalOpen(false);

    showToast(
      loanType === 'lent'
        ? `Recorded: Paid ${currency} ${amt.toLocaleString()} for ${newLoan.friendName} (Owed to you)`
        : `Recorded: ${newLoan.friendName} paid / lent ${currency} ${amt.toLocaleString()} (You owe friend)`
    );
  };

  const handleSettleLoan = (loanId) => {
    const target = loans.find(l => l.id === loanId);
    if (!target) return;

    const targetType = target.type || 'lent';
    const acc = target.paymentSource === 'bank' ? 'bank' : 'cash';
    let updatedTx = transactions;

    if (targetType === 'lent') {
      // Friend repaid me -> cash enters wallet (Income)
      const repaymentTx = {
        id: 'tx-repay-' + Date.now(),
        type: 'income',
        amount: target.amount,
        account: acc,
        category: 'lent',
        date: todayStr,
        note: `Repaid by ${target.friendName}${target.note ? ` (Settled: ${target.note})` : ''}`,
        loanId: target.id,
      };
      updatedTx = [repaymentTx, ...transactions];
      setTransactions(updatedTx);
      showToast(`Repaid! Added ${currency} ${target.amount.toLocaleString()} to ${acc === 'bank' ? '🏦 Bank' : '💵 Cash in Hand'}.`);
    } else {
      // I paid back friend -> cash leaves wallet (Expense)
      const payBackTx = {
        id: 'tx-payback-' + Date.now(),
        type: 'expense',
        amount: target.amount,
        account: acc,
        category: 'borrowed',
        date: todayStr,
        note: `Paid back loan to ${target.friendName}${target.note ? ` (${target.note})` : ''}`,
        loanId: target.id,
      };
      updatedTx = [payBackTx, ...transactions];
      setTransactions(updatedTx);
      showToast(`Settled! Paid back ${currency} ${target.amount.toLocaleString()} to ${target.friendName} from ${acc === 'bank' ? '🏦 Bank' : '💵 Cash in Hand'}.`);
    }

    const updatedLoans = loans.map(l =>
      l.id === loanId
        ? { ...l, status: 'settled', settledAt: Date.now(), settledDate: todayStr, settledAccount: acc }
        : l
    );
    setLoans(updatedLoans);
    saveUserData(updatedTx, settings, updatedLoans);
  };

  const handleDeleteLoan = (loanId) => {
    if (!confirm(isSi ? 'මෙම ණය සටහන මකා දැමීමට සහතිකද?' : 'Are you sure you want to delete this debt record?')) return;
    const updatedLoans = loans.filter(l => l.id !== loanId);
    setLoans(updatedLoans);
    saveUserData(transactions, settings, updatedLoans);
    showToast('Record deleted');
  };

  const handleRemindWhatsApp = (loan) => {
    const targetType = loan.type || 'lent';
    const text = targetType === 'lent'
      ? `Hey ${loan.friendName}! 👋 Friendly reminder from UniCash: you have ${currency} ${loan.amount.toLocaleString()}${loan.note ? ` for "${loan.note}"` : ''} to return when you get a chance. Thanks! 😊`
      : `Hey ${loan.friendName}! 👋 Letting you know I’ve returned the ${currency} ${loan.amount.toLocaleString()} I borrowed${loan.note ? ` for "${loan.note}"` : ''}. Thank you so much for the help! 😊`;

    let cleanPhone = (loan.phone || '').replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = '94' + cleanPhone.slice(1);
    }

    if (cleanPhone.length >= 9) {
      window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`, '_blank');
      showToast(`Opening WhatsApp chat with ${loan.friendName}...`);
    } else {
      navigator.clipboard.writeText(text);
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
      showToast('Message copied! Select friend in WhatsApp to send.');
    }
  };

  // ================= NOTES & REMINDERS HANDLERS =================
  const handleSaveNote = (e) => {
    e.preventDefault();
    if (!noteContent.trim() && !noteTitle.trim()) return;

    if (editingNoteId) {
      const updatedNotes = notes.map(n => n.id === editingNoteId ? {
        ...n,
        title: noteTitle.trim(),
        content: noteContent.trim(),
        tag: noteTag,
        color: noteColor,
        dueDate: noteDueDate,
        isPinned: noteIsPinned,
        updatedAt: Date.now(),
      } : n);
      setNotes(updatedNotes);
      saveUserData(transactions, settings, loans, updatedNotes);
      showToast(isSi ? 'සටහන යාවත්කාලීන විය' : 'Note updated');
    } else {
      const newNote = {
        id: 'note-' + Date.now(),
        title: noteTitle.trim(),
        content: noteContent.trim(),
        tag: noteTag,
        color: noteColor,
        dueDate: noteDueDate,
        isPinned: noteIsPinned,
        isCompleted: false,
        createdAt: Date.now(),
      };
      const updatedNotes = [newNote, ...notes];
      setNotes(updatedNotes);
      saveUserData(transactions, settings, loans, updatedNotes);
      showToast(isSi ? 'නව සටහනක් එකතු විය' : 'Note saved successfully');
    }

    setNoteTitle('');
    setNoteContent('');
    setNoteTag('debt');
    setNoteColor('amber');
    setNoteDueDate('');
    setNoteIsPinned(false);
    setEditingNoteId(null);
    setNoteFormOpen(false);
  };

  const handleToggleNoteComplete = (noteId) => {
    const target = notes.find(n => n.id === noteId);
    if (!target) return;
    const nextStatus = !target.isCompleted;

    const updatedNotes = notes.map(n => {
      if (n.id === noteId) {
        return {
          ...n,
          isCompleted: nextStatus,
          completedAt: nextStatus ? Date.now() : null,
        };
      }
      return n;
    });
    setNotes(updatedNotes);
    saveUserData(transactions, settings, loans, updatedNotes);
    showToast(nextStatus 
      ? (isSi ? 'සටහන විසඳා අවසන් ලෙස ලකුණු විය ✓' : 'Marked as completed ✓')
      : (isSi ? 'සටහන නැවත සක්‍රීය කරන ලදී' : 'Note reopened'));
  };

  const handleToggleNotePin = (noteId) => {
    const updatedNotes = notes.map(n => n.id === noteId ? { ...n, isPinned: !n.isPinned } : n);
    setNotes(updatedNotes);
    saveUserData(transactions, settings, loans, updatedNotes);
  };

  const handleStartEditNote = (noteItem) => {
    setEditingNoteId(noteItem.id);
    setNoteTitle(noteItem.title || '');
    setNoteContent(noteItem.content || '');
    setNoteTag(noteItem.tag || 'debt');
    setNoteColor(noteItem.color || 'amber');
    setNoteDueDate(noteItem.dueDate || '');
    setNoteIsPinned(!!noteItem.isPinned);
    setNoteFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteNote = (noteId) => {
    if (!confirm(isSi ? 'මෙම සටහන මකා දැමීමට සහතිකද?' : 'Are you sure you want to delete this note?')) return;
    const updatedNotes = notes.filter(n => n.id !== noteId);
    setNotes(updatedNotes);
    saveUserData(transactions, settings, loans, updatedNotes);
    showToast(isSi ? 'සටහන ඉවත් කරන ලදී' : 'Note deleted');
  };

  const handleCopyNote = (noteItem) => {
    const fullText = (noteItem.title ? `📌 ${noteItem.title}\n` : '') + noteItem.content;
    navigator.clipboard.writeText(fullText);
    showToast(isSi ? 'සටහන Clipboard එකට Copy විය ✓' : 'Copied note text ✓');
  };

  const handleExportCSV = () => {
    const rows = [
      ['Date', 'Type', 'Category', 'Amount', 'Note'],
      ...transactions.map(t => [t.date, t.type, t.category, t.amount, `"${t.note || ''}"`]),
    ];
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unicash-${currentUser.username}-${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = () => {
    const data = { user: currentUser, settings, transactions, loans, notes };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unicash-backup-${currentUser.username}-${todayStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Resolve effective category (handles backward-compatibility for meal & debt notes)
  const getEffectiveCategory = (t) => {
    if (isTransferTx(t)) return 'transfer';
    if (t.category === 'breakfast' || t.category === 'lunch' || t.category === 'dinner') return t.category;
    if (t.category === 'lent' || (t.loanId?.startsWith('loan-') && t.type === 'expense')) return 'lent';
    if (t.category === 'borrowed' || (t.loanId?.startsWith('loan-') && t.type === 'income')) return 'borrowed';
    const noteLower = (t.note || '').toLowerCase();
    if (noteLower.includes('breakfast') || noteLower.includes('උදෑසන')) return 'breakfast';
    if (noteLower.includes('lunch') || noteLower.includes('දවල්')) return 'lunch';
    if (noteLower.includes('dinner') || noteLower.includes('රාත්‍රී') || noteLower.includes('රෑ කෑම')) return 'dinner';
    if (noteLower.includes('lent to') || noteLower.includes('ණයට දුන්')) return 'lent';
    if (noteLower.includes('borrowed from') || noteLower.includes('ණයට ගත්')) return 'borrowed';
    return t.category || 'other';
  };

  // Filtered transactions for wallet tab
  const filtered = transactions.filter(t => {
    // 1. Account filter (cash vs bank)
    const acc = t.account || 'cash';
    if (selectedAccountFilter !== 'all' && acc !== selectedAccountFilter) {
      return false;
    }

    // 2. Category filter
    const effCat = getEffectiveCategory(t);
    if (selectedCategoryFilter !== 'all') {
      if (selectedCategoryFilter === 'lent' && effCat !== 'lent') return false;
      if (selectedCategoryFilter === 'borrowed' && effCat !== 'borrowed') return false;
      if (selectedCategoryFilter !== 'lent' && selectedCategoryFilter !== 'borrowed' && effCat !== selectedCategoryFilter) return false;
    }

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const noteMatch = (t.note || '').toLowerCase().includes(q);
    const amtMatch = String(t.amount).includes(q);
    const cat = CATEGORIES[effCat] || CATEGORIES.other;
    const catMatch = (cat?.nameEn || '').toLowerCase().includes(q) || (cat?.nameSi || '').includes(q);
    const accMatch = (acc === 'bank' ? 'bank බැංකු reload රිලෝඩ්' : 'cash අතේ').toLowerCase().includes(q);
    return noteMatch || amtMatch || catMatch || accMatch;
  });

  // Group filtered transactions day-by-day (newest day first)
  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return getLocalDateString(d);
  }, [todayStr]);

  const formatDayLabel = (dateKey) => {
    if (!dateKey) return isSi ? 'දිනයක් නැත' : 'Unknown Date';
    if (dateKey === todayStr) return isSi ? `අද (Today) • ${dateKey}` : `Today • ${dateKey}`;
    if (dateKey === yesterdayStr) return isSi ? `ඊයේ (Yesterday) • ${dateKey}` : `Yesterday • ${dateKey}`;
    try {
      const [y, m, d] = dateKey.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const formatted = dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      return `${formatted} • ${dateKey}`;
    } catch {
      return dateKey;
    }
  };

  const groupedByDate = useMemo(() => {
    const map = {};
    filtered.forEach(t => {
      const key = t.date || todayStr;
      if (!map[key]) map[key] = [];
      map[key].push(t);
    });
    return Object.entries(map)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([dateKey, items]) => {
        const dayExpense = items
          .filter(t => t.type === 'expense' && !isTransferTx(t))
          .reduce((s, t) => s + Number(t.amount || 0), 0);
        const dayIncome = items
          .filter(t => t.type === 'income' && !isTransferTx(t))
          .reduce((s, t) => s + Number(t.amount || 0), 0);
        return { dateKey, items, dayExpense, dayIncome };
      });
  }, [filtered, todayStr]);

  // Filtered loans for Debts tab
  const filteredLoans = loans
    .filter(l => {
      const type = l.type || 'lent';
      if (debtDirectionFilter === 'lent') return type === 'lent';
      if (debtDirectionFilter === 'borrowed') return type === 'borrowed';
      return true;
    })
    .filter(l => {
      if (loanFilter === 'pending') return l.status === 'pending';
      if (loanFilter === 'settled') return l.status === 'settled';
      return true;
    })
    .filter(l => {
      if (!loanSearch.trim()) return true;
      const q = loanSearch.toLowerCase();
      const friendMatch = (l.friendName || '').toLowerCase().includes(q);
      const noteMatch = (l.note || '').toLowerCase().includes(q);
      const amtMatch = String(l.amount).includes(q);
      return friendMatch || noteMatch || amtMatch;
    });

  const onlineUrl = typeof window !== 'undefined' && window.location.origin.includes('trycloudflare.com')
    ? window.location.origin
    : (networkInfo.tunnelUrl || 'https://korean-planet-valuable-jet.trycloudflare.com');
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(onlineUrl)}`;

  // ================= SCREEN 1: SECURE LOGIN / REGISTRATION (MINIMALIST RAZOR STYLE) =================
  if (!currentUser) {
    return (
      <div className="minimal-auth-page">
        <div className="minimal-auth-topbar">
          <div className="minimal-auth-brand">
            <strong>UniCash</strong>
            <span>Madz system • 0762547960 →</span>
          </div>
          <div className="minimal-auth-top-actions">
            <button
              type="button"
              onClick={() => setSettings(s => ({ ...s, language: s.language === 'si' ? 'en' : 'si' }))}
              className="minimal-lang-btn"
            >
              {isSi ? 'EN' : 'සිං'}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'register' : 'login');
                setAuthError('');
              }}
              className="minimal-top-cta"
            >
              {authMode === 'login' ? 'Sign up' : 'Sign in'}
            </button>
          </div>
        </div>

        <div className="minimal-auth-center">
          <div className="minimal-auth-card">
            <h2 className="minimal-auth-title">
              {authMode === 'login' ? 'UniCash Login' : 'Create Account'}
            </h2>
            <p className="minimal-auth-sub">
              {authMode === 'login'
                ? (isSi ? 'ඔබගේ ගිණුමට ඇතුල් වීමට විස්තර ඇතුළත් කරන්න' : 'Hey, Enter your details to get sign in to your account')
                : (isSi ? 'අලුත් UniCash ගිණුමක් සාදාගන්න' : 'Create your private UniCash campus wallet account')}
            </p>

            {authError && <div className="form-error-banner">{authError}</div>}

            {authMode === 'login' && (
              <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div className="minimal-input-wrap">
                  <input
                    type="text"
                    required
                    placeholder={isSi ? 'Username ඇතුළත් කරන්න' : 'Enter Username'}
                    value={authUsername}
                    onChange={e => setAuthUsername(e.target.value)}
                    className="minimal-input"
                  />
                </div>

                <div className="minimal-input-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder={isSi ? 'Passcode / Password' : 'Passcode'}
                    value={authPassword}
                    onChange={e => setAuthPassword(e.target.value)}
                    className="minimal-input"
                    style={{ paddingRight: '3.2rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="minimal-hide-btn"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setForgotPwOpen(prev => !prev);
                    setForgotPwSent(false);
                    setForgotPwError('');
                  }}
                  className="minimal-trouble-link"
                >
                  Having trouble in sign in?
                </button>

                {forgotPwOpen && (
                  <div style={{ padding: '0.8rem', borderRadius: '0.75rem', background: '#f9fafb', border: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <input
                      type="text"
                      placeholder={isSi ? 'ඔබගේ Username' : 'Your Username'}
                      value={forgotPwUsername}
                      onChange={e => setForgotPwUsername(e.target.value)}
                      className="minimal-input"
                    />
                    <input
                      type="password"
                      placeholder={isSi ? 'අලුත් Password' : 'New Password'}
                      value={forgotPwNewPass}
                      onChange={e => setForgotPwNewPass(e.target.value)}
                      className="minimal-input"
                    />
                    {forgotPwError && <div style={{ fontSize: '0.75rem', color: '#dc2626', fontWeight: 700 }}>{forgotPwError}</div>}
                    {forgotPwSent ? (
                      <div style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 700 }}>✅ Password updated!</div>
                    ) : (
                      <button
                        type="button"
                        disabled={forgotPwLoading}
                        onClick={async () => {
                          setForgotPwError('');
                          if (!forgotPwUsername.trim() || !forgotPwNewPass.trim()) {
                            setForgotPwError('Enter Username & New Password');
                            return;
                          }
                          setForgotPwLoading(true);
                          const res = await resetUserPasswordSelfApi(forgotPwUsername.trim(), forgotPwNewPass.trim());
                          setForgotPwLoading(false);
                          if (res.success) {
                            setForgotPwSent(true);
                            setForgotPwNewPass('');
                          } else {
                            setForgotPwError(res.error || 'Could not reset password');
                          }
                        }}
                        className="minimal-submit-btn"
                      >
                        {forgotPwLoading ? '...' : 'Reset Password'}
                      </button>
                    )}
                    <a
                      href={`https://wa.me/94762547960?text=${encodeURIComponent(`Hi Admin, please reset my UniCash password for: ${forgotPwUsername || ''}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 700, textAlign: 'center', textDecoration: 'none' }}
                    >
                      WhatsApp Admin (0762547960)
                    </a>
                  </div>
                )}

                <button type="submit" disabled={authLoading} className="minimal-submit-btn">
                  {authLoading ? '...' : 'Sign in'}
                </button>
              </form>
            )}

            {authMode === 'register' && (
              <form onSubmit={handleRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <input
                  type="text"
                  required
                  placeholder={isSi ? 'ඔබගේ නම (Your Name) *' : 'Your Name *'}
                  value={regName}
                  onChange={e => setRegName(e.target.value)}
                  className="minimal-input"
                />
                <input
                  type="text"
                  required
                  placeholder={isSi ? 'Username *' : 'Username *'}
                  value={authUsername}
                  onChange={e => setAuthUsername(e.target.value)}
                  className="minimal-input"
                />
                <input
                  type="number"
                  step="any"
                  placeholder={isSi ? 'Starting Cash (optional)' : 'Starting Cash (optional)'}
                  value={regBalance}
                  onChange={e => setRegBalance(e.target.value)}
                  className="minimal-input"
                />
                <input
                  type="password"
                  required
                  placeholder={isSi ? 'Password (min 4 chars) *' : 'Password (min 4 chars) *'}
                  value={authPassword}
                  onChange={e => setAuthPassword(e.target.value)}
                  className="minimal-input"
                />
                <input
                  type="password"
                  required
                  placeholder={isSi ? 'Confirm Password *' : 'Confirm Password *'}
                  value={regConfirmPassword}
                  onChange={e => setRegConfirmPassword(e.target.value)}
                  className="minimal-input"
                />
                <button type="submit" disabled={authLoading} className="minimal-submit-btn">
                  {authLoading ? '...' : 'Create Account'}
                </button>
              </form>
            )}

            <div className="minimal-divider">
              <span>Or Sign in with</span>
            </div>

            <button
              type="button"
              disabled={authLoading}
              onClick={async () => {
                setAuthError('');
                setAuthLoading(true);
                const res = await googleLoginApi();
                setAuthLoading(false);
                if (res.success) {
                  setCurrentUser(res.user);
                  localStorage.setItem('unicash_active_user', JSON.stringify(res.user));
                  setTransactions(res.data.transactions || []);
                  setSettings(res.data.settings || INITIAL_SETTINGS);
                  setLoans(res.data.loans || []);
                  setNotes(res.data.notes || []);
                  lastUpdatedRef.current = res.data.lastUpdated || Date.now();
                } else {
                  setAuthError(res.error || 'Google Sign-In failed');
                }
              }}
              className="minimal-google-btn"
            >
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              <span>Google</span>
            </button>

            <div className="minimal-switch-text">
              {authMode === 'login' ? (
                <>
                  {isSi ? 'ගිණුමක් නැද්ද? ' : "Don't have an account? "}
                  <button type="button" onClick={() => { setAuthMode('register'); setAuthError(''); }}>
                    {isSi ? 'Register Now' : 'Request Now'}
                  </button>
                </>
              ) : (
                <>
                  {isSi ? 'දැනටමත් ගිණුමක් තිබේද? ' : 'Already have an account? '}
                  <button type="button" onClick={() => { setAuthMode('login'); setAuthError(''); }}>
                    Sign in
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="minimal-auth-footer">
          Copyright @Madz system 2026 &nbsp;|&nbsp; 100% Private & Secure
        </div>
      </div>
    );
  }

  // ================= SCREEN 2: ACTIVE LOGGED IN USER WALLET =================
  return (
    <div className={`simple-app ${settings.darkMode ? 'dark-theme' : 'light-theme'}`}>
      <div className="simple-wrapper">
        
        {/* Navigation Bar (Two-Row Clean Layout) */}
        <header className="simple-nav">
          <div className="nav-top-row">
            <div className="nav-brand">
              <img src="/app-icon.png" alt="UniCash Icon" className="nav-app-icon" />
              <div className="nav-brand-text">
                <span className="nav-brand-title">UniCash</span>
                <span className="nav-brand-dev">by Madz system</span>
              </div>
            </div>

            <div className="nav-center-pill" title={isSi ? 'අද දිනය සහ වියදම' : "Today's Date & Spend"}>
              <span className="pill-dot" />
              <span>{todayStr}</span>
              <span>•</span>
              <span>
                {isSi ? 'අද:' : 'Today:'}{' '}
                <span className={`pill-spend ${showTotalBalance ? 'balance-visible' : 'balance-blurred'}`}>
                  -{currency} {todaySpent.toLocaleString()}
                </span>
              </span>
            </div>

            <div className="nav-actions">
              <button
                type="button"
                onClick={() => {
                  const next = !(showTotalBalance && showCashBalance && showBankBalance);
                  setShowTotalBalance(next);
                  setShowCashBalance(next);
                  setShowBankBalance(next);
                }}
                className={`icon-btn-minimal ${(showTotalBalance && showCashBalance && showBankBalance) ? 'active' : ''}`}
                title={(showTotalBalance && showCashBalance && showBankBalance) ? (isSi ? 'සියලු ශේෂයන් සඟවන්න' : 'Hide All Balances') : (isSi ? 'සියලු ශේෂයන් පෙන්වන්න' : 'Show All Balances')}
              >
                {(showTotalBalance && showCashBalance && showBankBalance) ? <Eye size={16} /> : <EyeOff size={16} />}
              </button>
              {/* User Profile Switcher Dropdown */}
              <div className="user-dropdown-wrap">
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="btn-user-profile-nav"
                  title="Current User"
                >
                  <span className="user-nav-avatar">{currentUser.avatar || '🎓'}</span>
                  <span className="user-nav-name">{currentUser.name}</span>
                  <ChevronDown size={13} />
                </button>

                {isUserMenuOpen && (
                  <div className="user-menu-popover">
                    <div className="popover-user-info">
                      <span className="popover-avatar">{currentUser.avatar || '🎓'}</span>
                      <div>
                        <div className="popover-name">{currentUser.name}</div>
                        <div className="popover-sub">@{currentUser.username}</div>
                      </div>
                    </div>
                    <hr className="popover-divider" />
                    <button onClick={handleLogout} className="popover-menu-item text-danger">
                      <LogOut size={15} />
                      <span>{isSi ? 'ඉවත් වන්න (Logout)' : 'Logout'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Quick Widget & Phone Connect Button */}
              <button
                onClick={() => setIsQuickWidgetOpen(true)}
                className="icon-btn-minimal"
                title={isSi ? 'ඉක්මන් වියදම් Widget' : 'Quick Expense Widget'}
              >
                ⚡
              </button>
              <button
                onClick={() => setIsPhoneModalOpen(true)}
                className="btn-connect-phone"
                title={isSi ? 'Phone Widget & App සැකසුම' : 'Phone Widget & App Setup'}
              >
                <Smartphone size={15} />
                <span className="hide-on-xs">Widget</span>
                <span className={`sync-indicator-dot ${syncStatus}`} />
              </button>

              <button
                onClick={() => {
                  const newStg = { ...settings, language: settings.language === 'si' ? 'en' : 'si' };
                  setSettings(newStg);
                  saveUserData(transactions, newStg, loans);
                }}
                className="icon-btn-minimal"
                title="Language"
              >
                {isSi ? 'EN' : 'සිං'}
              </button>
              <button
                onClick={() => {
                  const newStg = { ...settings, darkMode: !settings.darkMode };
                  setSettings(newStg);
                  saveUserData(transactions, newStg, loans);
                }}
                className="icon-btn-minimal"
                title="Theme"
              >
                {settings.darkMode ? <Sun size={16} /> : <Moon size={16} />}
              </button>

              {/* Top-Right Notification Bell Icon */}
              <button
                type="button"
                onClick={handleOpenNotifications}
                className="icon-btn-minimal btn-notif-bell"
                title={isSi ? 'දැනුම්දීම් (Notifications)' : 'Notifications'}
              >
                <Bell size={16} />
                {unreadNotifsCount > 0 && (
                  <span className="notif-count-badge">{unreadNotifsCount > 9 ? '9+' : unreadNotifsCount}</span>
                )}
              </button>
            </div>
          </div>

          {/* Navigation Tabs (Row 2: Full Width & Evenly Distributed) */}
          <nav className="nav-tabs">
            {!isAdmin && (
              <>
                <button
                  onClick={() => setActiveTab('wallet')}
                  className={`tab-btn ${activeTab === 'wallet' ? 'active' : ''}`}
                >
                  <Wallet size={16} />
                  <span>{isSi ? 'මුදල්' : 'Wallet'}</span>
                </button>
                <button
                  onClick={() => setActiveTab('history')}
                  className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
                >
                  <Receipt size={16} />
                  <span>{isSi ? 'ගනුදෙනු' : 'History'}</span>
                </button>
                <button
                  onClick={() => setActiveTab('loans')}
                  className={`tab-btn ${activeTab === 'loans' ? 'active' : ''}`}
                >
                  <Users size={16} />
                  <span>{isSi ? 'ණය' : 'Debts'}</span>
                  {totalPendingDebtsCount > 0 && (
                    <span className="tab-counter-badge">{totalPendingDebtsCount}</span>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('notes')}
                  className={`tab-btn ${activeTab === 'notes' ? 'active' : ''}`}
                >
                  <StickyNote size={16} />
                  <span>{isSi ? 'සටහන්' : 'Notes'}</span>
                  {activeNotesCount > 0 && (
                    <span className="tab-counter-badge notes-badge">{activeNotesCount}</span>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('analytics')}
                  className={`tab-btn ${activeTab === 'analytics' ? 'active' : ''}`}
                >
                  <PieChart size={16} />
                  <span>{isSi ? 'ප්‍රස්ථාර' : 'Charts'}</span>
                </button>
                <button
                  onClick={() => setActiveTab('settings')}
                  className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
                >
                  <Settings size={16} />
                  <span>{isSi ? 'සැකසුම්' : 'Settings'}</span>
                </button>
              </>
            )}
            {isAdmin && (
              <button
                onClick={() => setActiveTab('admin')}
                className={`tab-btn admin-nav-btn ${activeTab === 'admin' ? 'active' : ''}`}
                title="Admin Control Center"
              >
                <Shield size={16} />
                <span>Admin Control Panel</span>
              </button>
            )}
          </nav>
        </header>

        {/* In-App Update Available Banner */}
        {updateAvailable && (
          <div className="inapp-update-banner">
            <div className="inapp-update-info">
              <span>🚀</span>
              <span>
                {isSi ? 'අලුත් Update එකක් ඇවිත් තියෙනවා!' : 'New App Update Available!'}
              </span>
            </div>
            <button type="button" onClick={applyAppUpdate} className="btn-inapp-update">
              {isSi ? 'Update කරන්න' : 'Update Now'}
            </button>
          </div>
        )}

        {/* ================= TAB 1: WALLET & EXPENSES ================= */}
        {activeTab === 'wallet' && (
          <main className="tab-content">
            {/* Finexy-style Greeting Header */}
            <div className="finexy-greeting-bar">
              <h2 className="finexy-greeting-title">
                {(() => {
                  const hr = new Date().getHours();
                  const greet = hr < 12 ? (isSi ? 'සුභ උදෑසනක්' : 'Good morning') : hr < 17 ? (isSi ? 'සුභ දහවලක්' : 'Good afternoon') : (isSi ? 'සුභ සැන්දෑවක්' : 'Good evening');
                  return `${greet}, ${currentUser.name}`;
                })()}
              </h2>
              <p className="finexy-greeting-sub">
                {isSi ? 'ඔබගේ මුදල්, වියදම් සහ සීමාවන් පහසුවෙන් පාලනය කරන්න.' : 'Stay on top of your campus wallet, monitor limits, and track expenses.'}
              </p>
            </div>
            
            {/* 1. Dual-Wallet Balance System (Cash in Hand & Bank Account) */}
            <section className="hero-balance-section">
              {/* Total Available Balance Banner */}
              <div className="total-net-card">
                <div className="total-net-left">
                  <div className="hero-title-with-badge">
                    <img src="/app-icon.png" alt="UniCash" className="hero-app-badge" />
                    <div>
                      <span className="hero-subtitle">
                        {isSi ? `💰 ${currentUser.name} ගේ මුළු ශේෂය` : `${currentUser.name}'s Total Balance`}
                      </span>
                      <span className="hero-tagline">@{currentUser.username} • Cash + Bank Available</span>
                    </div>
                  </div>
                  <div className="total-net-amount">
                    <button
                      type="button"
                      onClick={() => setShowTotalBalance(prev => !prev)}
                      className={`btn-eye-toggle ${showTotalBalance ? 'active' : ''}`}
                      title={showTotalBalance ? (isSi ? 'මුළු ශේෂය සඟවන්න' : 'Hide Total Balance') : (isSi ? 'මුළු ශේෂය පෙන්වන්න' : 'Show Total Balance')}
                    >
                      {showTotalBalance ? <Eye size={17} /> : <EyeOff size={17} />}
                    </button>
                    <span className="currency-mark">{currency}</span>
                    <span className={`total-net-val ${showTotalBalance ? 'balance-visible' : 'balance-blurred'}`}>
                      {totalBalance.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="total-net-breakdown">
                  <div className="breakdown-pill cash-pill">
                    <span className="pill-dot dot-cash"></span>
                    <span className="breakdown-label">{isSi ? 'අතේ මුදල්:' : 'Cash:'}</span>
                    <strong className={`breakdown-val ${showCashBalance ? 'balance-visible' : 'balance-blurred'}`}>
                      {currency} {cashBalance.toLocaleString()}
                    </strong>
                  </div>
                  <div className="breakdown-pill bank-pill">
                    <span className="pill-dot dot-bank"></span>
                    <span className="breakdown-label">{isSi ? 'බැංකුව:' : 'Bank:'}</span>
                    <strong className={`breakdown-val ${showBankBalance ? 'balance-visible' : 'balance-blurred'}`}>
                      {currency} {bankBalance.toLocaleString()}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Dual Accounts Grid: Cash in Hand & Bank Account */}
              <div className="dual-accounts-grid">
                {/* Account 1: Cash in Hand */}
                <div className="account-card cash-account-card">
                  <div className="acc-card-header">
                    <div className="acc-card-title-group">
                      <div className="acc-icon-badge cash-badge">💵</div>
                      <div>
                        <h4 className="acc-name">{isSi ? 'අතේ ඇති මුදල' : 'Cash in Hand'}</h4>
                        <span className="acc-sub">{isSi ? 'පසුම්බිය • කැන්ටිම • බස්' : 'Physical Cash in Wallet'}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBalanceEditTarget('cash');
                        setDirectBalanceInput(String(Math.max(0, cashBalance)));
                        setIsEditingBalance(true);
                      }}
                      className="btn-acc-edit"
                      title={isSi ? 'අතේ ඇති මුදල සකසන්න' : 'Set Exact Cash in Hand'}
                    >
                      <Edit3 size={12} />
                      <span>{isSi ? 'සකසන්න' : 'Edit'}</span>
                    </button>
                  </div>

                  <div className="acc-card-amount">
                    <button
                      type="button"
                      onClick={() => setShowCashBalance(prev => !prev)}
                      className={`btn-eye-toggle btn-eye-toggle-sm ${showCashBalance ? 'active' : ''}`}
                      title={showCashBalance ? (isSi ? 'අතේ මුදල සඟවන්න' : 'Hide Cash Balance') : (isSi ? 'අතේ මුදල පෙන්වන්න' : 'Show Cash Balance')}
                    >
                      {showCashBalance ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <span className="currency-mark-sub">{currency}</span>
                    <span className={`acc-amount-val ${cashBalance < 500 ? 'text-danger-warn' : ''} ${showCashBalance ? 'balance-visible' : 'balance-blurred'}`}>
                      {cashBalance.toLocaleString()}
                    </span>
                  </div>

                  {/* Runway status */}
                  {cashBalance <= 0 ? (
                    <div className="acc-alert danger">
                      <AlertTriangle size={13} />
                      <span>{isSi ? 'අතේ මුදල් ඉවරයි! ATM එකෙන් ගන්න.' : 'Run out of cash! Withdraw from ATM'}</span>
                    </div>
                  ) : cashBalance < 1000 ? (
                    <div className="acc-alert warning">
                      <AlertTriangle size={13} />
                      <span>{isSi ? 'අතේ මුදල් අඩුයි! පරිස්සමෙන් වියදම් කරන්න.' : 'Low cash alert! Only essentials.'}</span>
                    </div>
                  ) : (
                    <div className="acc-hint">
                      <Clock size={13} />
                      <span>{isSi ? `දින ~${estimatedDaysLeft} කට ප්‍රමාණවත්` : `~${estimatedDaysLeft} days runway`}</span>
                    </div>
                  )}
                </div>

                {/* Account 2: Bank Account */}
                <div className="account-card bank-account-card">
                  <div className="acc-card-header">
                    <div className="acc-card-title-group">
                      <div className="acc-icon-badge bank-badge">🏦</div>
                      <div>
                        <h4 className="acc-name">{isSi ? 'බැංකු ගිණුම' : 'Bank Account'}</h4>
                        <span className="acc-sub">{isSi ? 'Online • Cards • රිලෝඩ්' : 'Commercial, BOC, Cards & Reloads'}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBalanceEditTarget('bank');
                        setDirectBalanceInput(String(Math.max(0, bankBalance)));
                        setIsEditingBalance(true);
                      }}
                      className="btn-acc-edit"
                      title={isSi ? 'බැංකු ශේෂය සකසන්න' : 'Set Exact Bank Balance'}
                    >
                      <Edit3 size={12} />
                      <span>{isSi ? 'සකසන්න' : 'Edit'}</span>
                    </button>
                  </div>

                  <div className="acc-card-amount">
                    <button
                      type="button"
                      onClick={() => setShowBankBalance(prev => !prev)}
                      className={`btn-eye-toggle btn-eye-toggle-sm ${showBankBalance ? 'active' : ''}`}
                      title={showBankBalance ? (isSi ? 'බැංකු ශේෂය සඟවන්න' : 'Hide Bank Balance') : (isSi ? 'බැංකු ශේෂය පෙන්වන්න' : 'Show Bank Balance')}
                    >
                      {showBankBalance ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <span className="currency-mark-sub">{currency}</span>
                    <span className={`acc-amount-val bank-color ${showBankBalance ? 'balance-visible' : 'balance-blurred'}`}>
                      {bankBalance.toLocaleString()}
                    </span>
                  </div>

                  {/* ATM Quick Withdrawal action */}
                  <div className="acc-actions-row">
                    <button
                      type="button"
                      onClick={() => {
                        setTransferDirection('bank-to-cash');
                        setTransferAmount('');
                        setTransferModalOpen(true);
                      }}
                      className="btn-transfer-quick"
                      title="Withdraw Cash from ATM into Wallet"
                    >
                      <ArrowLeftRight size={13} />
                      <span>{isSi ? 'ATM සල්ලි ගැනීම (Bank ➔ Cash)' : 'ATM Withdrawal (Bank ➔ Cash)'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Friend Debts / IOUs Dashboard Reminder Banner */}
            {totalPendingDebtsCount > 0 && (
              <div
                className="friend-loan-notice"
                onClick={() => {
                  setActiveTab('loans');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <div className="loan-notice-left">
                  <div className="loan-notice-icon-box">
                    <Users size={18} />
                  </div>
                  <div>
                    <strong className="loan-notice-title">
                      {totalPendingLent > 0 && totalPendingBorrowed > 0 ? (
                        isSi
                          ? `ලැබීමට ${currency} ${totalPendingLent.toLocaleString()} • දීමට ${currency} ${totalPendingBorrowed.toLocaleString()}`
                          : `Owed to you: ${currency} ${totalPendingLent.toLocaleString()} • You owe: ${currency} ${totalPendingBorrowed.toLocaleString()}`
                      ) : totalPendingLent > 0 ? (
                        isSi
                          ? `යාලුවන්ට දුන් ණය: ${currency} ${totalPendingLent.toLocaleString()} ක් ලැබීමට ඇත`
                          : `Friends owe you ${currency} ${totalPendingLent.toLocaleString()}`
                      ) : (
                        isSi
                          ? `යාලුවන්ට ගෙවීමට ඇති ණය: ${currency} ${totalPendingBorrowed.toLocaleString()}`
                          : `You owe friends ${currency} ${totalPendingBorrowed.toLocaleString()}`
                      )}
                    </strong>
                    <span className="loan-notice-sub">
                      {totalPendingDebtsCount} {isSi ? 'ණය සටහනක් ක්‍රියාකාරීයි • විස්තර බලන්න' : `active debt${totalPendingDebtsCount > 1 ? 's' : ''} • Tap to view & settle`}
                    </span>
                  </div>
                </div>
                <button type="button" className="btn-loan-notice-view">
                  <span>{isSi ? 'බලන්න' : 'View'}</span>
                  <ArrowUpRight size={14} />
                </button>
              </div>
            )}

            {/* Direct Balance Edit Modal (Cash or Bank) */}
            {isEditingBalance && (
              <div className="mini-modal-overlay" onClick={() => setIsEditingBalance(false)}>
                <div className="mini-modal-card" onClick={e => e.stopPropagation()}>
                  <div className="modal-title-row">
                    <div className="title-with-icon">
                      <Edit3 size={20} className="text-accent" />
                      <h4>
                        {balanceEditTarget === 'bank'
                          ? (isSi ? 'බැංකු ගිණුමේ ශේෂය ඇතුළත් කරන්න' : 'Set Your Exact Bank Account Balance')
                          : (isSi ? 'අතේ ඇති මුදල ඇතුළත් කරන්න' : 'Set Your Exact Cash in Hand')}
                      </h4>
                    </div>
                    <button onClick={() => setIsEditingBalance(false)} className="btn-modal-close">✕</button>
                  </div>
                  <p className="modal-help">
                    {balanceEditTarget === 'bank'
                      ? (isSi
                          ? 'බැංකු ඇප් එකේ (Commercial / BOC / FriMi) මේ මොහොතේ ඇති සැබෑ මුදල සටහන් කරන්න:'
                          : 'Enter the exact current balance shown in your Bank App right now:')
                      : (isSi
                          ? 'පසුම්බියේ මේ මොහොතේ ඔබ සතුව ඇති සැබෑ මුදල සටහන් කරන්න:'
                          : 'Enter the exact physical cash amount you currently have in hand right now:')}
                  </p>
                  <form onSubmit={handleDirectBalanceSave}>
                    <div className="input-group direct-balance-input-wrap">
                      <span className="input-prefix">{currency}</span>
                      <input
                        type="number"
                        step="any"
                        required
                        autoFocus
                        value={directBalanceInput}
                        onChange={e => setDirectBalanceInput(e.target.value)}
                        className="clean-input font-large"
                        placeholder="e.g. 5000"
                      />
                    </div>
                    <div className="modal-actions-row">
                      <button
                        type="button"
                        onClick={() => setIsEditingBalance(false)}
                        className="btn-modal-cancel"
                      >
                        {isSi ? 'අවලංගුයි' : 'Cancel'}
                      </button>
                      <button type="submit" className="btn-modal-confirm">
                        {isSi ? 'තහවුරු කරන්න' : 'Save Balance'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ATM Transfer Modal (Bank to Cash / Deposit) */}
            {transferModalOpen && (
              <div className="mini-modal-overlay" onClick={() => setTransferModalOpen(false)}>
                <div className="mini-modal-card" onClick={e => e.stopPropagation()}>
                  <div className="modal-title-row">
                    <div className="title-with-icon">
                      <ArrowLeftRight size={22} className="text-accent" />
                      <h4>
                        {transferDirection === 'bank-to-cash'
                          ? (isSi ? 'ATM එකෙන් මුදල් ගැනීම (Bank ➔ Cash)' : 'ATM Cash Withdrawal (Bank ➔ Cash)')
                          : (isSi ? 'බැංකුවට මුදල් තැන්පත් කිරීම (Cash ➔ Bank)' : 'Cash Deposit (Cash ➔ Bank)')}
                      </h4>
                    </div>
                    <button onClick={() => setTransferModalOpen(false)} className="btn-modal-close">✕</button>
                  </div>

                  <p className="modal-help">
                    {transferDirection === 'bank-to-cash'
                      ? (isSi
                          ? 'බැංකු කාඩ්පතෙන් ATM එකෙන් මුදල් ගත් විට, බැංකු ශේෂය අඩුවී අතේ ඇති මුදල වැඩි වේ:'
                          : 'Transfer money from your bank account into your cash-in-hand wallet:')
                      : (isSi
                          ? 'අතේ ඇති මුදල් බැංකුවට තැන්පත් කළ විට, අතේ මුදල අඩුවී බැංකු ශේෂය වැඩි වේ:'
                          : 'Deposit cash into your bank account:')}
                  </p>

                  {/* Quick Amount presets */}
                  <div className="transfer-quick-amounts">
                    {[1000, 2000, 3000, 5000].map(amt => (
                      <button
                        key={amt}
                        type="button"
                        className="chip-quick-transfer"
                        onClick={() => setTransferAmount(String(amt))}
                      >
                        {currency} {amt.toLocaleString()}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleTransferSubmit}>
                    <div className="input-group">
                      <span className="input-prefix">{currency}</span>
                      <input
                        type="number"
                        step="any"
                        required
                        autoFocus
                        placeholder="e.g. 2000, 5000..."
                        value={transferAmount}
                        onChange={e => setTransferAmount(e.target.value)}
                        className="clean-input font-large"
                      />
                    </div>

                    <div className="modal-actions-row">
                      <button
                        type="button"
                        onClick={() => setTransferModalOpen(false)}
                        className="btn-modal-cancel"
                      >
                        {isSi ? 'අවලංගුයි' : 'Cancel'}
                      </button>
                      <button type="submit" className="btn-modal-confirm">
                        {isSi ? 'මාරු කිරීම තහවුරු කරන්න' : 'Confirm Transfer'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* 2. Fast Transaction Entry */}
            <section className="transaction-input-section">
              {/* Daily Custom Spending Limit & Real-time Warning Banner */}
              <div className={`spending-limit-card ${isLimitExceeded ? 'limit-exceeded' : ''}`}>
                <div className="limit-card-header">
                  <div className="limit-title-wrap">
                    <span className="limit-icon">{isLimitExceeded ? '⚠️' : '🎯'}</span>
                    <div className="limit-text-block">
                      <strong className="limit-main-label">
                        {isSi ? 'දෛනික වියදම් සීමාව (Daily Limit)' : 'Daily Spending Limit'}
                      </strong>
                      <span className="limit-sub-hint">
                        {isLimitExceeded
                          ? (isSi
                            ? `අවවාදයයි! අද සීමාවට වඩා ${currency} ${(todaySpent - dailyLimit).toLocaleString()} ක් වැඩියෙන් වියදම් කර ඇත!`
                            : `Warning! Today's budget exceeded by ${currency} ${(todaySpent - dailyLimit).toLocaleString()}!`)
                          : (isSi
                            ? `අද දින වැය: ${currency} ${todaySpent.toLocaleString()} / ${currency} ${dailyLimit.toLocaleString()} (ඉතිරි: ${currency} ${remainingTodayLimit.toLocaleString()})`
                            : `Spent today: ${currency} ${todaySpent.toLocaleString()} of ${currency} ${dailyLimit.toLocaleString()} (${currency} ${remainingTodayLimit.toLocaleString()} left)`)}
                      </span>
                    </div>
                  </div>

                  <div className="limit-actions-wrap">
                    {isEditingLimit ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const val = Math.max(0, parseFloat(limitInput) || 0);
                          setDailyLimit(val);
                          try {
                            localStorage.setItem('unicash_daily_limit', String(val));
                          } catch {}
                          setIsEditingLimit(false);
                          showToast(val > 0 ? `Daily limit set to ${currency} ${val.toLocaleString()}` : 'Daily limit disabled');
                        }}
                        className="limit-edit-form"
                      >
                        <input
                          type="number"
                          autoFocus
                          placeholder="e.g. 1500"
                          value={limitInput}
                          onChange={(e) => setLimitInput(e.target.value)}
                          className="limit-input-inline"
                        />
                        <button type="submit" className="btn-limit-save">
                          {isSi ? 'හරි' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingLimit(false)}
                          className="btn-limit-cancel"
                        >
                          ✕
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setLimitInput(String(dailyLimit));
                          setIsEditingLimit(true);
                        }}
                        className="btn-set-limit"
                        title={isSi ? 'ඔබ කැමති සීමාවක් සකසන්න' : 'Change Daily Limit'}
                      >
                        <Edit3 size={13} />
                        <span>{currency} {dailyLimit.toLocaleString()}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Visual Progress Bar */}
                {isLimitActive && (
                  <div className="limit-progress-bar-wrap">
                    <div
                      className={`limit-progress-fill ${isLimitExceeded ? 'fill-exceeded' : limitUsagePct >= 80 ? 'fill-danger' : 'fill-safe'}`}
                      style={{ width: `${Math.min(100, limitUsagePct)}%` }}
                    />
                  </div>
                )}

                {/* Category Limits Management & Exceeded Alerts */}
                <div className="cat-limits-summary-bar">
                  <div className="cat-limits-info-left">
                    <span className="cat-limits-icon">📊</span>
                    <span className="cat-limits-text">
                      {Object.keys(categoryLimits).length > 0
                        ? (isSi
                          ? `කාණ්ඩ සීමා (${Object.keys(categoryLimits).length} ක් සකසා ඇත)`
                          : `Category Budgets (${Object.keys(categoryLimits).length} active)`)
                        : (isSi ? 'කාණ්ඩ අනුව මුදල් සීමා (Breakfast, Lunch, Dinner...)' : 'Set Category Budgets')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCatLimitModalOpen(true)}
                    className="btn-open-cat-limits"
                  >
                    <span>{isSi ? 'සීමා සකසන්න' : 'Manage Limits'}</span>
                  </button>
                </div>

                {/* Exceeded Category Warning Chips */}
                {exceededCategories.length > 0 && (
                  <div className="cat-exceeded-alerts-list">
                    {exceededCategories.map(c => (
                      <div key={c.id} className="cat-exceeded-chip">
                        <span>⚠️ <strong>{c.badge} {c.name}:</strong></span>
                        <span>{currency} {c.spent.toLocaleString()} / {currency} {c.limit.toLocaleString()}</span>
                        <span className="chip-over-tag">+{currency} {c.over.toLocaleString()} over</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="entry-type-selector">
                <button
                  type="button"
                  className={`type-btn-toggle ${entryType === 'expense' ? 'active-exp' : ''}`}
                  onClick={() => setEntryType('expense')}
                >
                  <ArrowDownLeft size={16} />
                  <span>{isSi ? 'වියදම් කළා (Expense)' : 'Spent Money'}</span>
                </button>
                <button
                  type="button"
                  className={`type-btn-toggle ${entryType === 'income' ? 'active-inc' : ''}`}
                  onClick={() => setEntryType('income')}
                >
                  <ArrowUpRight size={16} />
                  <span>{isSi ? 'ගෙදරින් ලැබුණා (Received)' : 'Money Received'}</span>
                </button>
              </div>

              {/* Account Selector Pill Toggle (Cash vs Bank) */}
              <div className="account-selector-row">
                <span className="acc-selector-label">{isSi ? 'ගෙවූ ආකාරය (Account):' : 'Payment Account:'}</span>
                <div className="account-selector-pills">
                  <button
                    type="button"
                    className={`acc-pill ${entryAccount === 'cash' ? 'active-cash' : ''}`}
                    onClick={() => setEntryAccount('cash')}
                  >
                    <span>💵</span>
                    <span>{isSi ? 'අතේ මුදල් (Cash in Hand)' : 'Cash in Hand'}</span>
                  </button>
                  <button
                    type="button"
                    className={`acc-pill ${entryAccount === 'bank' ? 'active-bank' : ''}`}
                    onClick={() => setEntryAccount('bank')}
                  >
                    <span>🏦</span>
                    <span>{isSi ? 'බැංකුවෙන් / Online (Bank)' : 'Bank / Online / Card'}</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="add-form-row">
                <div className="input-group amount-group">
                  <span className="input-prefix">{currency}</span>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder={isSi ? 'මුදල (Amount)' : 'Amount'}
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    className="clean-input"
                  />
                </div>

                <div className="input-group flex-2">
                  <input
                    type="text"
                    placeholder={
                      entryType === 'expense'
                        ? (isSi ? 'මොනවටද? (උදා: දවල් කෑම, බස්, රිලෝඩ්...)' : 'What was it for? (e.g. Lunch, Bus, Reload)')
                        : (isSi ? 'විස්තරය (උදා: අම්මා දැම්මා, ගෙදරින් එව්වා...)' : 'Note (e.g. Sent by Parents)')
                    }
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    className="clean-input"
                  />
                </div>

                {entryType === 'expense' && (
                  <div className="input-group category-group">
                    <select
                      value={category}
                      onChange={e => {
                        const newCat = e.target.value;
                        setCategory(newCat);
                        if (newCat === 'reload') {
                          setEntryAccount('bank'); // Auto-switch to Bank for Mobile Reloads
                        }
                      }}
                      className="clean-select"
                    >
                      {Object.values(CATEGORIES).map(c => (
                        <option key={c.id} value={c.id}>
                          {c.badge} {isSi ? c.nameSi : c.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="input-group date-group">
                  <input
                    type="date"
                    value={entryDate}
                    onChange={e => setEntryDate(e.target.value)}
                    className="clean-input clean-date-input"
                    title={isSi ? 'ගනුදෙනුව සිදු වූ දිනය (අතපසු වූ දින තෝරන්න)' : 'Transaction Date (Pick past dates)'}
                  />
                </div>

                <button
                  type="submit"
                  className={`btn-add-submit ${entryType === 'income' ? 'btn-income-submit' : ''}`}
                >
                  <Plus size={18} />
                  <span>
                    {entryType === 'expense'
                      ? (isSi ? 'වියදම සටහන් කරන්න' : 'Add Expense')
                      : (isSi ? 'මුදල් එකතු කරන්න' : 'Add Cash')}
                  </span>
                </button>
              </form>

              {/* Past Date Fast-Pick Helper Pills */}
              <div className="past-date-pills-row">
                <span className="past-date-label">
                  <Calendar size={13} />
                  <span>{isSi ? 'දිනය ඉක්මනින් තෝරන්න:' : 'Date shortcut:'}</span>
                </span>
                <button
                  type="button"
                  className={`past-date-chip ${entryDate === todayStr ? 'active' : ''}`}
                  onClick={() => setEntryDate(todayStr)}
                >
                  {isSi ? 'අද (Today)' : 'Today'}
                </button>
                <button
                  type="button"
                  className={`past-date-chip ${(() => {
                    const d = new Date();
                    d.setDate(d.getDate() - 1);
                    return entryDate === d.toISOString().split('T')[0] ? 'active' : '';
                  })()}`}
                  onClick={() => {
                    const d = new Date();
                    d.setDate(d.getDate() - 1);
                    setEntryDate(d.toISOString().split('T')[0]);
                  }}
                >
                  {isSi ? 'ඊයේ (Yesterday)' : 'Yesterday'}
                </button>
                <button
                  type="button"
                  className={`past-date-chip ${(() => {
                    const d = new Date();
                    d.setDate(d.getDate() - 2);
                    return entryDate === d.toISOString().split('T')[0] ? 'active' : '';
                  })()}`}
                  onClick={() => {
                    const d = new Date();
                    d.setDate(d.getDate() - 2);
                    setEntryDate(d.toISOString().split('T')[0]);
                  }}
                >
                  {isSi ? 'පෙරේදා (2 days ago)' : '2 days ago'}
                </button>
                <button
                  type="button"
                  className={`past-date-chip ${(() => {
                    const d = new Date();
                    d.setDate(d.getDate() - 3);
                    return entryDate === d.toISOString().split('T')[0] ? 'active' : '';
                  })()}`}
                  onClick={() => {
                    const d = new Date();
                    d.setDate(d.getDate() - 3);
                    setEntryDate(d.toISOString().split('T')[0]);
                  }}
                >
                  {isSi ? 'දින 3කට පෙර (3 days ago)' : '3 days ago'}
                </button>
              </div>

              {/* 1-Tap Quick Add Tags */}
              <div className="quick-tags-row">
                <span className="quick-tags-label">
                  {entryType === 'expense'
                    ? (isSi ? 'නිතර යන වියදම්:' : 'Quick Expenses:')
                    : (isSi ? 'ලැබුණු මුදල්:' : 'Quick Cash In:')}
                </span>

                {entryType === 'expense'
                  ? (
                    <>
                      {QUICK_ADD_EXPENSES.map((item, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleQuickExpense(item)}
                          className={`simple-chip ${item.account === 'bank' ? 'chip-bank-highlight' : ''}`}
                          title={item.account === 'bank' ? 'Paid via Bank Account' : 'Paid from Cash in Hand'}
                        >
                          <span>{item.account === 'bank' ? '🏦' : ''} {isSi ? item.labelSi : item.labelEn}</span>
                          <strong className="chip-price">+{item.amount}</strong>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setLoanType('lent');
                          setLoanPaymentSource('cash');
                          setLoanModalOpen(true);
                        }}
                        className="simple-chip chip-highlight-loan"
                        title="I paid for a friend or lent cash"
                      >
                        <ArrowUpRight size={13} />
                        <span>{isSi ? '+ 🤝 යාලුවා වෙනුවෙන් ගෙව්වා' : '+ Paid for Friend (Lent)'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLoanType('borrowed');
                          setLoanPaymentSource('direct_bill');
                          setLoanModalOpen(true);
                        }}
                        className="simple-chip chip-highlight-borrow"
                        title="Friend paid for me or I borrowed"
                      >
                        <ArrowDownLeft size={13} />
                        <span>{isSi ? '+ 📥 සල්ලි අමතක වෙලා ගත්තා' : '+ Friend Paid (Borrowed)'}</span>
                      </button>
                    </>
                  )
                  : QUICK_ADD_INCOME.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleQuickIncome(item, item.account)}
                        className={`simple-chip income-chip ${item.account === 'bank' ? 'chip-bank-highlight' : ''}`}
                      >
                        <span>{item.account === 'bank' ? '🏦' : '💵'} {isSi ? item.labelSi : item.labelEn}</span>
                        <strong className="chip-price-inc">+{item.amount}</strong>
                      </button>
                    ))}
              </div>
            </section>

            {/* Quick Link to Dedicated History Tab */}
            <div
              className="wallet-history-cta"
              onClick={() => {
                setActiveTab('history');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <div className="wallet-history-cta-left">
                <div className="wallet-history-cta-icon">
                  <Receipt size={18} />
                </div>
                <div>
                  <div className="wallet-history-cta-title">
                    {isSi ? 'ගනුදෙනු ඉතිහාසය (History)' : 'Transaction History'}
                  </div>
                  <div className="wallet-history-cta-sub">
                    {isSi
                      ? `මුළු ගනුදෙනු ${transactions.length} ක් දිනෙන් දින වෙන්කර ඇත`
                      : `${transactions.length} transactions grouped day by day`}
                  </div>
                </div>
              </div>
              <span className="wallet-history-cta-btn">
                {isSi ? 'බලන්න →' : 'View All →'}
              </span>
            </div>
          </main>
        )}

        {/* ================= TAB 1B: DAY-BY-DAY TRANSACTION HISTORY ================= */}
        {activeTab === 'history' && (
          <main className="tab-content">
            <section className="transactions-simple-card">
              <div className="list-header-row">
                <div className="tx-header-title-group">
                  <h3>{isSi ? 'දිනෙන් දින ගනුදෙනු (History)' : 'Transaction History'}</h3>
                  <span className="tx-count-badge">{filtered.length} {isSi ? 'ගනුදෙනු' : 'items'}</span>
                </div>
                
                <div className="search-box-minimal">
                  <Search size={14} className="search-icon-min" />
                  <input
                    type="text"
                    placeholder={isSi ? 'සොයන්න...' : 'Search transactions...'}
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="search-input-min"
                  />
                </div>
              </div>

              {/* Account Filter Pills (All Accounts vs Cash in Hand vs Bank Account) */}
              <div className="tx-account-filter-bar">
                <button
                  type="button"
                  className={`tx-acc-btn ${selectedAccountFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setSelectedAccountFilter('all')}
                >
                  <span>⚡ {isSi ? 'සියලු ගිණුම්' : 'All Accounts'}</span>
                  <span className="acc-count">{transactions.length}</span>
                </button>
                <button
                  type="button"
                  className={`tx-acc-btn acc-cash-btn ${selectedAccountFilter === 'cash' ? 'active' : ''}`}
                  onClick={() => setSelectedAccountFilter('cash')}
                >
                  <span>💵 {isSi ? 'අතේ ඇති මුදල් (Cash)' : 'Cash in Hand'}</span>
                  <span className="acc-count">{transactions.filter(t => (t.account || 'cash') === 'cash').length}</span>
                </button>
                <button
                  type="button"
                  className={`tx-acc-btn acc-bank-btn ${selectedAccountFilter === 'bank' ? 'active' : ''}`}
                  onClick={() => setSelectedAccountFilter('bank')}
                >
                  <span>🏦 {isSi ? 'බැංකුව / Online (Bank)' : 'Bank Account'}</span>
                  <span className="acc-count">{transactions.filter(t => t.account === 'bank').length}</span>
                </button>
              </div>

              {/* Category Filter Pills (Breakfast, Lunch, Dinner, Lent, Borrowed, etc.) */}
              <div className="tx-category-filter-bar">
                {[
                  { id: 'all', badge: '⚡', nameEn: 'All', nameSi: 'සියල්ල' },
                  { id: 'breakfast', badge: '🍳', nameEn: 'Breakfast', nameSi: 'උදෑසන' },
                  { id: 'lunch', badge: '🍛', nameEn: 'Lunch', nameSi: 'දවල්' },
                  { id: 'dinner', badge: '🌙', nameEn: 'Dinner', nameSi: 'රාත්‍රී' },
                  { id: 'reload', badge: '📱', nameEn: 'Reload (බැංකු)', nameSi: 'රිලෝඩ්' },
                  { id: 'lent', badge: '🤝', nameEn: 'Lent (දුන්නා)', nameSi: 'ණයට දුන්' },
                  { id: 'borrowed', badge: '📥', nameEn: 'Borrowed (ගත්තා)', nameSi: 'ණයට ගත්' },
                  { id: 'transport', badge: '🚌', nameEn: 'Transport', nameSi: 'ප්‍රවාහන' },
                  { id: 'food', badge: '🍔', nameEn: 'Snacks', nameSi: 'ස්නැක්ස්' },
                  { id: 'academic', badge: '📚', nameEn: 'Studies', nameSi: 'පොත්පත්' },
                  { id: 'boarding', badge: '🏠', nameEn: 'Boarding', nameSi: 'බෝඩිං' },
                  { id: 'entertainment', badge: '☕', nameEn: 'Tea/Outing', nameSi: 'තේ බීම' },
                  { id: 'other', badge: '💡', nameEn: 'Other', nameSi: 'වෙනත්' },
                ].map(opt => {
                  const isActive = selectedCategoryFilter === opt.id;
                  const count = opt.id === 'all'
                    ? transactions.length
                    : transactions.filter(t => getEffectiveCategory(t) === opt.id).length;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedCategoryFilter(opt.id)}
                      className={`tx-cat-filter-chip ${isActive ? 'active' : ''}`}
                    >
                      <span className="filter-chip-emoji">{opt.badge}</span>
                      <span className="filter-chip-name">{isSi ? opt.nameSi : opt.nameEn}</span>
                      {count > 0 && <span className="filter-chip-count">{count}</span>}
                    </button>
                  );
                })}
              </div>

              {groupedByDate.length === 0 ? (
                <div className="empty-simple">
                  <p>{isSi ? 'මෙම කාණ්ඩයේ ගනුදෙනු කිසිවක් නැත' : 'No transactions found in this filter'}</p>
                </div>
              ) : (
                <div className="day-groups-container">
                  {groupedByDate.map(group => (
                    <div key={group.dateKey} className="day-group-block">
                      <div className="day-group-header">
                        <div className="day-group-title-wrap">
                          <span className="day-group-badge">📅 {formatDayLabel(group.dateKey)}</span>
                          <span className="day-group-count">{group.items.length}</span>
                        </div>
                        <div className="day-summary-pills">
                          {group.dayIncome > 0 && (
                            <span className="day-pill-income">+{currency} {group.dayIncome.toLocaleString()}</span>
                          )}
                          {group.dayExpense > 0 && (
                            <span className="day-pill-expense">-{currency} {group.dayExpense.toLocaleString()}</span>
                          )}
                        </div>
                      </div>

                      <div className="simple-tx-list">
                        {group.items.map(t => {
                          const isIncome = t.type === 'income';
                          const effCat = getEffectiveCategory(t);
                          const cat = CATEGORIES[effCat] || CATEGORIES.other;
                          const isBankAcc = t.account === 'bank';
                          const isTransfer = isTransferTx(t);
                          return (
                            <div key={t.id} className="simple-tx-item">
                              <div className="tx-left-col">
                                <div
                                  className={`tx-cat-circle ${isTransfer ? 'circle-transfer' : isIncome && effCat !== 'borrowed' ? 'circle-income' : ''}`}
                                  style={{
                                    backgroundColor: isTransfer ? 'rgba(14, 165, 233, 0.15)' : isIncome && effCat !== 'borrowed' ? 'rgba(16, 185, 129, 0.15)' : cat.bgColor,
                                    color: isTransfer ? '#0ea5e9' : isIncome && effCat !== 'borrowed' ? '#10b981' : cat.color,
                                  }}
                                >
                                  {isTransfer ? <ArrowLeftRight size={15} /> : isIncome && effCat !== 'borrowed' ? <ArrowUpRight size={16} /> : <CategoryIcon categoryId={effCat} size={15} />}
                                </div>
                                <div>
                                  <div className="tx-item-title-row">
                                    <span className="tx-item-title">{t.note}</span>
                                    <span
                                      className="tx-category-tag"
                                      style={{
                                        backgroundColor: isTransfer ? 'rgba(14, 165, 233, 0.15)' : cat.bgColor,
                                        color: isTransfer ? '#0ea5e9' : cat.color,
                                      }}
                                    >
                                      {isTransfer ? '🔄' : cat.badge} {isTransfer ? (isSi ? 'මාරුවීමක්' : 'Transfer') : (isSi ? cat.nameSi : cat.nameEn)}
                                    </span>
                                    <span className={`tx-account-tag ${isBankAcc ? 'acc-bank-tag' : 'acc-cash-tag'}`}>
                                      {isBankAcc ? '🏦 Bank' : '💵 Cash'}
                                    </span>
                                  </div>
                                  <div className="tx-item-date">{t.date}</div>
                                </div>
                              </div>

                              <div className="tx-right-col">
                                <span className={`tx-price ${isTransfer ? 'transfer-color' : isIncome ? 'income-color' : ''}`}>
                                  {isTransfer ? (isIncome ? '+' : '-') : isIncome ? '+' : '-'}{currency} {Number(t.amount).toLocaleString()}
                                </span>
                                <button
                                  onClick={() => handleDelete(t.id)}
                                  className="btn-trash-min"
                                  title="Delete"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </main>
        )}

        {/* ================= TAB 2: FRIEND DEBTS & IOUs (LENT & BORROWED) ================= */}
        {activeTab === 'loans' && (
          <main className="tab-content">
            <div className="loans-dashboard">
              {/* Header */}
              <div className="loans-header-card">
                <div>
                  <h3 className="loans-main-title">
                    <Users size={22} className="text-accent" />
                    <span>{isSi ? 'යාලුවන්ගේ ණය කළමනාකරු (IOU Tracker)' : 'Friend Debts & IOUs'}</span>
                  </h3>
                  <p className="loans-subtitle">
                    {isSi
                      ? 'යාලුවන්ට දුන් මුදල් (Lent) සහ යාලුවන්ගෙන් ණයට ගත් මුදල් (Borrowed) යන දෙකම එකම තැනකින් කළමනාකරණය කරන්න'
                      : 'Track cash you lent to friends (owed to you) and cash you borrowed from friends (you owe)'}
                  </p>
                </div>

                <div className="debts-action-buttons-group">
                  <button
                    onClick={() => {
                      setLoanType('lent');
                      setLoanModalOpen(true);
                    }}
                    className="btn-add-loan-primary btn-lent-action"
                  >
                    <ArrowUpRight size={16} />
                    <span>{isSi ? '+ යාලුවෙකුට දුන්නා (Lent)' : '+ I Lent Money'}</span>
                  </button>
                  <button
                    onClick={() => {
                      setLoanType('borrowed');
                      setLoanModalOpen(true);
                    }}
                    className="btn-add-loan-primary btn-borrow-action"
                  >
                    <ArrowDownLeft size={16} />
                    <span>{isSi ? '+ යාලුවෙකුගෙන් ගත්තා' : '+ I Borrowed Money'}</span>
                  </button>
                </div>
              </div>

              {/* Stats Cards (Lent vs Borrowed vs Net Position) */}
              <div className="loans-stats-grid">
                {/* 1. Owed to You (Lent) */}
                <div className="loan-stat-card card-pending">
                  <div className="loan-stat-icon-wrap amber">
                    <ArrowUpRight size={20} />
                  </div>
                  <div>
                    <span className="loan-stat-label">
                      {isSi ? 'යාලුවන්ගෙන් ලැබීමට ඇති මුදල' : 'Owed to You (Lent)'}
                    </span>
                    <div className="loan-stat-value amber-text">
                      {currency} {totalPendingLent.toLocaleString()}
                    </div>
                    <span className="loan-stat-sub">
                      {pendingLent.length} {isSi ? 'සටහනක්' : `pending`} ({pendingLentFriendsCount} {isSi ? 'දෙනෙක්' : `friends`})
                    </span>
                  </div>
                </div>

                {/* 2. You Owe (Borrowed) */}
                <div className="loan-stat-card card-borrowed">
                  <div className="loan-stat-icon-wrap purple">
                    <ArrowDownLeft size={20} />
                  </div>
                  <div>
                    <span className="loan-stat-label">
                      {isSi ? 'යාලුවන්ට ගෙවීමට ඇති මුදල' : 'You Owe (Borrowed)'}
                    </span>
                    <div className="loan-stat-value purple-text">
                      {currency} {totalPendingBorrowed.toLocaleString()}
                    </div>
                    <span className="loan-stat-sub">
                      {pendingBorrowed.length} {isSi ? 'සටහනක්' : `unpaid`} ({pendingBorrowedFriendsCount} {isSi ? 'දෙනෙකුට' : `friends`})
                    </span>
                  </div>
                </div>

                {/* 3. Net Debt Position */}
                <div className="loan-stat-card card-net">
                  <div className={`loan-stat-icon-wrap ${netFriendBalance >= 0 ? 'emerald' : 'rose'}`}>
                    <HandCoins size={20} />
                  </div>
                  <div>
                    <span className="loan-stat-label">
                      {isSi ? 'ශුද්ධ ණය ශේෂය (Net Position)' : 'Net Balance'}
                    </span>
                    <div className={`loan-stat-value ${netFriendBalance >= 0 ? 'emerald-text' : 'text-expense'}`}>
                      {netFriendBalance >= 0 ? '+' : ''}{currency} {netFriendBalance.toLocaleString()}
                    </div>
                    <span className="loan-stat-sub">
                      {netFriendBalance > 0
                        ? (isSi ? 'ඔබට ලැබීමට වැඩිපුර ඇත' : 'Net owed to you')
                        : netFriendBalance < 0
                        ? (isSi ? 'ඔබ ගෙවීමට වැඩිපුර ඇත' : 'Net you owe friends')
                        : (isSi ? 'සමබරයි' : 'All balanced')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Toolbar: Direction Pills + Status Filter & Search */}
              <div className="loans-toolbar">
                {/* Direction Switcher (All / Lent / Borrowed) */}
                <div className="loan-filters-group">
                  <button
                    onClick={() => setDebtDirectionFilter('all')}
                    className={`loan-filter-btn ${debtDirectionFilter === 'all' ? 'active' : ''}`}
                  >
                    {isSi ? 'සියල්ල' : 'All'} ({loans.length})
                  </button>
                  <button
                    onClick={() => setDebtDirectionFilter('lent')}
                    className={`loan-filter-btn ${debtDirectionFilter === 'lent' ? 'active' : ''}`}
                  >
                    📤 {isSi ? 'දුන් ණය' : 'Lent'} ({lentLoans.length})
                  </button>
                  <button
                    onClick={() => setDebtDirectionFilter('borrowed')}
                    className={`loan-filter-btn ${debtDirectionFilter === 'borrowed' ? 'active' : ''}`}
                  >
                    📥 {isSi ? 'ගත් ණය' : 'Borrowed'} ({borrowedLoans.length})
                  </button>
                </div>

                {/* Status Switcher (Pending / Settled) */}
                <div className="loan-filters-group">
                  <button
                    onClick={() => setLoanFilter('all')}
                    className={`loan-filter-btn ${loanFilter === 'all' ? 'active' : ''}`}
                  >
                    {isSi ? 'සියලු තත්ත්ව' : 'All Status'}
                  </button>
                  <button
                    onClick={() => setLoanFilter('pending')}
                    className={`loan-filter-btn ${loanFilter === 'pending' ? 'active' : ''}`}
                  >
                    ⏳ {isSi ? 'ක්‍රියාකාරී' : 'Pending'} ({totalPendingDebtsCount})
                  </button>
                  <button
                    onClick={() => setLoanFilter('settled')}
                    className={`loan-filter-btn ${loanFilter === 'settled' ? 'active' : ''}`}
                  >
                    ✓ {isSi ? 'බේරුම් කළ' : 'Settled'}
                  </button>
                </div>

                <div className="search-box-minimal">
                  <Search size={14} className="search-icon-min" />
                  <input
                    type="text"
                    placeholder={isSi ? 'යාලුවාගේ නම සොයන්න...' : 'Search friend or reason...'}
                    value={loanSearch}
                    onChange={e => setLoanSearch(e.target.value)}
                    className="search-input-min"
                  />
                </div>
              </div>

              {/* Loans / Debts List */}
              {filteredLoans.length === 0 ? (
                <div className="loans-empty-card">
                  <HandCoins size={44} className="empty-loans-icon" />
                  <h4>{isSi ? 'ණය සටහන් කිසිවක් නැත' : 'No Debt Records Found'}</h4>
                  <p>
                    {isSi
                      ? 'යාලුවෙකුට මුදලක් දුන් විට හෝ යාලුවෙකුගෙන් මුදලක් ණයට ගත් විට පහත බොත්තම් වලින් සටහන් කරගන්න.'
                      : 'Record when you lend cash to a friend, or when you borrow from a friend for canteen meals or rent!'}
                  </p>
                  <div className="empty-card-actions">
                    <button
                      onClick={() => {
                        setLoanType('lent');
                        setLoanModalOpen(true);
                      }}
                      className="btn-add-loan-primary btn-lent-action"
                    >
                      <ArrowUpRight size={15} />
                      <span>{isSi ? '+ යාලුවෙකුට දුන්නා' : '+ I Lent Money'}</span>
                    </button>
                    <button
                      onClick={() => {
                        setLoanType('borrowed');
                        setLoanModalOpen(true);
                      }}
                      className="btn-add-loan-primary btn-borrow-action"
                    >
                      <ArrowDownLeft size={15} />
                      <span>{isSi ? '+ යාලුවෙකුගෙන් ගත්තා' : '+ I Borrowed Money'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="loans-grid-list">
                  {filteredLoans.map(loan => {
                    const isPending = loan.status === 'pending';
                    const isBorrowed = loan.type === 'borrowed';
                    const initialLetter = (loan.friendName || 'F').trim().charAt(0).toUpperCase();

                    return (
                      <div
                        key={loan.id}
                        className={`loan-card ${
                          !isPending
                            ? 'border-settled'
                            : isBorrowed
                            ? 'border-borrowed'
                            : 'border-pending'
                        }`}
                      >
                        <div className="loan-card-top">
                          <div className="loan-friend-info">
                            <div className={`loan-avatar-initial ${isBorrowed ? 'avatar-borrowed' : 'avatar-lent'}`}>
                              {initialLetter}
                            </div>
                            <div>
                              <div className="friend-name-row">
                                <h4 className="loan-friend-name">{loan.friendName}</h4>
                                <span className={`debt-type-pill ${isBorrowed ? 'pill-borrowed' : 'pill-lent'}`}>
                                  {isBorrowed ? (isSi ? 'ගත් ණය' : 'Borrowed') : (isSi ? 'දුන් ණය' : 'Lent')}
                                </span>
                              </div>
                              <span className="loan-date-text">
                                <Calendar size={11} className="inline-icon" />
                                {loan.date}
                              </span>
                            </div>
                          </div>

                          <span className={`loan-status-badge ${
                            !isPending
                              ? 'badge-settled'
                              : isBorrowed
                              ? 'badge-borrowed'
                              : 'badge-pending'
                          }`}>
                            {!isPending
                              ? (isSi ? '✓ බේරුම් කළා' : '✓ Settled')
                              : isBorrowed
                              ? (isSi ? '🚨 ඔබ දිය යුතුයි' : '🚨 You Owe')
                              : (isSi ? '⏳ ලැබීමට ඇත' : '⏳ Owed to You')}
                          </span>
                        </div>

                        <div className="loan-card-mid">
                          <div className="loan-amount-row">
                            <span className={`loan-amount-val ${isBorrowed ? 'purple-text' : ''}`}>
                              {currency} {Number(loan.amount).toLocaleString()}
                            </span>
                            {loan.paymentSource === 'direct_bill' ? (
                              <span className="loan-wallet-tag tag-direct-bill" title="Friend paid bill directly (No cash added to wallet)">
                                <Receipt size={11} />
                                <span>{isSi ? 'බිලට යාලුවා ගෙව්වා (අතේ මුදල නොවෙයි)' : 'Direct Bill (No Cash Added)'}</span>
                              </span>
                            ) : loan.paymentSource === 'bank' ? (
                              <span className="loan-wallet-tag tag-bank" title="Bank account">
                                <Landmark size={11} />
                                <span>{isSi ? 'බැංකුවෙන්' : 'Bank Account'}</span>
                              </span>
                            ) : (loan.paymentSource === 'cash' || loan.deductedFromWallet) ? (
                              <span className="loan-wallet-tag tag-cash" title="Cash in Hand">
                                <Banknote size={11} />
                                <span>{isSi ? 'අතේ මුදලින්' : 'Cash in Hand'}</span>
                              </span>
                            ) : (
                              <span className="loan-wallet-tag tag-neutral" title="Record only">
                                <span>{isSi ? 'පසුම්බිය වෙනස් නොවූ' : 'Record Only'}</span>
                              </span>
                            )}
                          </div>

                          {loan.note && (
                            <p className="loan-note-text">
                              "{loan.note}"
                            </p>
                          )}
                        </div>

                        <div className="loan-card-bottom-actions">
                          {isPending ? (
                            <>
                              <button
                                onClick={() => handleSettleLoan(loan.id)}
                                className={`btn-loan-action ${isBorrowed ? 'btn-settle-borrow' : 'btn-settle'}`}
                                title={isBorrowed ? 'I paid this money back to my friend' : 'Friend returned the money to me'}
                              >
                                <CheckCircle2 size={14} />
                                <span>
                                  {isBorrowed
                                    ? (isSi ? 'ආපසු ගෙව්වා (Paid Back)' : 'Mark as Paid Back')
                                    : (isSi ? 'ලැබුණා (Received)' : 'Mark as Repaid')}
                                </span>
                              </button>

                              <button
                                onClick={() => handleRemindWhatsApp(loan)}
                                className="btn-loan-action btn-remind"
                                title="WhatsApp chat / notification"
                              >
                                <MessageCircle size={14} />
                                <span>{isBorrowed ? (isSi ? 'පණිවිඩයක්' : 'Message') : (isSi ? 'මතක් කරන්න' : 'Remind')}</span>
                              </button>
                            </>
                          ) : (
                            <div className="loan-settled-info">
                              <CheckCircle2 size={13} className="text-emerald" />
                              <span>{isBorrowed ? (isSi ? 'ණය මුදල ආපසු ගෙවා ඇත' : 'Paid back in full') : (isSi ? 'ණය මුදල ආපසු ලැබී ඇත' : 'Repaid in full')}</span>
                            </div>
                          )}

                          <button
                            onClick={() => handleDeleteLoan(loan.id)}
                            className="btn-trash-min"
                            title="Delete record"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </main>
        )}

        {/* ================= TAB 3: CAMPUS NOTES & REMINDERS ================= */}
        {activeTab === 'notes' && (
          <main className="tab-content">
            <div className="notes-dashboard">
              {/* Header card with action */}
              <div className="notes-header-card">
                <div>
                  <h3 className="notes-main-title">
                    <StickyNote size={22} className="text-accent" />
                    <span>{isSi ? 'සටහන් සහ මතක්කිරීම් (Campus Notes)' : 'Campus Notes & Reminders'}</span>
                  </h3>
                  <p className="notes-subtitle">
                    {isSi
                      ? 'යාලුවන්ට දුන්/ගත් ණය වෙනත් ක්‍රමවලින් බේරූ හැටි, මතක්කිරීම් සහ කැම්පස් සටහන් මෙතැනින් තබාගන්න'
                      : 'Keep memos for non-cash debt settlements, payback reminders, and student notes'}
                  </p>
                </div>

                <button
                  onClick={() => {
                    setEditingNoteId(null);
                    setNoteTitle('');
                    setNoteContent('');
                    setNoteTag('debt');
                    setNoteColor('amber');
                    setNoteDueDate('');
                    setNoteIsPinned(false);
                    setNoteFormOpen(prev => !prev);
                  }}
                  className="btn-add-note-primary"
                >
                  <Plus size={16} />
                  <span>{isSi ? '+ අලුත් සටහනක්' : '+ New Memo'}</span>
                </button>
              </div>

              {/* Stats Bar */}
              <div className="notes-stats-bar">
                <div className="note-stat-item">
                  <span className="note-stat-num">{notes.length}</span>
                  <span className="note-stat-lbl">{isSi ? 'සියලු සටහන්' : 'Total Notes'}</span>
                </div>
                <div className="note-stat-item highlight-active">
                  <span className="note-stat-num">{activeNotesCount}</span>
                  <span className="note-stat-lbl">{isSi ? 'ක්‍රියාකාරී' : 'Pending'}</span>
                </div>
                <div className="note-stat-item highlight-debt">
                  <span className="note-stat-num">{friendMemosCount}</span>
                  <span className="note-stat-lbl">{isSi ? 'ණය Memos' : 'Friend Debts'}</span>
                </div>
                <div className="note-stat-item highlight-done">
                  <span className="note-stat-num">{notes.filter(n => n.isCompleted).length}</span>
                  <span className="note-stat-lbl">{isSi ? 'විසඳා අවසන්' : 'Completed'}</span>
                </div>
              </div>

              {/* Quick Template Presets */}
              <div className="notes-quick-presets">
                <span className="presets-caption">
                  <Sparkles size={12} className="text-accent inline-icon" />
                  {isSi ? 'ක්ෂණික සැකිලි (Quick Templates):' : 'Quick Templates:'}
                </span>
                <div className="presets-pills-wrap">
                  <button
                    type="button"
                    className="note-preset-chip"
                    onClick={() => {
                      setEditingNoteId(null);
                      setNoteTitle(isSi ? 'යාලුවාගේ ණය වෙනත් ආකාරයකින් බේරීම' : 'Settled Friend Debt (Alternative)');
                      setNoteContent(isSi ? 'මම යාලුවාට දිය යුතු මුදල වෙනත් ක්‍රමයකින් (කැන්ටිමෙන් කෑම අරන් දී / බඩු / ප්‍රින්ට් කර දී) බේරා අවසන් කළා.' : 'Settled debt with friend by covering lunch/items instead of cash.');
                      setNoteTag('debt');
                      setNoteColor('amber');
                      setNoteFormOpen(true);
                    }}
                  >
                    🤝 {isSi ? 'ණය වෙනත් ක්‍රමයකින් බේරීම' : 'Settled via Lunch/Items'}
                  </button>
                  <button
                    type="button"
                    className="note-preset-chip"
                    onClick={() => {
                      setEditingNoteId(null);
                      setNoteTitle(isSi ? 'යාලුවාට සල්ලි දීමට මතක් කිරීම' : 'Reminder: Pay friend back');
                      setNoteContent(isSi ? 'යාලුවාට සල්ලි දෙන්න තියෙනවා. ගෙදරින් සල්ලි ආවම හෝ සතිය අන්තයේදී Bank Transfer එකක් දාන්න.' : 'Need to pay friend back when home sends money or via bank transfer.');
                      setNoteTag('debt');
                      setNoteColor('purple');
                      setNoteFormOpen(true);
                    }}
                  >
                    ⏰ {isSi ? 'යාලුවාට සල්ලි දීම' : 'Payback Reminder'}
                  </button>
                  <button
                    type="button"
                    className="note-preset-chip"
                    onClick={() => {
                      setEditingNoteId(null);
                      setNoteTitle(isSi ? 'බෝඩිං කුලී / Utility බිල්පත්' : 'Boarding Rent / Utility Bill');
                      setNoteContent(isSi ? 'මෙම මස බෝඩිං ගාස්තු හෝ විදුලි බිල ගෙවීමට මුදල් වෙන්කර තබන්න.' : 'Keep money aside for room rent / utility bills.');
                      setNoteTag('reminder');
                      setNoteColor('blue');
                      setNoteFormOpen(true);
                    }}
                  >
                    🏠 {isSi ? 'බෝඩිං ගාස්තු / බිල්පත්' : 'Boarding Rent'}
                  </button>
                  <button
                    type="button"
                    className="note-preset-chip"
                    onClick={() => {
                      setEditingNoteId(null);
                      setNoteTitle(isSi ? 'කැම්පස් පොත් / ප්‍රින්ටවුට් වියදම්' : 'Campus Prints & Books');
                      setNoteContent(isSi ? 'ප්‍රායෝගික පරීක්ෂණ / Assignment ප්‍රින්ට් අවුට් සඳහා මුදල්.' : 'Cash reserved for lab sheets and assignments printouts.');
                      setNoteTag('expense');
                      setNoteColor('emerald');
                      setNoteFormOpen(true);
                    }}
                  >
                    📄 {isSi ? 'ප්‍රින්ටවුට් / පොත්පත්' : 'Prints & Books'}
                  </button>
                </div>
              </div>

              {/* Note Creator / Editor Card (Collapsible) */}
              {noteFormOpen && (
                <div className="note-editor-card">
                  <div className="note-editor-header">
                    <h4>
                      {editingNoteId 
                        ? (isSi ? '✏️ සටහන සංස්කරණය කරන්න' : '✏️ Edit Note')
                        : (isSi ? '📝 නව සටහනක් ලියන්න' : '📝 Create New Note')}
                    </h4>
                    <button onClick={() => setNoteFormOpen(false)} className="btn-modal-close">✕</button>
                  </div>

                  <form onSubmit={handleSaveNote} className="note-form">
                    <div className="form-field">
                      <label>{isSi ? 'මාතෘකාව / මාතෘකා නම (Optional):' : 'Title / Topic (Optional):'}</label>
                      <input
                        type="text"
                        placeholder={isSi ? 'e.g. කසුන්ගේ ණය, බෝඩිං බිල, ප්‍රින්ටවුට්...' : 'e.g. Kasun Debt, Room Rent, Printouts...'}
                        value={noteTitle}
                        onChange={e => setNoteTitle(e.target.value)}
                        className="clean-input clean-box-input"
                      />
                    </div>

                    <div className="form-field">
                      <label>{isSi ? 'සටහන / මතක්කිරීම (Note Details) *:' : 'Note Details *:'}</label>
                      <textarea
                        required
                        rows={3}
                        placeholder={isSi ? 'ඔබට මතක තබා ගැනීමට අවශ්‍ය දේ මෙතන ලියන්න...' : 'Write your note or reminder here...'}
                        value={noteContent}
                        onChange={e => setNoteContent(e.target.value)}
                        className="clean-input clean-box-input note-textarea"
                      />
                    </div>

                    {/* Tag + Color Selector Row */}
                    <div className="note-selectors-row">
                      {/* Tag Selector */}
                      <div className="form-field">
                        <label>{isSi ? 'වර්ගය (Tag):' : 'Tag / Category:'}</label>
                        <div className="note-tag-pills">
                          <button
                            type="button"
                            className={`tag-pill-btn ${noteTag === 'debt' ? 'active-tag-debt' : ''}`}
                            onClick={() => setNoteTag('debt')}
                          >
                            🤝 {isSi ? 'යාලුවා / ණය' : 'Friend / Debt'}
                          </button>
                          <button
                            type="button"
                            className={`tag-pill-btn ${noteTag === 'reminder' ? 'active-tag-reminder' : ''}`}
                            onClick={() => setNoteTag('reminder')}
                          >
                            ⏰ {isSi ? 'මතක්කිරීම්' : 'Reminder'}
                          </button>
                          <button
                            type="button"
                            className={`tag-pill-btn ${noteTag === 'expense' ? 'active-tag-expense' : ''}`}
                            onClick={() => setNoteTag('expense')}
                          >
                            💰 {isSi ? 'වියදම්' : 'Expense'}
                          </button>
                          <button
                            type="button"
                            className={`tag-pill-btn ${noteTag === 'general' ? 'active-tag-general' : ''}`}
                            onClick={() => setNoteTag('general')}
                          >
                            💡 {isSi ? 'සාමාන්‍ය' : 'General'}
                          </button>
                        </div>
                      </div>

                      {/* Sticky Color Selector */}
                      <div className="form-field">
                        <label>{isSi ? 'වර්ණය (Card Color):' : 'Color Theme:'}</label>
                        <div className="note-color-dots">
                          {[
                            { id: 'amber', label: 'Yellow' },
                            { id: 'emerald', label: 'Green' },
                            { id: 'purple', label: 'Purple' },
                            { id: 'blue', label: 'Blue' },
                            { id: 'rose', label: 'Pink' },
                            { id: 'slate', label: 'Slate' },
                          ].map(c => (
                            <button
                              key={c.id}
                              type="button"
                              className={`color-dot-btn dot-${c.id} ${noteColor === c.id ? 'active-dot' : ''}`}
                              onClick={() => setNoteColor(c.id)}
                              title={c.label}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Due Date & Pin Row */}
                    <div className="note-options-row">
                      <div className="form-field">
                        <label>{isSi ? 'මතක්කිරීමේ දිනය (Optional Reminder Date):' : 'Reminder Due Date:'}</label>
                        <input
                          type="date"
                          value={noteDueDate}
                          onChange={e => setNoteDueDate(e.target.value)}
                          className="clean-input clean-box-input"
                        />
                      </div>

                      <div className="note-pin-toggle-wrap">
                        <label className="checkbox-custom-label pin-checkbox">
                          <input
                            type="checkbox"
                            checked={noteIsPinned}
                            onChange={e => setNoteIsPinned(e.target.checked)}
                          />
                          <span>
                            <strong>📌 {isSi ? 'උඩින්ම තබන්න (Pin to Top)' : 'Pin to Top'}</strong>
                          </span>
                        </label>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="note-editor-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setNoteFormOpen(false);
                          setEditingNoteId(null);
                        }}
                        className="btn-modal-cancel"
                      >
                        {isSi ? 'අවලංගුයි' : 'Cancel'}
                      </button>
                      <button type="submit" className="btn-modal-confirm">
                        {editingNoteId 
                          ? (isSi ? 'යාවත්කාලීන කරන්න' : 'Update Note')
                          : (isSi ? 'සටහන සුරකින්න' : 'Save Note')}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Toolbar: Search & Filter Chips */}
              <div className="notes-toolbar">
                <div className="search-bar-wrap">
                  <Search size={15} className="search-icon" />
                  <input
                    type="text"
                    placeholder={isSi ? 'සටහන් සොයන්න (Search notes)...' : 'Search notes & memos...'}
                    value={noteSearch}
                    onChange={e => setNoteSearch(e.target.value)}
                    className="clean-input search-input"
                  />
                  {noteSearch && (
                    <button onClick={() => setNoteSearch('')} className="btn-clear-search">✕</button>
                  )}
                </div>

                <div className="notes-filter-chips">
                  <button
                    onClick={() => setNoteFilter('all')}
                    className={`note-filter-pill ${noteFilter === 'all' ? 'active' : ''}`}
                  >
                    {isSi ? 'සියල්ල' : 'All'} ({notes.length})
                  </button>
                  <button
                    onClick={() => setNoteFilter('active')}
                    className={`note-filter-pill ${noteFilter === 'active' ? 'active' : ''}`}
                  >
                    ⏳ {isSi ? 'ක්‍රියාකාරී' : 'Active'} ({activeNotesCount})
                  </button>
                  <button
                    onClick={() => setNoteFilter('debt')}
                    className={`note-filter-pill ${noteFilter === 'debt' ? 'active' : ''}`}
                  >
                    🤝 {isSi ? 'ණය Memos' : 'Debts'} ({friendMemosCount})
                  </button>
                  <button
                    onClick={() => setNoteFilter('reminder')}
                    className={`note-filter-pill ${noteFilter === 'reminder' ? 'active' : ''}`}
                  >
                    ⏰ {isSi ? 'මතක්කිරීම්' : 'Reminders'} ({remindersCount})
                  </button>
                  <button
                    onClick={() => setNoteFilter('done')}
                    className={`note-filter-pill ${noteFilter === 'done' ? 'active' : ''}`}
                  >
                    ✓ {isSi ? 'විසඳූ' : 'Done'}
                  </button>
                </div>
              </div>

              {/* Notes Grid Display */}
              {filteredNotes.length === 0 ? (
                <div className="notes-empty-card">
                  <StickyNote size={40} className="empty-notes-icon" />
                  <h4>{isSi ? 'සටහන් කිසිවක් නැත' : 'No Notes Found'}</h4>
                  <p>
                    {isSi
                      ? 'යාලුවාට සල්ලි දුන් හැටි, ණය බේරූ හැටි හෝ මතක්කිරීම් සටහන් කර තබා ගැනීමට ඉහත "+ අලුත් සටහනක්" ඔබන්න.'
                      : 'Record when you settle friend debts in other ways, set payback reminders, or keep campus memos!'}
                  </p>
                  <button
                    onClick={() => {
                      setEditingNoteId(null);
                      setNoteTitle('');
                      setNoteContent('');
                      setNoteTag('debt');
                      setNoteColor('amber');
                      setNoteFormOpen(true);
                    }}
                    className="btn-add-note-primary"
                  >
                    <Plus size={15} />
                    <span>{isSi ? '+ පළමු සටහන ලියන්න' : '+ Write First Note'}</span>
                  </button>
                </div>
              ) : (
                <div className="notes-grid">
                  {filteredNotes.map(noteItem => {
                    return (
                      <div
                        key={noteItem.id}
                        className={`sticky-note-card theme-${noteItem.color || 'amber'} ${noteItem.isCompleted ? 'note-completed' : ''} ${noteItem.isPinned ? 'note-pinned' : ''}`}
                      >
                        {/* Top Card Bar: Pin, Tag & Quick Actions */}
                        <div className="note-card-top">
                          <div className="note-badges-left">
                            {noteItem.isPinned && (
                              <span className="note-pinned-tag" title="Pinned to top">
                                <Pin size={11} />
                                <span>{isSi ? 'Pinned' : 'Pinned'}</span>
                              </span>
                            )}
                            <span className={`note-tag-badge tag-${noteItem.tag || 'general'}`}>
                              {noteItem.tag === 'debt'
                                ? `🤝 ${isSi ? 'ණය Memo' : 'Debt Memo'}`
                                : noteItem.tag === 'reminder'
                                ? `⏰ ${isSi ? 'මතක්කිරීමක්' : 'Reminder'}`
                                : noteItem.tag === 'expense'
                                ? `💰 ${isSi ? 'වියදම්' : 'Expense'}`
                                : `💡 ${isSi ? 'සටහනක්' : 'General'}`}
                            </span>
                          </div>

                          <div className="note-card-actions-quick">
                            <button
                              onClick={() => handleToggleNotePin(noteItem.id)}
                              className={`btn-note-icon-action ${noteItem.isPinned ? 'pinned-active' : ''}`}
                              title={noteItem.isPinned ? 'Unpin' : 'Pin to top'}
                            >
                              <Pin size={13} />
                            </button>
                            <button
                              onClick={() => handleCopyNote(noteItem)}
                              className="btn-note-icon-action"
                              title="Copy to clipboard"
                            >
                              <Copy size={13} />
                            </button>
                          </div>
                        </div>

                        {/* Title (if any) */}
                        {noteItem.title && (
                          <h4 className="note-card-title">{noteItem.title}</h4>
                        )}

                        {/* Content */}
                        <p className="note-card-content">{noteItem.content}</p>

                        {/* Due Date Indicator (if set) */}
                        {noteItem.dueDate && (
                          <div className="note-due-info">
                            <Clock size={12} />
                            <span>{isSi ? 'මතක්කිරීම:' : 'Reminder:'} {noteItem.dueDate}</span>
                          </div>
                        )}

                        {/* Bottom Actions Row: Settle / Toggle Checkbox, Edit, Delete */}
                        <div className="note-card-footer">
                          <button
                            onClick={() => handleToggleNoteComplete(noteItem.id)}
                            className={`btn-note-check ${noteItem.isCompleted ? 'is-checked' : ''}`}
                          >
                            <CheckCircle2 size={15} />
                            <span>
                              {noteItem.isCompleted
                                ? (isSi ? '✓ විසඳා අවසන්' : '✓ Completed')
                                : (isSi ? 'විසඳා අවසන් කරන්න' : 'Mark as Done')}
                            </span>
                          </button>

                          <div className="note-footer-right">
                            <button
                              onClick={() => handleStartEditNote(noteItem)}
                              className="btn-note-edit-mini"
                              title="Edit note"
                            >
                              <Edit3 size={13} />
                            </button>
                            <button
                              onClick={() => handleDeleteNote(noteItem.id)}
                              className="btn-note-delete-mini"
                              title="Delete note"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </main>
        )}

        {/* ================= TAB 3: ANALYTICS ================= */}
        {activeTab === 'analytics' && (
          <main className="tab-content">
            <Charts
              transactions={transactions}
              currency={currency}
              language={settings.language}
            />
          </main>
        )}

        {/* ================= TAB 4: SETTINGS ================= */}
        {activeTab === 'settings' && (
          <main className="tab-content">
            <div className="settings-simple-card">
              <h3>{isSi ? '⚙️ සැකසුම් සහ වාර්තා' : '⚙️ Settings & Backup'}</h3>
              
              <div className="settings-form">
                <div className="settings-field">
                  <label>{isSi ? 'මුදල් ඒකකය (Currency Symbol):' : 'Currency Symbol:'}</label>
                  <input
                    type="text"
                    value={settings.currency}
                    onChange={e => {
                      const newStg = { ...settings, currency: e.target.value };
                      setSettings(newStg);
                      saveUserData(transactions, newStg, loans);
                    }}
                    className="clean-input"
                  />
                </div>

                <div className="settings-field">
                  <label>{isSi ? 'භාෂාව (Language):' : 'Language:'}</label>
                  <select
                    value={settings.language || 'en'}
                    onChange={e => {
                      const newStg = { ...settings, language: e.target.value };
                      setSettings(newStg);
                      saveUserData(transactions, newStg, loans);
                    }}
                    className="clean-select"
                  >
                    <option value="en">English (Default)</option>
                    <option value="si">සිංහල (Sinhala)</option>
                  </select>
                </div>
              </div>

              {/* Privacy Blur Setting Toggle */}
              <div className="settings-toggle-card">
                <div className="settings-toggle-info">
                  {settings.privacyBlur !== false ? <EyeOff size={22} className="text-accent" /> : <Eye size={22} className="text-accent" />}
                  <div>
                    <h4>{isSi ? 'ශේෂය සඟවා තැබීම (Privacy Blur)' : 'Privacy Blur on Balances'}</h4>
                    <p>
                      {isSi
                        ? 'App එකට ඇතුල් වන විට ගිණුම් ශේෂයන් auto blur කර තබන්න (Eye icon එකෙන් බලාගත හැක)'
                        : 'Automatically blur balances on startup until you tap the Eye icon'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextBlur = settings.privacyBlur === false;
                    const newStg = { ...settings, privacyBlur: nextBlur };
                    setSettings(newStg);
                    saveUserData(transactions, newStg, loans, notes);
                  }}
                  className={`btn-toggle-pill ${settings.privacyBlur !== false ? 'is-on' : ''}`}
                >
                  {settings.privacyBlur !== false ? (isSi ? 'ON' : 'ON') : (isSi ? 'OFF' : 'OFF')}
                </button>
              </div>

              {/* 3-Day Auto-Backup Setting Toggle */}
              <div className="settings-toggle-card">
                <div className="settings-toggle-info">
                  <Download size={22} className="text-accent" />
                  <div>
                    <h4>{isSi ? 'දින 3කට වරක් Auto-Backup' : 'Auto-Backup (Every 3 Days)'}</h4>
                    <p>
                      {isSi
                        ? `දින 3කට වරක් ඔබගේ දත්ත ස්වයංක්‍රීයව save/download කරයි${lastAutoBackupAt ? ` • අවසන් Backup: ${new Date(lastAutoBackupAt).toLocaleDateString()}` : ''}`
                        : `Automatically saves & downloads a backup every 3 days${lastAutoBackupAt ? ` • Last: ${new Date(lastAutoBackupAt).toLocaleDateString()}` : ''}`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextAuto = settings.autoBackup3Days === false;
                    const newStg = { ...settings, autoBackup3Days: nextAuto };
                    setSettings(newStg);
                    saveUserData(transactions, newStg, loans, notes);
                  }}
                  className={`btn-toggle-pill ${settings.autoBackup3Days !== false ? 'is-on' : ''}`}
                >
                  {settings.autoBackup3Days !== false ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Check for App Updates */}
              <div className="settings-toggle-card">
                <div className="settings-toggle-info">
                  <RefreshCw size={22} className="text-accent" />
                  <div>
                    <h4>{isSi ? 'App Update පරීක්ෂා කරන්න' : 'App Updates'}</h4>
                    <p>
                      {isSi
                        ? 'අලුත්ම UniCash සංස්කරණය ඇත්දැයි පරීක්ෂා කරන්න'
                        : 'Check if a newer version of UniCash is available'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateAvailable ? applyAppUpdate() : checkForAppUpdate(true)}
                  className={`btn-toggle-pill ${updateAvailable ? 'is-on' : ''}`}
                >
                  {updateAvailable ? (isSi ? 'Update' : 'Update') : (isSi ? 'Check' : 'Check')}
                </button>
              </div>

              {/* Madz system Developer Info Card */}
              <div className="madz-system-card">
                <div className="madz-header">
                  <div className="madz-badge">⚡ Madz system</div>
                  <span className="madz-role">Creator & Administrator</span>
                </div>
                <p className="madz-bio">
                  {isSi
                    ? 'මෙම මෘදුකාංගය Madz system විසින් විශ්වවිද්‍යාල ශිෂ්‍ය වියදම් හා අයවැය කළමනාකරණය සඳහාම නිර්මාණය කරන ලද්දකි.'
                    : 'Created and engineered by Madz system for university student expense and cash tracking.'}
                </p>
                <div className="madz-contacts">
                  <a href="tel:0762547960" className="madz-contact-link">
                    <PhoneCall size={14} />
                    <span>0762547960 (Call)</span>
                  </a>
                  <a href="https://wa.me/94762547960" target="_blank" rel="noreferrer" className="madz-contact-link wa">
                    <MessageSquare size={14} />
                    <span>WhatsApp Support</span>
                  </a>
                </div>
              </div>

              {/* Link / Sync Old Account Data (for users who switched to Google Sign-In) */}
              <div className="admin-broadcast-card" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
                <div className="modal-title-row" style={{ marginBottom: 0 }}>
                  <div className="title-with-icon">
                    <RefreshCw size={18} className="text-accent" />
                    <h4 style={{ margin: 0 }}>{isSi ? '🔗 පරණ ගිණුමේ දත්ත Sync කරන්න' : '🔗 Sync Old Account Data'}</h4>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {isSi
                    ? 'ඔබ Google වලින් log වුණා නම්, පරණ Username & Password දීලා කලින් තිබුණු දත්ත මෙතනට ගන්න:'
                    : 'Switched to Google Sign-In? Enter your old Username & Password once to import your existing data:'}
                </p>
                <div className="admin-broadcast-row">
                  <input
                    type="text"
                    id="legacy-sync-user"
                    placeholder={isSi ? 'පරණ Username' : 'Old Username'}
                    className="clean-box-input"
                    style={{ flex: 1, minWidth: '130px' }}
                  />
                  <input
                    type="password"
                    id="legacy-sync-pass"
                    placeholder={isSi ? 'පරණ Password' : 'Old Password'}
                    className="clean-box-input"
                    style={{ flex: 1, minWidth: '130px' }}
                  />
                  <button
                    type="button"
                    className="btn-inapp-update"
                   onClick={async () => {
                      const u = document.getElementById('legacy-sync-user')?.value || '';
                      const p = document.getElementById('legacy-sync-pass')?.value || '';
                      const res = await linkLegacyAccountApi(u, p, currentUser?.id);
                      if (res.success && res.data) {
                        const dedupeByIdOrKey = (existingList, importedList, makeKey) => {
                          const seenIds = new Set(existingList.map(item => item?.id).filter(Boolean));
                          const seenKeys = new Set(existingList.map(makeKey));
                          const uniqueImported = (importedList || []).filter(item => {
                            if (!item) return false;
                            if (item.id && seenIds.has(item.id)) return false;
                            const key = makeKey(item);
                            if (seenKeys.has(key)) return false;
                            if (item.id) seenIds.add(item.id);
                            seenKeys.add(key);
                            return true;
                          });
                          return [...uniqueImported, ...existingList];
                        };

                        const mergedTx = dedupeByIdOrKey(
                          transactions,
                          res.data.transactions,
                          t => `${t.date || ''}|${t.type || ''}|${t.account || 'cash'}|${Number(t.amount || 0)}|${(t.note || '').trim().toLowerCase()}`
                        );
                        const mergedLoans = dedupeByIdOrKey(
                          loans,
                          res.data.loans,
                          l => `${l.date || ''}|${l.type || 'lent'}|${(l.friendName || '').trim().toLowerCase()}|${Number(l.amount || 0)}|${(l.note || '').trim().toLowerCase()}`
                        );
                        const mergedNotes = dedupeByIdOrKey(
                          notes,
                          res.data.notes,
                          n => `${(n.title || '').trim().toLowerCase()}|${(n.content || '').trim().toLowerCase()}|${n.dueDate || ''}`
                        );

                        setTransactions(mergedTx);
                        setLoans(mergedLoans);
                        setNotes(mergedNotes);
                        saveUserData(mergedTx, settings, mergedLoans, mergedNotes);
                        showToast(isSi ? '✅ පරණ දත්ත Duplicate නොවන ලෙස Sync විය!' : '✅ Old account data synced without duplicates!');
                      } else {
                        showToast(`⚠️ ${res.error || 'Sync failed'}`);
                      }
                    }}
                  >
                    {isSi ? 'Sync කරන්න' : 'Sync Data'}
                  </button>
                </div>
              </div>

              {/* Set Username & Password for Dual Login */}
              <div className="admin-broadcast-card" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
                <div className="modal-title-row" style={{ marginBottom: 0 }}>
                  <div className="title-with-icon">
                    <KeyRound size={18} className="text-accent" />
                    <h4 style={{ margin: 0 }}>{isSi ? '🔑 Username & Password සකසන්න' : '🔑 Set Username & Password'}</h4>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {isSi
                    ? 'Google ගිණුමට අමතරව Username & Password එකෙනුත් log වෙන්න මෙතනින් සකසන්න:'
                    : 'Set a Username & Password so you can also sign in without Google:'}
                </p>
                <div className="admin-broadcast-row">
                  <input
                    type="text"
                    id="set-dual-user"
                    defaultValue={currentUser?.username || ''}
                    placeholder={isSi ? 'Username (උදා: madz7561)' : 'Username (e.g. madz7561)'}
                    className="clean-box-input"
                    style={{ flex: 1, minWidth: '130px' }}
                  />
                  <input
                    type="password"
                    id="set-dual-pass"
                    placeholder={isSi ? 'Password' : 'Password'}
                    className="clean-box-input"
                    style={{ flex: 1, minWidth: '130px' }}
                  />
                  <button
                    type="button"
                    className="btn-inapp-update"
                    onClick={async () => {
                      const u = document.getElementById('set-dual-user')?.value || '';
                      const p = document.getElementById('set-dual-pass')?.value || '';
                      const res = await setUsernamePasswordApi(currentUser?.id, u, p);
                      if (res.success) {
                        const updatedUser = { ...currentUser, username: res.username };
                        setCurrentUser(updatedUser);
                        localStorage.setItem('unicash_active_user', JSON.stringify(updatedUser));
                        showToast(isSi ? '✅ Username & Password සුරකින ලදී!' : '✅ Username & Password saved!');
                      } else {
                        showToast(`⚠️ ${res.error || 'Failed to save'}`);
                      }
                    }}
                  >
                    {isSi ? 'සුරකින්න' : 'Save'}
                  </button>
                </div>
              </div>

              {/* Customer Feedback & Feature Requests */}
              <form className="admin-broadcast-card" style={{ marginTop: '0.85rem', marginBottom: 0 }} onSubmit={handleSendFeedback}>
                <div className="modal-title-row" style={{ marginBottom: 0 }}>
                  <div className="title-with-icon">
                    <MessageSquare size={18} className="text-accent" />
                    <h4 style={{ margin: 0 }}>{isSi ? '💬 අදහස් සහ නව යෝජනා (Feedback)' : '💬 Suggestions & Feature Requests'}</h4>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {isSi
                    ? 'App එකේ අලුතින් එකතු වෙන්න ඕන දේවල් හෝ ගැටළු Admin වෙත කෙලින්ම යවන්න:'
                    : 'Tell us what features or improvements you want next in UniCash:'}
                </p>
                <div className="admin-broadcast-row">
                  <select
                    value={feedbackType}
                    onChange={e => setFeedbackType(e.target.value)}
                    className="clean-select"
                    style={{ flex: 1, minWidth: '140px' }}
                  >
                    <option value="feature">💡 {isSi ? 'නව විශේෂාංගයක්' : 'Feature Request'}</option>
                    <option value="ui">✨ {isSi ? 'UI / Design වෙනසක්' : 'UI / Design'}</option>
                    <option value="bug">🐛 {isSi ? 'දෝෂයක් (Bug)' : 'Bug Report'}</option>
                    <option value="general">💬 {isSi ? 'වෙනත් අදහසක්' : 'General'}</option>
                  </select>
                  <input
                    type="text"
                    placeholder={isSi ? 'ඔබගේ අදහස මෙතන ලියන්න...' : 'Write your suggestion here...'}
                    value={feedbackMsg}
                    onChange={e => setFeedbackMsg(e.target.value)}
                    className="clean-box-input"
                    style={{ flex: 2, minWidth: '200px' }}
                    required
                  />
                  <button type="submit" disabled={feedbackSending} className="btn-inapp-update">
                    {feedbackSending ? '...' : (isSi ? 'යවන්න' : 'Send')}
                  </button>
                </div>
              </form>

              {/* Download / Install UniCash App */}
              <div className="iphone-setting-box">
                <div className="iphone-setting-info">
                  <Smartphone size={24} className="text-accent" />
                  <div>
                    <h4>{isSi ? '📲 UniCash App එක බාගත කරන්න' : '📲 Download UniCash App'}</h4>
                    <p>{isSi ? 'Android APK එක download කරන්න හෝ ඔබගේ Phone එකට App එක Install කරගන්න' : 'Download Android APK or install UniCash directly on Android & iPhone'}</p>
                  </div>
                </div>
                <div className="app-download-btns">
                  <button type="button" onClick={handleDownloadApk} className="btn-open-qr">
                    <Download size={14} />
                    <span>{isSi ? 'Android APK' : 'Download APK'}</span>
                  </button>
                  <button type="button" onClick={handleInstallWebApp} className="btn-open-qr">
                    <Smartphone size={14} />
                    <span>{isSi ? 'Install App (iOS/Android)' : 'Install App'}</span>
                  </button>
                </div>
              </div>

              {/* iPhone Connect section */}
              <div className="iphone-setting-box">
                <div className="iphone-setting-info">
                  <Smartphone size={24} className="text-accent" />
                  <div>
                    <h4>{isSi ? 'iPhone එකට සම්බන්ධ කරන්න' : 'Connect to iPhone'}</h4>
                    <p>{isSi ? 'ඔබගේ iPhone එකෙන් ඕනෑම වෙලාවක වියදම් බැලීමට සහ ඇතුළත් කිරීමට' : 'View and update your wallet live from your iPhone Safari'}</p>
                  </div>
                </div>
                <button onClick={() => setIsPhoneModalOpen(true)} className="btn-open-qr">
                  {isSi ? 'QR Code එක පෙන්වන්න' : 'Show QR Code'}
                </button>
              </div>

              {/* Account management */}
              <div className="account-mgmt-box">
                <div className="iphone-setting-info">
                  <User size={22} className="text-accent" />
                  <div>
                    <h4>{isSi ? 'ගිණුමෙන් ඉවත් වීම (Logout)' : 'Logout of Account'}</h4>
                    <p>{isSi ? `Logged in as @${currentUser.username}` : `Logged in as @${currentUser.username}`}</p>
                  </div>
                </div>
                <button onClick={handleLogout} className="btn-action-danger">
                  <LogOut size={15} />
                  <span>{isSi ? 'ඉවත් වන්න' : 'Logout'}</span>
                </button>
              </div>

              {/* Data & Backup */}
              <div className="settings-actions-group">
                <h4>{isSi ? 'දත්ත වාර්තා බාගත කිරීම (Reports & Backup)' : 'Reports & Backup'}</h4>
                <div className="buttons-row">
                  <button onClick={handleExportCSV} className="btn-action-outline">
                    <Download size={15} />
                    <span>Excel (CSV) {isSi ? 'බාගත කරන්න' : 'Download'}</span>
                  </button>
                  <button onClick={handleExportJSON} className="btn-action-outline">
                    <Download size={15} />
                    <span>JSON Backup {isSi ? 'බාගත කරන්න' : 'Download'}</span>
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(isSi ? 'මෙම ගිණුමේ සියලුම දත්ත මකා දැමීමට සහතිකද?' : 'Are you sure you want to clear your data?')) {
                        setTransactions([]);
                        setLoans([]);
                        setNotes([]);
                        saveUserData([], settings, [], []);
                      }
                    }}
                    className="btn-action-danger"
                  >
                    <Trash2 size={15} />
                    <span>{isSi ? 'ගිණුමේ දත්ත මකන්න' : 'Clear My Data'}</span>
                  </button>
                </div>
              </div>
            </div>
          </main>
        )}

        {/* ================= TAB 6: ADMIN CONTROL PANEL ================= */}
        {activeTab === 'admin' && isAdmin && (
          <main className="tab-content admin-tab-content modern-glass-theme">
            {/* Admin Broadcast Notification / Update Alert Card */}
            <form className="admin-broadcast-card" onSubmit={handleSendAdminNotification}>
              <div className="modal-title-row" style={{ marginBottom: 0 }}>
                <div className="title-with-icon">
                  <Bell size={18} className="text-accent" />
                  <h4 style={{ margin: 0 }}>{isSi ? '📢 සියලුම Users ලාට Notification / Update පණිවිඩයක් යවන්න' : '📢 Broadcast Notification / Update Alert'}</h4>
                </div>
              </div>
              <div className="admin-broadcast-row">
                <input
                  type="text"
                  placeholder={isSi ? 'මාතෘකාව (උදා: 🚀 නව Update v2.2)' : 'Title (e.g. 🚀 New Update v2.2)'}
                  value={adminNotifTitle}
                  onChange={e => setAdminNotifTitle(e.target.value)}
                  className="clean-box-input"
                  style={{ flex: 2, minWidth: '180px' }}
                  required
                />
                <select
                  value={adminNotifType}
                  onChange={e => setAdminNotifType(e.target.value)}
                  className="clean-select"
                  style={{ flex: 1, minWidth: '130px' }}
                >
                  <option value="update">🚀 Update Alert</option>
                  <option value="info">📢 Announcement</option>
                </select>
              </div>
              <div className="admin-broadcast-row">
                <input
                  type="text"
                  placeholder={isSi ? 'පණිවිඩය ලියන්න...' : 'Write notification message for all users...'}
                  value={adminNotifMsg}
                  onChange={e => setAdminNotifMsg(e.target.value)}
                  className="clean-box-input"
                  style={{ flex: 3, minWidth: '200px' }}
                  required
                />
                <button type="submit" disabled={adminNotifSending} className="btn-inapp-update">
                  {adminNotifSending ? '...' : (isSi ? '📢 යවන්න' : '📢 Send All')}
                </button>
              </div>
              {publicNotifications.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.25rem' }}>
                  {publicNotifications.slice(0, 3).map(n => (
                    <div key={n.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.03)', padding: '0.4rem 0.65rem', borderRadius: '0.6rem' }}>
                      <span>{n.type === 'update' ? '🚀' : '📢'} <strong>{n.title}</strong> — {n.message}</span>
                      <button type="button" onClick={() => handleDeleteAdminNotification(n.id)} className="btn-trash-min" title="Delete">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </form>

            {/* Admin View: Customer Feature Requests & Feedback */}
            <div className="admin-broadcast-card" style={{ marginTop: '0.75rem' }}>
              <div className="modal-title-row" style={{ marginBottom: '0.35rem' }}>
                <div className="title-with-icon">
                  <MessageSquare size={18} className="text-accent" />
                  <h4 style={{ margin: 0 }}>
                    {isSi
                      ? `💡 පාරිභෝගික අදහස් සහ ඉල්ලීම් (${customerFeedbackList.length})`
                      : `💡 Customer Feedback & Feature Requests (${customerFeedbackList.length})`}
                  </h4>
                </div>
              </div>
              {customerFeedbackList.length === 0 ? (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                  {isSi ? 'තවම පාරිභෝගිකයින්ගෙන් අදහස් ලැබී නැත.' : 'No customer suggestions submitted yet.'}
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {customerFeedbackList.map(fb => (
                    <div
                      key={fb.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '0.6rem',
                        fontSize: '0.8rem',
                        background: 'rgba(255,255,255,0.04)',
                        padding: '0.6rem 0.75rem',
                        borderRadius: '0.65rem',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, marginBottom: '0.15rem' }}>
                          {fb.title}{' '}
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                            • {fb.createdAt ? new Date(fb.createdAt).toLocaleDateString() : ''}
                          </span>
                        </div>
                        <div style={{ color: 'var(--text-muted)', lineHeight: 1.4 }}>{fb.message}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAdminNotification(fb.id)}
                        className="btn-trash-min"
                        title="Delete feedback"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Admin Customer Feedbacks Inbox */}
            {adminFeedbacks.length > 0 && (
              <div className="admin-broadcast-card">
                <div className="modal-title-row" style={{ marginBottom: 0 }}>
                  <div className="title-with-icon">
                    <MessageSquare size={18} className="text-accent" />
                    <h4 style={{ margin: 0 }}>
                      {isSi ? `💬 පරිශීලක අදහස් (${adminFeedbacks.length})` : `💬 Customer Feedback (${adminFeedbacks.length})`}
                    </h4>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '220px', overflowY: 'auto' }}>
                  {adminFeedbacks.map(fb => (
                    <div key={fb.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', fontSize: '0.78rem', background: 'rgba(255,255,255,0.04)', padding: '0.55rem 0.75rem', borderRadius: '0.75rem' }}>
                      <div>
                        <strong>@{fb.username}</strong> <span style={{ opacity: 0.7 }}>({fb.type})</span>: {fb.message}
                      </div>
                      <button type="button" onClick={() => handleDeleteFeedback(fb.id)} className="btn-trash-min" title="Delete">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Top Glass Header Bar */}
            <div className="glass-header-card">
              <div className="glass-header-top">
                <div className="glass-brand-block">
                  <div className="glass-icon-glow">
                    <Shield size={24} className="shield-glow-svg" />
                  </div>
                  <div>
                    <div className="glass-title-row">
                      <h3 className="glass-title">
                        {isSi ? 'පරිපාලන පාලක පුවරුව' : 'Admin Dashboard'}
                      </h3>
                      <span className="glass-ver-tag">V35 Elite</span>
                    </div>
                    <p className="glass-subtitle">
                      {isSi
                        ? 'පද්ධතියේ සාමාජිකයින්, මුදල් ශේෂයන් සහ ආරක්ෂාව මෙතැනින් කළමනාකරණය කරන්න'
                        : 'Real-time overview of members, capital balances & security access'}
                    </p>
                  </div>
                </div>

                <div className="glass-header-actions">
                  <button
                    type="button"
                    className="glass-btn-refresh"
                    onClick={loadAdminUsers}
                    disabled={adminLoading}
                  >
                    <RefreshCw size={15} className={adminLoading ? 'spin-icon' : ''} />
                    <span>{adminLoading ? (isSi ? 'පූරණය...' : 'Syncing...') : (isSi ? 'සජීවීව බලන්න' : 'Live Sync')}</span>
                  </button>
                </div>
              </div>

              {/* 4 Stats Cards matching modern V35 Dashboard with Glow & Trend */}
              <div className="glass-stats-grid">
                {/* 1. Total Members */}
                <div className="glass-stat-card card-glow-indigo">
                  <div className="glass-stat-top">
                    <span className="glass-stat-label">{isSi ? 'මුළු සාමාජිකයින්' : 'Total Members'}</span>
                    <div className="glass-stat-icon-wrap icon-indigo">
                      <Users size={18} />
                    </div>
                  </div>
                  <div className="glass-stat-main">
                    <h2 className="glass-stat-value">{adminUsers.length}</h2>
                    <div className="glass-stat-trend trend-up">
                      <ArrowUpRight size={15} />
                      <span>{adminUsers.length > 0 ? '+100%' : '0%'}</span>
                      <span className="trend-text">{isSi ? 'ලියාපදිංචි' : 'registered'}</span>
                    </div>
                  </div>
                </div>

                {/* 2. Active Accounts */}
                <div className="glass-stat-card card-glow-emerald">
                  <div className="glass-stat-top">
                    <span className="glass-stat-label">{isSi ? 'ක්‍රියාකාරී ගිණුම්' : 'Active Accounts'}</span>
                    <div className="glass-stat-icon-wrap icon-emerald">
                      <UserCheck size={18} />
                    </div>
                  </div>
                  <div className="glass-stat-main">
                    <h2 className="glass-stat-value text-emerald">
                      {adminUsers.filter(u => !u.isSuspended).length}
                    </h2>
                    <div className="glass-stat-trend trend-up text-emerald">
                      <ArrowUpRight size={15} />
                      <span>
                        {adminUsers.length > 0
                          ? Math.round((adminUsers.filter(u => !u.isSuspended).length / adminUsers.length) * 100)
                          : 100}%
                      </span>
                      <span className="trend-text">{isSi ? 'සක්‍රිය අනුපාතය' : 'active rate'}</span>
                    </div>
                  </div>
                </div>

                {/* 3. Total System Capital / Turnover */}
                <div className="glass-stat-card card-glow-violet">
                  <div className="glass-stat-top">
                    <span className="glass-stat-label">{isSi ? 'මුළු මුදල් සංචිතය' : 'System Capital'}</span>
                    <div className="glass-stat-icon-wrap icon-violet">
                      <Landmark size={18} />
                    </div>
                  </div>
                  <div className="glass-stat-main">
                    <h2 className="glass-stat-value">
                      {currency} {adminUsers.reduce((sum, u) => sum + (u.totalBalance || 0), 0).toLocaleString()}
                    </h2>
                    <div className="glass-stat-trend trend-up text-violet">
                      <ArrowUpRight size={15} />
                      <span>Cash + Bank</span>
                      <span className="trend-text">{isSi ? 'සමස්ත' : 'combined'}</span>
                    </div>
                  </div>
                </div>

                {/* 4. Total System Transactions */}
                <div className="glass-stat-card card-glow-amber">
                  <div className="glass-stat-top">
                    <span className="glass-stat-label">{isSi ? 'මුළු ගනුදෙනු' : 'System Activity'}</span>
                    <div className="glass-stat-icon-wrap icon-amber">
                      <Receipt size={18} />
                    </div>
                  </div>
                  <div className="glass-stat-main">
                    <h2 className="glass-stat-value">
                      {adminUsers.reduce((sum, u) => sum + (u.txCount || 0), 0)}
                    </h2>
                    <div className="glass-stat-trend trend-neutral">
                      <Sparkles size={14} />
                      <span>{adminUsers.reduce((sum, u) => sum + (u.loansCount || 0), 0)} {isSi ? 'ණය වාර්තා' : 'debts'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modern Search & Quick Filter Bar */}
              <div className="glass-filter-bar">
                <div className="glass-search-box">
                  <Search size={16} className="glass-search-icon" />
                  <input
                    type="text"
                    placeholder={isSi ? 'සාමාජික නම හෝ @username සෙවීම...' : 'Filter members by name or @username...'}
                    value={adminSearch}
                    onChange={e => setAdminSearch(e.target.value)}
                    className="glass-search-input"
                  />
                  {adminSearch && (
                    <button
                      type="button"
                      onClick={() => setAdminSearch('')}
                      className="glass-search-clear"
                    >
                      ✕
                    </button>
                  )}
                </div>
                <div className="glass-filter-badges">
                  <span className="glass-pill-badge active">
                    {isSi ? 'සියලු දෙනා' : 'All'} ({adminUsers.length})
                  </span>
                  <span className="glass-pill-badge">
                    {isSi ? 'සක්‍රිය' : 'Active'} ({adminUsers.filter(u => !u.isSuspended).length})
                  </span>
                  {adminUsers.filter(u => u.isSuspended).length > 0 && (
                    <span className="glass-pill-badge badge-danger">
                      {isSi ? 'අත්හිටුවූ' : 'Suspended'} ({adminUsers.filter(u => u.isSuspended).length})
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Users Glass Cards Grid */}
            <div className="admin-users-container">
              {adminLoading ? (
                <div className="glass-empty-panel">
                  <RefreshCw size={28} className="spin-icon text-indigo" />
                  <p>{isSi ? 'පරිශීලක තොරතුරු සජීවීව පූරණය වෙමින් පවතී...' : 'Loading member database in real-time...'}</p>
                </div>
              ) : adminUsers.length === 0 ? (
                <div className="glass-empty-panel">
                  <Users size={32} className="text-dim" />
                  <p>{isSi ? 'කිසිදු සාමාජිකයෙකු සොයාගත නොහැකි විය' : 'No users found in database'}</p>
                </div>
              ) : (
                <div className="glass-users-grid">
                  {adminUsers
                    .filter(u => {
                      if (!adminSearch.trim()) return true;
                      const q = adminSearch.toLowerCase();
                      return (
                        (u.name && u.name.toLowerCase().includes(q)) ||
                        (u.username && u.username.toLowerCase().includes(q))
                      );
                    })
                    .map(user => {
                      const isOwnerAdmin =
                        user.username?.toLowerCase() === 'madz7561' ||
                        user.username?.toLowerCase() === 'admin';

                      return (
                        <div
                          key={user.id}
                          className={`glass-user-card ${user.isSuspended ? 'is-suspended' : ''}`}
                        >
                          {/* Card Top: Identity & Tags */}
                          <div className="glass-user-card-head">
                            <div className="glass-user-identity">
                              <div className="glass-avatar-wrapper">
                                <span className="glass-avatar-char">{user.avatar || '🎓'}</span>
                                <span className={`glass-status-dot ${user.isSuspended ? 'status-suspended' : 'status-active'}`} />
                              </div>
                              <div className="glass-user-info">
                                <div className="glass-user-name-row">
                                  <strong className="glass-user-display-name">{user.name || 'Member'}</strong>
                                  {isOwnerAdmin && (
                                    <span className="glass-admin-tag">👑 Admin</span>
                                  )}
                                  {user.isSuspended && (
                                    <span className="glass-suspended-tag">🚫 Suspended</span>
                                  )}
                                </div>
                                <span className="glass-user-handle">@{user.username}</span>
                              </div>
                            </div>
                            <span className="glass-join-date">
                              {user.createdAt
                                ? new Date(user.createdAt).toLocaleDateString()
                                : 'Registered'}
                            </span>
                          </div>

                          {/* Financial Mini Stats with Glass Badges */}
                          <div className="glass-metrics-strip">
                            <div className="glass-metric-cell">
                              <span className="g-metric-lbl">{isSi ? '💵 අතේ මුදල්' : '💵 Cash'}</span>
                              <strong className={`g-metric-val ${(user.cashBalance || 0) < 0 ? 'text-danger' : ''}`}>
                                {currency} {(user.cashBalance || 0).toLocaleString()}
                              </strong>
                            </div>
                            <div className="glass-metric-cell">
                              <span className="g-metric-lbl">{isSi ? '🏦 බැංකුව' : '🏦 Bank'}</span>
                              <strong className={`g-metric-val ${(user.bankBalance || 0) < 0 ? 'text-danger' : ''}`}>
                                {currency} {(user.bankBalance || 0).toLocaleString()}
                              </strong>
                            </div>
                            <div className="glass-metric-cell">
                              <span className="g-metric-lbl">{isSi ? '📊 ගනුදෙනු' : '📊 Txs'}</span>
                              <strong className="g-metric-val">{user.txCount || 0}</strong>
                            </div>
                            <div className="glass-metric-cell">
                              <span className="g-metric-lbl">{isSi ? '🤝 ණය' : '🤝 Debts'}</span>
                              <strong className="g-metric-val">{user.loansCount || 0}</strong>
                            </div>
                          </div>

                          {/* Quick Admin Actions Row */}
                          <div className="glass-card-actions">
                            <button
                              type="button"
                              className="glass-action-btn btn-glass-pw"
                              onClick={() => {
                                setAdminResetModalUser(user);
                                setAdminNewPassword('');
                              }}
                              title="Reset Password"
                            >
                              <KeyRound size={13} />
                              <span>{isSi ? 'Password' : 'Password'}</span>
                            </button>

                            <button
                              type="button"
                              className="glass-action-btn btn-glass-activate"
                              onClick={async () => {
                                if (!confirm(isSi ? `@${user.username} ගේ duplicate data පමණක් ඉවත් කරන්නද?` : `Remove duplicate records only for @${user.username}?`)) return;
                                const userData = await fetchUserDataApi(user.id);
                                if (!userData) {
                                  showToast(isSi ? '❌ User දත්ත ලබාගත නොහැකි විය' : '❌ Could not load user data');
                                  return;
                                }

                                const dedupeList = (list, makeKey) => {
                                  const seenIds = new Set();
                                  const seenKeys = new Set();
                                  return (list || []).filter(item => {
                                    if (!item) return false;
                                    if (item.id && seenIds.has(item.id)) return false;
                                    const key = makeKey(item);
                                    if (seenKeys.has(key)) return false;
                                    if (item.id) seenIds.add(item.id);
                                    seenKeys.add(key);
                                    return true;
                                  });
                                };

                                const origTx = userData.transactions || [];
                                const origLoans = userData.loans || [];
                                const origNotes = userData.notes || [];

                                const cleanTx = dedupeList(
                                  origTx,
                                  t => `${t.date || ''}|${t.type || ''}|${t.account || 'cash'}|${Number(t.amount || 0)}|${(t.note || '').trim().toLowerCase()}`
                                );
                                const cleanLoans = dedupeList(
                                  origLoans,
                                  l => `${l.date || ''}|${l.type || 'lent'}|${(l.friendName || '').trim().toLowerCase()}|${Number(l.amount || 0)}|${(l.note || '').trim().toLowerCase()}`
                                );
                                const cleanNotes = dedupeList(
                                  origNotes,
                                  n => `${(n.title || '').trim().toLowerCase()}|${(n.content || '').trim().toLowerCase()}|${n.dueDate || ''}`
                                );

                                const removedTotal =
                                  (origTx.length - cleanTx.length) +
                                  (origLoans.length - cleanLoans.length) +
                                  (origNotes.length - cleanNotes.length);

                                const ok = await saveUserDataApi({
                                  id: user.id,
                                  transactions: cleanTx,
                                  settings: userData.settings || INITIAL_SETTINGS,
                                  loans: cleanLoans,
                                  notes: cleanNotes,
                                  lastUpdated: Date.now(),
                                });

                                if (ok) {
                                  showToast(
                                    isSi
                                      ? `✅ @${user.username} ගේ duplicate records ${removedTotal} ක් ඉවත් කරන ලදී!`
                                      : `✅ Removed ${removedTotal} duplicate record(s) for @${user.username}!`
                                  );
                                  loadAdminUsers();
                                } else {
                                  showToast(isSi ? '❌ Save කිරීමට නොහැකි විය' : '❌ Failed to save cleaned data');
                                }
                              }}
                              title="Clean duplicate records for this user only"
                            >
                              <RefreshCw size={13} />
                              <span>{isSi ? 'Clean Dupes' : 'Clean Dupes'}</span>
                            </button>

                            {!isOwnerAdmin && (
                              <button
                                type="button"
                                className={`glass-action-btn ${user.isSuspended ? 'btn-glass-activate' : 'btn-glass-suspend'}`}
                                onClick={async () => {
                                  const nextState = !user.isSuspended;
                                  const confirmMsg = nextState
                                    ? `Are you sure you want to suspend @${user.username}?`
                                    : `Are you sure you want to activate @${user.username}?`;
                                  if (confirm(confirmMsg)) {
                                    const ok = await toggleUserSuspensionAdminApi(user.id, nextState);
                                    if (ok) {
                                      showToast(nextState ? `User @${user.username} suspended` : `User @${user.username} activated`);
                                      setAdminUsers(prev =>
                                        prev.map(item =>
                                          item.id === user.id ? { ...item, isSuspended: nextState } : item
                                        )
                                      );
                                    } else {
                                      showToast('Failed to update user status');
                                    }
                                  }
                                }}
                              >
                                {user.isSuspended ? <UserCheck size={13} /> : <Ban size={13} />}
                                <span>{user.isSuspended ? (isSi ? 'Active' : 'Active') : (isSi ? 'Suspend' : 'Suspend')}</span>
                              </button>
                            )}

                            {!isOwnerAdmin && (
                              <button
                                type="button"
                                className="glass-action-btn btn-glass-delete"
                                onClick={async () => {
                                  if (confirm(`⚠️ PERMANENT DELETE WARNING: This will permanently delete user @${user.username} and all their transactions from Firebase. Proceed?`)) {
                                    const ok = await deleteUserAdminApi(user.id);
                                    if (ok) {
                                      showToast(`User @${user.username} deleted permanently`);
                                      setAdminUsers(prev => prev.filter(item => item.id !== user.id));
                                    } else {
                                      showToast('Failed to delete user');
                                    }
                                  }
                                }}
                                title="Delete User Account"
                              >
                                <Trash2 size={13} />
                                <span>{isSi ? 'Delete' : 'Delete'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </main>
        )}

        {/* Madz system Official Footer */}
        <footer className="madz-app-footer">
          <p>
            UniCash • Engineered by <strong>Madz system</strong> • Contact: <a href="tel:0762547960">0762547960</a>
          </p>
        </footer>

      </div>

      {/* ================= MODAL: RECORD LENT OR BORROWED MONEY ================= */}
      {loanModalOpen && (
        <div className="mini-modal-overlay" onClick={() => setLoanModalOpen(false)}>
          <div className="mini-modal-card loan-record-modal compact-debt-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-title-row">
              <div className="title-with-icon">
                <Users size={20} className="text-accent" />
                <h4>
                  {loanType === 'lent'
                    ? (isSi ? 'යාලුවාට ගෙවීම / ණය දීම' : 'Record Lent / Paid for Friend')
                    : (isSi ? 'යාලුවා මට ගෙවීම / ණය ගැනීම' : 'Record Borrowed / Friend Paid')}
                </h4>
              </div>
              <button onClick={() => setLoanModalOpen(false)} className="btn-modal-close">✕</button>
            </div>

            {/* Compact Segmented Mode Selector */}
            <div className="compact-debt-toggle">
              <button
                type="button"
                className={`compact-debt-btn ${loanType === 'lent' ? 'active-lent' : ''}`}
                onClick={() => {
                  setLoanType('lent');
                  if (loanPaymentSource === 'direct_bill') setLoanPaymentSource('cash');
                }}
              >
                <ArrowUpRight size={15} />
                <span>{isSi ? 'මම යාලුවාට ගෙව්වා' : 'I Paid for Friend (Lent)'}</span>
              </button>
              <button
                type="button"
                className={`compact-debt-btn ${loanType === 'borrowed' ? 'active-borrowed' : ''}`}
                onClick={() => {
                  setLoanType('borrowed');
                  setLoanPaymentSource('direct_bill');
                }}
              >
                <ArrowDownLeft size={15} />
                <span>{isSi ? 'යාලුවා මට ගෙව්වා' : 'Friend Paid Me (I Owe)'}</span>
              </button>
            </div>

            {/* Compact Quick Presets Bar */}
            <div className="compact-presets-bar">
              {loanType === 'lent' ? (
                <>
                  <button
                    type="button"
                    className="compact-preset-pill"
                    onClick={() => {
                      setLoanNote(isSi ? 'කැන්ටිමෙන් කෑම' : 'Canteen Lunch');
                      setLoanPaymentSource('cash');
                    }}
                  >
                    🍛 {isSi ? 'කැන්ටිම' : 'Canteen'}
                  </button>
                  <button
                    type="button"
                    className="compact-preset-pill"
                    onClick={() => {
                      setLoanNote(isSi ? 'ප්‍රින්ටවුට් / කොපි' : 'Printout / Copies');
                      setLoanPaymentSource('cash');
                    }}
                  >
                    📄 {isSi ? 'ප්‍රින්ට්' : 'Prints'}
                  </button>
                  <button
                    type="button"
                    className="compact-preset-pill"
                    onClick={() => {
                      setLoanNote(isSi ? 'අතට දුන් මුදල' : 'Cash Lent');
                      setLoanPaymentSource('cash');
                    }}
                  >
                    💵 {isSi ? 'අතට' : 'Cash'}
                  </button>
                  <button
                    type="button"
                    className="compact-preset-pill"
                    onClick={() => {
                      setLoanNote(isSi ? 'බස් ගාස්තු' : 'Bus Fare');
                      setLoanPaymentSource('cash');
                    }}
                  >
                    🚌 {isSi ? 'බස්' : 'Bus'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="compact-preset-pill highlight-canteen"
                    onClick={() => {
                      setLoanNote(isSi ? 'සල්ලි අමතක වෙලා කැන්ටිමට යාලුවා ගෙව්වා' : 'Friend paid Canteen');
                      setLoanPaymentSource('direct_bill');
                    }}
                  >
                    🍛 {isSi ? 'කැන්ටිමට යාලුවා ගෙව්වා' : 'Canteen Bill'}
                  </button>
                  <button
                    type="button"
                    className="compact-preset-pill"
                    onClick={() => {
                      setLoanNote(isSi ? 'අතට මුදල් ගත්තා' : 'Cash Borrowed');
                      setLoanPaymentSource('cash');
                    }}
                  >
                    💵 {isSi ? 'අතට මුදල්' : 'Cash'}
                  </button>
                  <button
                    type="button"
                    className="compact-preset-pill"
                    onClick={() => {
                      setLoanNote(isSi ? 'බස් එකට යාලුවා ගෙව්වා' : 'Bus Fare');
                      setLoanPaymentSource('direct_bill');
                    }}
                  >
                    🚌 {isSi ? 'බස් ගාස්තු' : 'Bus'}
                  </button>
                </>
              )}
            </div>

            <form onSubmit={handleAddLoanSubmit} className="compact-loan-form">
              {/* 2 Columns: Friend Name + Amount */}
              <div className="form-grid-2col">
                <div className="form-field">
                  <label>{isSi ? 'යාලුවාගේ නම *' : "Friend's Name *"}</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="e.g. Kasun"
                    value={loanFriendName}
                    onChange={e => setLoanFriendName(e.target.value)}
                    className="clean-input clean-box-input"
                  />
                </div>

                <div className="form-field">
                  <label>{isSi ? 'මුදල *' : 'Amount *'}</label>
                  <div className="input-group">
                    <span className="input-prefix">{currency}</span>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="e.g. 350"
                      value={loanAmount}
                      onChange={e => setLoanAmount(e.target.value)}
                      className="clean-input font-large"
                    />
                  </div>
                </div>
              </div>

              {/* Reason / Note */}
              <div className="form-field">
                <label>{isSi ? 'හේතුව / මොනවටද? (විකල්ප)' : 'Reason / Note (Optional)'}</label>
                <input
                  type="text"
                  placeholder={
                    loanType === 'lent'
                      ? 'e.g. Canteen lunch, prints...'
                      : 'e.g. Canteen meal, forgot wallet...'
                  }
                  value={loanNote}
                  onChange={e => setLoanNote(e.target.value)}
                  className="clean-input clean-box-input"
                />
              </div>

              {/* Payment Account / Cash Source */}
              <div className="form-field compact-source-field">
                <label className="source-label">
                  {loanType === 'lent'
                    ? (isSi ? 'මුදල් ගෙවූ ගිණුම:' : 'Paid from:')
                    : (isSi ? 'මුදල් ගනුදෙනුව සිදුවූ ආකාරය:' : 'How paid / received:')}
                </label>

                {loanType === 'lent' ? (
                  <div className="compact-source-row">
                    <button
                      type="button"
                      className={`compact-src-pill ${loanPaymentSource === 'cash' ? 'active-src' : ''}`}
                      onClick={() => setLoanPaymentSource('cash')}
                    >
                      <Banknote size={14} />
                      <span>{isSi ? '💵 අතේ මුදලින්' : '💵 Cash'}</span>
                    </button>
                    <button
                      type="button"
                      className={`compact-src-pill ${loanPaymentSource === 'bank' ? 'active-src' : ''}`}
                      onClick={() => setLoanPaymentSource('bank')}
                    >
                      <Landmark size={14} />
                      <span>{isSi ? '🏦 බැංකුවෙන්' : '🏦 Bank'}</span>
                    </button>
                    <button
                      type="button"
                      className={`compact-src-pill ${loanPaymentSource === 'none' ? 'active-src' : ''}`}
                      onClick={() => setLoanPaymentSource('none')}
                    >
                      <span>{isSi ? '🚫 සටහනක් පමණි' : '🚫 Record Only'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="compact-source-row">
                    <button
                      type="button"
                      className={`compact-src-pill highlight-direct ${loanPaymentSource === 'direct_bill' ? 'active-src-borrowed' : ''}`}
                      onClick={() => setLoanPaymentSource('direct_bill')}
                      title="Friend paid canteen counter directly. No fake cash added to your wallet."
                    >
                      <Receipt size={14} />
                      <span>{isSi ? '🍛 Direct Bill (කැන්ටිමට)' : '🍛 Direct Bill'}</span>
                    </button>
                    <button
                      type="button"
                      className={`compact-src-pill ${loanPaymentSource === 'cash' ? 'active-src-borrowed' : ''}`}
                      onClick={() => setLoanPaymentSource('cash')}
                    >
                      <Banknote size={14} />
                      <span>{isSi ? '💵 අතට ගත්තා' : '💵 Cash in Hand'}</span>
                    </button>
                    <button
                      type="button"
                      className={`compact-src-pill ${loanPaymentSource === 'bank' ? 'active-src-borrowed' : ''}`}
                      onClick={() => setLoanPaymentSource('bank')}
                    >
                      <Landmark size={14} />
                      <span>{isSi ? '🏦 බැංකුවට' : '🏦 Bank'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* 2 Columns: Phone + Date */}
              <div className="form-grid-2col">
                <div className="form-field">
                  <label>{isSi ? 'දුරකථනය (WhatsApp)' : 'Phone (Optional)'}</label>
                  <input
                    type="text"
                    placeholder="077xxxxxxx"
                    value={loanPhone}
                    onChange={e => setLoanPhone(e.target.value)}
                    className="clean-input clean-box-input"
                  />
                </div>

                <div className="form-field">
                  <label>{isSi ? 'දිනය' : 'Date'}</label>
                  <input
                    type="date"
                    value={loanDate}
                    onChange={e => setLoanDate(e.target.value)}
                    className="clean-input clean-box-input"
                  />
                </div>
              </div>

              <div className="modal-actions-row compact-actions-row">
                <button
                  type="button"
                  onClick={() => setLoanModalOpen(false)}
                  className="btn-modal-cancel"
                >
                  {isSi ? 'අවලංගුයි' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className={`btn-modal-confirm ${loanType === 'borrowed' ? 'btn-borrow-confirm' : ''}`}
                >
                  {loanType === 'lent'
                    ? (isSi ? 'සටහන් කරන්න' : 'Save Record')
                    : (isSi ? 'ණය සටහන් කරන්න' : 'Save Record')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= NOTIFICATIONS MODAL (ADMIN ALERTS & UPDATES) ================= */}
      {isNotifOpen && (
        <div className="mini-modal-overlay" onClick={() => setIsNotifOpen(false)}>
          <div className="mini-modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-title-row">
              <div className="title-with-icon">
                <Bell size={20} className="text-accent" />
                <h4>{isSi ? '🔔 දැනුම්දීම් සහ Updates' : '🔔 Notifications & Updates'}</h4>
              </div>
              <button onClick={() => setIsNotifOpen(false)} className="btn-modal-close">✕</button>
            </div>

            <div className="notif-list-stack">
              {updateAvailable && (
                <div className="notif-item-card is-update">
                  <div className="notif-item-head">
                    <span className="notif-item-title">🚀 {isSi ? 'අලුත් App Update එකක් ඇත!' : 'New App Update Available!'}</span>
                    <button type="button" onClick={applyAppUpdate} className="btn-inapp-update">
                      {isSi ? 'Update කරන්න' : 'Update Now'}
                    </button>
                  </div>
                  <div className="notif-item-body">
                    {isSi ? 'නවතම විශේෂාංග ලබාගැනීමට Update button එක ඔබන්න.' : 'Tap Update Now to load the latest version of UniCash.'}
                  </div>
                </div>
              )}

              {publicNotifications.length === 0 && !updateAvailable ? (
                <div className="empty-simple">
                  <p>{isSi ? 'දැනට අලුත් දැනුම්දීම් කිසිවක් නැත' : 'No notifications yet'}</p>
                </div>
              ) : (
                publicNotifications.map(n => (
                  <div key={n.id} className={`notif-item-card ${n.type === 'update' ? 'is-update' : ''}`}>
                    <div className="notif-item-head">
                      <span className="notif-item-title">
                        {n.type === 'update' ? '🚀 ' : '📢 '}{n.title}
                      </span>
                      <span className="notif-item-date">
                        {n.createdAt ? new Date(n.createdAt).toLocaleDateString() : ''}
                      </span>
                    </div>
                    <div className="notif-item-body">{n.message}</div>
                  </div>
                ))
              )}
            </div>

            <div className="modal-actions-row" style={{ marginTop: '0.85rem' }}>
              <button onClick={() => setIsNotifOpen(false)} className="btn-modal-confirm">
                {isSi ? 'වසන්න' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= PHONE WIDGET & APP SETUP MODAL (ANDROID & IOS) ================= */}
      {isPhoneModalOpen && (
        <div className="mini-modal-overlay" onClick={() => setIsPhoneModalOpen(false)}>
          <div className="mini-modal-card iphone-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-title-row">
              <div className="title-with-icon">
                <Smartphone size={22} className="text-accent" />
                <h4>{isSi ? 'Phone Widget & App (Android / iOS)' : 'Phone Widget & App Setup'}</h4>
              </div>
              <button onClick={() => setIsPhoneModalOpen(false)} className="btn-modal-close">✕</button>
            </div>

            <p className="modal-help">
              {isSi
                ? 'ඔබගේ Android හෝ iPhone Home Screen එකට ඉක්මන් වියදම් (Quick Expense) Widget එකක් ලෙස මෙය එකතු කරගන්න:'
                : 'Add UniCash as a 1-Tap Quick Expense Widget on your Android or iPhone Home Screen:'}
            </p>

            {/* Quick Widget Direct URL */}
            <div className="link-section-title">
              ⚡ {isSi ? 'Quick Expense Widget Link එක:' : 'Quick Expense Widget URL:'}
            </div>
            <div className="direct-link-box highlight-online">
              <span className="link-text">{onlineUrl}/?quick=1</span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`${onlineUrl}/?quick=1`);
                  setCopiedWidgetUrl(true);
                  setTimeout(() => setCopiedWidgetUrl(false), 2000);
                }}
                className="btn-copy-link"
              >
                {copiedWidgetUrl ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedWidgetUrl ? (isSi ? 'පිටපත් විය' : 'Copied') : (isSi ? 'Copy' : 'Copy')}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsPhoneModalOpen(false);
                setIsQuickWidgetOpen(true);
              }}
              className="btn-test-widget"
            >
              ⚡ {isSi ? 'දැන්ම Quick Widget එක පරීක්ෂා කරන්න' : 'Open Quick Expense Widget Now'}
            </button>

            {/* Platform Switcher: iOS vs Android */}
            <div className="widget-platform-tabs">
              <button
                type="button"
                className={`widget-platform-btn ${widgetGuidePlatform === 'ios' ? 'active' : ''}`}
                onClick={() => setWidgetGuidePlatform('ios')}
              >
                🍎 iPhone (iOS)
              </button>
              <button
                type="button"
                className={`widget-platform-btn ${widgetGuidePlatform === 'android' ? 'active' : ''}`}
                onClick={() => setWidgetGuidePlatform('android')}
              >
                🤖 Android
              </button>
            </div>

            {widgetGuidePlatform === 'ios' ? (
              <div className="ios-instructions-box">
                <h5>{isSi ? '🍎 iPhone Home / Lock Screen Widget සාදන ආකාරය:' : '🍎 Add iOS Home / Lock Screen Widget:'}</h5>
                <ol className="ios-steps-list">
                  <li>
                    {isSi ? 'iPhone එකේ ' : 'Open the '} <strong>Shortcuts</strong> {isSi ? 'App එක open කරන්න → (+) ඔබන්න.' : 'app → Tap (+).'}
                  </li>
                  <li>
                    <strong>"Open URLs"</strong> {isSi ? 'තෝරා ඉහත Quick Widget Link එක paste කරන්න.' : 'action → Paste the Quick Widget URL above.'}
                  </li>
                  <li>
                    {isSi ? 'Home Screen හෝ Lock Screen long-press කර ' : 'Long-press Home/Lock Screen → Add Widget → '} <strong>Shortcuts</strong> {isSi ? 'Widget එක දාගන්න!' : 'widget!'}
                  </li>
                  <li>
                    {isSi ? 'නැතිනම් Safari හි Share → ' : 'Or in Safari: Share → '} <strong>"Add to Home Screen"</strong> {isSi ? 'මගින් 1-Tap Icon එකක් දාගන්න.' : 'for a 1-tap Quick Add icon.'}
                  </li>
                </ol>
              </div>
            ) : (
              <div className="ios-instructions-box">
                <h5>{isSi ? '🤖 Android Widget & Shortcuts සාදන ආකාරය:' : '🤖 Add Android Home Screen Widget & Shortcuts:'}</h5>
                <ol className="ios-steps-list">
                  <li>
                    {isSi ? 'Chrome එකෙන් ඉහත Quick Widget Link එක open කරන්න.' : 'Open the Quick Widget URL above in Chrome.'}
                  </li>
                  <li>
                    {isSi ? 'දකුණු උඩ ඇති ⋮ Menu → ' : 'Tap ⋮ Menu → '} <strong>"Add to Home screen"</strong> {isSi ? 'තෝරා "Quick Expense" ලෙස Save කරන්න.' : '→ Save as "Quick Expense" widget icon.'}
                  </li>
                  <li>
                    {isSi ? 'සම්පූර්ණ App එක Install කළ පසු, Icon එක Long-Press කර ' : 'When full app is installed, long-press the UniCash icon for '} <strong>Quick Add / Lunch / Breakfast / Bus</strong> {isSi ? 'shortcuts ගන්න පුළුවන්!' : 'shortcuts!'}
                  </li>
                </ol>
              </div>
            )}

            {/* Full App QR & Link */}
            <div className="qr-container" style={{ marginTop: '0.75rem' }}>
              <img
                src={qrCodeUrl}
                alt="QR Code"
                className="qr-img"
              />
              <span className="qr-caption">
                📷 {isSi ? 'Phone Camera එකෙන් Scan කරන්න' : 'Scan with Phone Camera'}
              </span>
            </div>

            <div className="direct-link-box subtle-local">
              <span className="link-text-subtle">Full App: {onlineUrl}</span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(onlineUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="btn-copy-link"
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>

            <div className="modal-actions-row">
              <button onClick={() => setIsPhoneModalOpen(false)} className="btn-modal-confirm">
                {isSi ? 'හරි, තේරුණා' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= QUICK EXPENSE WIDGET OVERLAY (?quick=1) ================= */}
      {isQuickWidgetOpen && (
        <div className="quick-widget-overlay">
          <form className="quick-widget-card" onSubmit={handleQuickWidgetSave}>
            <div className="quick-widget-header">
              <div className="quick-widget-brand">
                <img src="/app-icon.png" alt="UniCash" />
                <div>
                  <div className="quick-widget-title">⚡ {isSi ? 'ඉක්මන් වියදම් Widget' : 'Quick Expense'}</div>
                  <div className="quick-widget-sub">@{currentUser.username} • {todayStr}</div>
                </div>
              </div>
              <button type="button" onClick={closeQuickWidget} className="btn-modal-close" title="Open Full App">
                ✕
              </button>
            </div>

            {quickWidgetSavedMsg && (
              <div className="quick-widget-saved-banner">{quickWidgetSavedMsg}</div>
            )}

            {/* Amount Input */}
            <div className="quick-widget-amount-wrap">
              <span className="quick-widget-currency">{currency}</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="1"
                autoFocus
                placeholder="0"
                value={quickWidgetAmount}
                onChange={e => setQuickWidgetAmount(e.target.value)}
                className="quick-widget-amount-input"
                required
              />
            </div>

            {/* Quick Amount Chips */}
            <div className="quick-widget-amount-chips">
              {[50, 100, 150, 200, 300, 500, 1000].map(val => (
                <button
                  key={val}
                  type="button"
                  className="quick-amt-chip"
                  onClick={() => setQuickWidgetAmount(String(val))}
                >
                  {val}
                </button>
              ))}
            </div>

            {/* 1-Tap Category Grid */}
            <div className="quick-widget-cat-grid">
              {[
                { id: 'breakfast', badge: '🍳', en: 'Breakfast', si: 'උදෑසන' },
                { id: 'lunch', badge: '🍛', en: 'Lunch', si: 'දවල්' },
                { id: 'dinner', badge: '🌙', en: 'Dinner', si: 'රාත්‍රී' },
                { id: 'transport', badge: '🚌', en: 'Bus', si: 'බස්' },
                { id: 'entertainment', badge: '☕', en: 'Tea', si: 'තේ' },
                { id: 'food', badge: '🍔', en: 'Snack', si: 'කෑම' },
                { id: 'reload', badge: '📱', en: 'Reload', si: 'රිලෝඩ්' },
                { id: 'other', badge: '💡', en: 'Other', si: 'වෙනත්' },
              ].map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setQuickWidgetCategory(c.id);
                    if (c.id === 'reload') setQuickWidgetAccount('bank');
                  }}
                  className={`quick-cat-btn ${quickWidgetCategory === c.id ? 'active' : ''}`}
                >
                  <span className="quick-cat-emoji">{c.badge}</span>
                  <span>{isSi ? c.si : c.en}</span>
                </button>
              ))}
            </div>

            {/* Cash vs Bank */}
            <div className="quick-widget-row">
              <button
                type="button"
                onClick={() => setQuickWidgetAccount('cash')}
                className={`quick-acc-pill ${quickWidgetAccount === 'cash' ? 'active-cash' : ''}`}
              >
                💵 {isSi ? 'අතේ මුදල් (Cash)' : 'Cash in Hand'}
              </button>
              <button
                type="button"
                onClick={() => setQuickWidgetAccount('bank')}
                className={`quick-acc-pill ${quickWidgetAccount === 'bank' ? 'active-bank' : ''}`}
              >
                🏦 {isSi ? 'බැංකු (Bank)' : 'Bank'}
              </button>
            </div>

            {/* Optional Note */}
            <input
              type="text"
              placeholder={isSi ? 'විස්තරයක් (අවශ්‍ය නම් පමණි)...' : 'Note (optional)...'}
              value={quickWidgetNote}
              onChange={e => setQuickWidgetNote(e.target.value)}
              className="quick-widget-note"
            />

            <button type="submit" className="quick-widget-save-btn">
              ⚡ {isSi ? 'වියදම සුරකින්න (Save)' : 'Save Expense'}
            </button>

            <button
              type="button"
              onClick={closeQuickWidget}
              className="btn-modal-close"
              style={{ width: '100%', padding: '0.45rem', borderRadius: '0.75rem', fontSize: '0.78rem' }}
            >
              {isSi ? 'සම්පූර්ණ App එකට යන්න →' : 'Open Full App →'}
            </button>
          </form>
        </div>
      )}

      {/* Category Limits Configuration Modal */}
      {isCatLimitModalOpen && (
        <div className="modal-overlay" onClick={() => setIsCatLimitModalOpen(false)}>
          <div className="modal-card cat-limits-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>{isSi ? 'කාණ්ඩ අනුව වියදම් සීමා' : 'Category Spending Budgets'}</h3>
                <p className="modal-subtitle">
                  {isSi
                    ? 'එක් එක් කාණ්ඩය (Breakfast, Lunch, Reload...) සඳහා උපරිම දෛනික සීමා සකසන්න'
                    : 'Set custom daily spending caps per category to track limits'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCatLimitModalOpen(false)}
                className="btn-modal-close"
              >
                ✕
              </button>
            </div>

            <div className="cat-limits-grid">
              {[
                'breakfast',
                'lunch',
                'dinner',
                'reload',
                'transport',
                'food',
                'academic',
                'entertainment',
                'boarding',
              ].map(catId => {
                const cat = CATEGORIES[catId] || CATEGORIES.other;
                const currentLimit = categoryLimits[catId] || '';
                const todaySpentInCat = todayCategorySpent[catId] || 0;
                const isOver = currentLimit > 0 && todaySpentInCat >= currentLimit;

                return (
                  <div key={catId} className={`cat-limit-row ${isOver ? 'is-cat-over' : ''}`}>
                    <div className="cat-limit-meta">
                      <span className="cat-limit-badge">{cat.badge}</span>
                      <div className="cat-limit-names">
                        <strong>{isSi ? cat.nameSi : cat.nameEn}</strong>
                        <span className="cat-today-spent">
                          {isSi ? 'අද වියදම:' : 'Today:'} {currency} {todaySpentInCat.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="cat-limit-input-wrap">
                      <span className="cat-prefix">{currency}</span>
                      <input
                        type="number"
                        placeholder={isSi ? 'සීමාවක් නැත' : 'No limit'}
                        value={currentLimit}
                        onChange={e => {
                          const val = e.target.value;
                          setCategoryLimits(prev => {
                            const updated = { ...prev };
                            if (!val || Number(val) <= 0) {
                              delete updated[catId];
                            } else {
                              updated[catId] = Number(val);
                            }
                            try {
                              localStorage.setItem('unicash_category_limits', JSON.stringify(updated));
                            } catch {}
                            return updated;
                          });
                        }}
                        className="cat-limit-input"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="modal-actions-row">
              <button
                type="button"
                onClick={() => {
                  setCategoryLimits({});
                  try {
                    localStorage.removeItem('unicash_category_limits');
                  } catch {}
                  showToast(isSi ? 'සියලුම කාණ්ඩ සීමා ඉවත් කරන ලදී' : 'All category limits cleared');
                }}
                className="btn-modal-cancel"
              >
                {isSi ? 'සියල්ල ඉවත් කරන්න' : 'Clear All'}
              </button>
              <button
                type="button"
                onClick={() => setIsCatLimitModalOpen(false)}
                className="btn-modal-confirm"
              >
                {isSi ? 'තහවුරු කරන්න' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Reset Password Modal */}
      {adminResetModalUser && (
        <div className="modal-overlay" onClick={() => !adminResetting && setAdminResetModalUser(null)}>
          <div className="modal-card admin-pw-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-header-icon-title">
                <KeyRound size={22} className="text-accent" />
                <div>
                  <h3>{isSi ? 'මුරපදය නැවත සැකසීම (Reset Password)' : 'Reset User Password'}</h3>
                  <p className="modal-subtitle">
                    User: <strong>{adminResetModalUser.name}</strong> (@{adminResetModalUser.username})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !adminResetting && setAdminResetModalUser(null)}
                className="btn-modal-close"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!adminNewPassword.trim() || adminNewPassword.trim().length < 4) {
                  showToast('Password must be at least 4 characters');
                  return;
                }
                setAdminResetting(true);
                const res = await resetUserPasswordAdminApi(adminResetModalUser.id, adminNewPassword.trim());
                setAdminResetting(false);
                if (res.success) {
                  showToast(`Password successfully updated for @${adminResetModalUser.username}`);
                  setAdminResetModalUser(null);
                  setAdminNewPassword('');
                } else {
                  showToast('Failed to reset password: ' + (res.error || ''));
                }
              }}
              className="admin-pw-form"
            >
              <div className="form-field">
                <label>{isSi ? 'නව මුරපදය (New Password):' : 'Enter New Password:'}</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder={isSi ? 'අලුත් password එක මෙතන ලියන්න' : 'Enter new password for user'}
                  value={adminNewPassword}
                  onChange={e => setAdminNewPassword(e.target.value)}
                  className="clean-input clean-box-input"
                />
                <span className="input-hint-subtle">
                  {isSi
                    ? 'මෙම මුරපදය මඟින් පරිශීලකයාට ක්ෂණිකව Log in විය හැක.'
                    : 'The user will be able to log in immediately using this new password.'}
                </span>
              </div>

              <div className="modal-actions-row">
                <button
                  type="button"
                  disabled={adminResetting}
                  onClick={() => setAdminResetModalUser(null)}
                  className="btn-modal-cancel"
                >
                  {isSi ? 'අවලංගු කරන්න' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={adminResetting}
                  className="btn-modal-confirm"
                >
                  {adminResetting ? (isSi ? 'සුරැකෙමින්...' : 'Updating...') : (isSi ? 'මුරපදය සුරකින්න' : 'Save New Password')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= CUSTOMER FEEDBACK & FEATURE REQUEST MODAL ================= */}
      {feedbackModalOpen && (
        <div className="mini-modal-overlay" onClick={() => !feedbackSending && setFeedbackModalOpen(false)}>
          <div className="mini-modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-title-row">
              <div className="title-with-icon">
                <Sparkles size={20} className="text-accent" />
                <h4>{isSi ? '💡 ඔබගේ අදහස් / අලුත් ඉල්ලීම්' : '💡 Share Your Ideas & Feedback'}</h4>
              </div>
              <button
                type="button"
                onClick={() => !feedbackSending && setFeedbackModalOpen(false)}
                className="btn-modal-close"
              >
                ✕
              </button>
            </div>

            <p className="modal-help">
              {isSi
                ? 'UniCash App එක තවත් දියුණු කිරීමට ඔබ කැමති අලුත් විශේෂාංග හෝ වෙනස්කම් පහතින් ලියා එවන්න:'
                : 'Let us know what features, improvements, or changes you would like us to add next:'}
            </p>

            <form onSubmit={handleSendCustomerFeedback} className="compact-loan-form">
              <div className="form-field">
                <label>{isSi ? 'වර්ගය (Category):' : 'Feedback Type:'}</label>
                <select
                  value={feedbackCategory}
                  onChange={e => setFeedbackCategory(e.target.value)}
                  className="clean-select"
                >
                  <option value="feature">✨ {isSi ? 'අලුත් පහසුකමක් (New Feature)' : 'New Feature Request'}</option>
                  <option value="improvement">⚡ {isSi ? 'වෙනස්කමක් / දියුණු කිරීමක් (Improvement)' : 'App Improvement'}</option>
                  <option value="bug">🐞 {isSi ? 'දෝෂයක් වාර්තා කිරීම (Bug / Issue)' : 'Report an Issue'}</option>
                </select>
              </div>

              <div className="form-field">
                <label>{isSi ? 'ඔබගේ අදහස විස්තර කරන්න *:' : 'Your Suggestion / Details *:'}</label>
                <textarea
                  required
                  autoFocus
                  rows={4}
                  placeholder={
                    isSi
                      ? 'උදා: මාසික Budget report එකක් PDF විදිහට ගන්න පුළුවන් නම් හොඳයි...'
                      : 'e.g. It would be great to have a monthly PDF summary or savings goal tracker...'
                  }
                  value={feedbackText}
                  onChange={e => setFeedbackText(e.target.value)}
                  className="clean-input clean-box-input note-textarea"
                />
              </div>

              <div className="modal-actions-row">
                <button
                  type="button"
                  disabled={feedbackSending}
                  onClick={() => setFeedbackModalOpen(false)}
                  className="btn-modal-cancel"
                >
                  {isSi ? 'අවලංගුයි' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={feedbackSending}
                  className="btn-modal-confirm"
                >
                  <Send size={14} style={{ marginRight: '5px', verticalAlign: 'middle' }} />
                  <span>{feedbackSending ? (isSi ? 'යවමින්...' : 'Sending...') : (isSi ? 'අදහස යවන්න' : 'Submit Feedback')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toastMsg && (
        <div className="unicash-toast">
          <Sparkles size={15} />
          <span>{toastMsg}</span>
        </div>
      )}

    </div>
  );
}
