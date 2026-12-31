const STORAGE_KEY = "financeflow_transactions_v1";

const categories = ["Food", "Transport", "Shopping", "Bills", "Entertainment", "Health", "Education", "Other"];
const categoryIcons = {
  Food: "🍴", Transport: "🚌", Shopping: "🛍", Bills: "▣",
  Entertainment: "♪", Health: "+", Education: "▤", Other: "•"
};

const $ = (id) => document.getElementById(id);
let transactions = loadTransactions();

function loadTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 2
  }).format(value);
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function currentMonth() {
  return today().slice(0, 7);
}

function formatDate(date) {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    .format(new Date(`${date}T00:00:00`));
}

function getMonthTransactions() {
  const month = $("monthFilter").value;
  return transactions.filter(t => !month || t.date.startsWith(month));
}

function filteredTransactions() {
  const search = $("searchInput").value.trim().toLowerCase();
  const category = $("categoryFilter").value;
  const type = $("typeFilter").value;

  return getMonthTransactions()
    .filter(t => !search || `${t.description} ${t.notes} ${t.category}`.toLowerCase().includes(search))
    .filter(t => category === "all" || t.category === category)
    .filter(t => type === "all" || t.type === type)
    .sort((a,b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

function render() {
  renderStats();
  renderTransactions();
  renderCategories();
}

function renderStats() {
  const data = getMonthTransactions();
  const income = data.filter(t => t.type === "income").reduce((s,t) => s + t.amount, 0);
  const expenses = data.filter(t => t.type === "expense").reduce((s,t) => s + t.amount, 0);
  $("income").textContent = formatCurrency(income);
  $("expenses").textContent = formatCurrency(expenses);
  $("balance").textContent = formatCurrency(income - expenses);
  $("transactionCount").textContent = data.length;
}

function renderTransactions() {
  const list = $("transactionList");
  const data = filteredTransactions();
  list.innerHTML = "";

  $("emptyState").classList.toggle("hidden", data.length !== 0);

  data.forEach(t => {
    const row = document.createElement("div");
    row.className = "transaction";
    const sign = t.type === "income" ? "+" : "-";
    row.innerHTML = `
      <div class="tx-icon">${categoryIcons[t.category] || "•"}</div>
      <div>
        <p class="tx-title">${escapeHTML(t.description)}</p>
        <p class="tx-meta">${escapeHTML(t.category)} · ${formatDate(t.date)}${t.notes ? ` · ${escapeHTML(t.notes)}` : ""}</p>
      </div>
      <div class="tx-amount ${t.type}">${sign}${formatCurrency(t.amount)}</div>
      <div class="actions">
        <button class="action-btn" data-action="edit" data-id="${t.id}" title="Edit">✎</button>
        <button class="action-btn" data-action="delete" data-id="${t.id}" title="Delete">×</button>
      </div>`;
    list.appendChild(row);
  });
}

function renderCategories() {
  const data = getMonthTransactions().filter(t => t.type === "expense");
  const totals = Object.fromEntries(categories.map(c => [c, 0]));
  data.forEach(t => totals[t.category] += t.amount);
  const max = Math.max(...Object.values(totals), 1);
  const total = data.reduce((s,t) => s + t.amount, 0);

  $("categoryChart").innerHTML = categories
    .filter(c => totals[c] > 0)
    .sort((a,b) => totals[b] - totals[a])
    .map(c => `
      <div class="bar-row">
        <div class="bar-label"><span>${categoryIcons[c] || "•"} ${c}</span><span>${formatCurrency(totals[c])}</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${(totals[c]/max)*100}%"></div></div>
      </div>`).join("");

  $("categoryLegend").textContent = total
    ? `Total spending in selected month: ${formatCurrency(total)}`
    : "No expense data for the selected month.";
}

function escapeHTML(value = "") {
  return value.replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;" }[c]));
}

function openModal(transaction = null) {
  $("expenseModal").classList.remove("hidden");
  $("expenseModal").setAttribute("aria-hidden", "false");
  $("editingId").value = transaction?.id || "";
  $("modalTitle").textContent = transaction ? "Edit Transaction" : "Add Transaction";
  $("saveBtn").textContent = transaction ? "Update Transaction" : "Save Transaction";
  $("type").value = transaction?.type || "expense";
  $("amount").value = transaction?.amount ?? "";
  $("description").value = transaction?.description || "";
  $("category").value = transaction?.category || "Food";
  $("date").value = transaction?.date || today();
  $("notes").value = transaction?.notes || "";
  $("amount").focus();
}

function closeModal() {
  $("expenseModal").classList.add("hidden");
  $("expenseModal").setAttribute("aria-hidden", "true");
  $("expenseForm").reset();
  $("date").value = today();
  $("editingId").value = "";
  $("modalTitle").textContent = "Add Transaction";
  $("saveBtn").textContent = "Save Transaction";
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

$("openExpenseBtn").addEventListener("click", () => openModal());
$("emptyAddBtn").addEventListener("click", () => openModal());
$("closeModalBtn").addEventListener("click", closeModal);
$("cancelBtn").addEventListener("click", closeModal);

$("expenseModal").addEventListener("click", e => {
  if (e.target === $("expenseModal")) closeModal();
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !$("expenseModal").classList.contains("hidden")) closeModal();
});

$("expenseForm").addEventListener("submit", e => {
  e.preventDefault();

  const id = $("editingId").value;
  const transaction = {
    id: id || crypto.randomUUID(),
    type: $("type").value,
    amount: Number($("amount").value),
    description: $("description").value.trim(),
    category: $("category").value,
    date: $("date").value,
    notes: $("notes").value.trim(),
    createdAt: id ? (transactions.find(t => t.id === id)?.createdAt || Date.now()) : Date.now()
  };

  if (!transaction.amount || transaction.amount <= 0 || !transaction.description || !transaction.date) {
    showToast("Please complete the required fields.");
    return;
  }

  if (id) {
    transactions = transactions.map(t => t.id === id ? transaction : t);
    showToast("Transaction updated.");
  } else {
    transactions.push(transaction);
    showToast("Transaction added.");
  }

  saveTransactions();
  closeModal();
  render();
});

$("transactionList").addEventListener("click", e => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const transaction = transactions.find(t => t.id === btn.dataset.id);
  if (!transaction) return;

  if (btn.dataset.action === "edit") {
    openModal(transaction);
  } else {
    if (confirm(`Delete "${transaction.description}"?`)) {
      transactions = transactions.filter(t => t.id !== transaction.id);
      saveTransactions();
      render();
      showToast("Transaction deleted.");
    }
  }
});

$("clearAllBtn").addEventListener("click", () => {
  const data = getMonthTransactions();
  if (!data.length) return showToast("There are no transactions to clear.");
  if (confirm("Delete all transactions in the selected month?")) {
    const month = $("monthFilter").value;
    transactions = transactions.filter(t => !month || !t.date.startsWith(month));
    saveTransactions();
    render();
    showToast("Selected transactions cleared.");
  }
});

["searchInput", "categoryFilter", "typeFilter", "monthFilter"].forEach(id => {
  $(id).addEventListener("input", render);
  $(id).addEventListener("change", render);
});

$("monthFilter").value = currentMonth();
$("date").value = today();
render();