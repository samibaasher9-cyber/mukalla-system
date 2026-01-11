// --- 1. الإعدادات العامة ورابط السكريبت ---
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzZLLcIJcvjEvJQjiwyRAg0x14WSaKc1fuSKSwDMo7pSKO9oBnE-cIWFCny8lFdRSor/exec"; 
let allRecords = [];

// تسجيل نظام الأوفلاين (PWA)
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js');
}

// --- 2. نظام التنقل بين الصفحات (Tabs) ---
// تأكد أن هذه الدالة موجودة ولا يتم تكرارها
function showTab(tabId) {
    // إخفاء جميع الصفحات
    const tabs = document.querySelectorAll('.tab-content');
    tabs.forEach(tab => {
        tab.classList.remove('active');
        tab.style.display = 'none'; // زيادة تأكيد للإخفاء
    });

    // إظهار الصفحة المطلوبة
    const activeTab = document.getElementById(tabId);
    if (activeTab) {
        activeTab.classList.add('active');
        activeTab.style.display = 'block';
    } else {
        console.error("الصفحة غير موجودة: " + tabId);
    }
}

// --- 3. إدارة البيانات والمزامنة ---

// جلب البيانات عند تشغيل التطبيق لأول مرة
async function initApp() {
    updateStatus(navigator.onLine);
    
    if (navigator.onLine) {
        try {
            const res = await fetch(SCRIPT_URL + "?action=read");
            allRecords = await res.json();
            // حفظ نسخة محلياً للعمل أوفلاين لاحقاً
            localStorage.setItem('cached_records', JSON.stringify(allRecords));
        } catch (e) {
            console.log("خطأ في جلب البيانات، سيتم استخدام الذاكرة المحلية");
            allRecords = JSON.parse(localStorage.getItem('cached_records') || '[]');
        }
    } else {
        allRecords = JSON.parse(localStorage.getItem('cached_records') || '[]');
    }
    renderAdminTable();
}

// دالة حفظ عملية جديدة
document.getElementById('transactionForm')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const record = {
        id: "REC-" + new Date().getTime(), // معرف فريد
        phone: document.getElementById('phone').value,
        customer_name: document.getElementById('displayName')?.textContent || "عميل",
        operation_type: document.getElementById('operationType').value,
        total_amount: parseFloat(document.getElementById('totalAmount').value) || 0,
        transaction_date: new Date().toISOString()
    };

    // إضافة السجل للقائمة فوراً (ليظهر للمستخدم)
    allRecords.unshift(record); 
    renderAdminTable();
    
    // حفظ في قائمة الانتظار (Offline Queue)
    let offlineQueue = JSON.parse(localStorage.getItem('offline_records') || '[]');
    offlineQueue.push(record);
    localStorage.setItem('offline_records', JSON.stringify(offlineQueue));

    this.reset();
    
    // محاولة الإرسال لقوقل شيت
    if (navigator.onLine) {
        syncOfflineData();
    } else {
        alert("تم الحفظ محلياً (أوفلاين). سيتم الرفع عند توفر الإنترنت.");
    }
});

// دالة مزامنة البيانات المتراكمة
async function syncOfflineData() {
    let offlineQueue = JSON.parse(localStorage.getItem('offline_records') || '[]');
    if (offlineQueue.length === 0) return;

    for (let i = 0; i < offlineQueue.length; i++) {
        const record = offlineQueue[i];
        try {
            const response = await fetch(SCRIPT_URL, {
                method: 'POST',
                body: JSON.stringify({ action: 'create', ...record })
            });
            const res = await response.json();
            if (res.result === 'success') {
                // إزالة السجل المرفوع من قائمة الانتظار
                offlineQueue.splice(i, 1);
                localStorage.setItem('offline_records', JSON.stringify(offlineQueue));
                i--; // تعديل العداد بعد الحذف
            }
        } catch (e) {
            console.log("فشلت مزامنة سجل، سيبقى للرفع لاحقاً");
        }
    }
}

// --- 4. تحديث الواجهة وحالة الاتصال ---

function renderAdminTable() {
    const tbody = document.getElementById('adminTableBody');
    if (!tbody) return;

    tbody.innerHTML = allRecords.map(r => `
        <tr>
            <td>${new Date(r.transaction_date).toLocaleDateString('ar-YE')}</td>
            <td>${r.customer_name}</td>
            <td>${r.total_amount} ريال</td>
            <td>
                <button class="btn-del" onclick="deleteRecord('${r.id}')">🗑️</button>
            </td>
        </tr>
    `).join('');
}

function updateStatus(isOnline) {
    const el = document.getElementById('syncStatus');
    if (el) {
        el.className = `sync-indicator ${isOnline ? 'online' : 'offline'}`;
        el.textContent = isOnline ? '🌐 متصل' : '⚠️ أوفلاين';
    }
}

// الاستماع لتغير حالة الإنترنت
window.addEventListener('online', () => {
    updateStatus(true);
    syncOfflineData();
});
window.addEventListener('offline', () => updateStatus(false));

// تشغيل التطبيق
document.addEventListener('DOMContentLoaded', initApp);