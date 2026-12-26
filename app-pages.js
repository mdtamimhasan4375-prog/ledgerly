/* Ledgerly workspace pages: dashboard, invoices, customers, expenses, reports, settings */
(function () {
  "use strict";
  var L = window.Ledgerly;
  var page = document.body.getAttribute("data-page");
  var APP_PAGES = ["dashboard", "invoices", "customers", "expenses", "reports", "settings"];
  if (APP_PAGES.indexOf(page) === -1) return;
  var user = L.requireAuth();
  if (!user) return;
  var data = L.loadData(user.id);
  function save() { L.saveData(user.id, data); }
  function invTotal(inv) { return L.invoiceTotals(inv).total; }
  function isRevenue(inv) { return inv.status === "paid" || inv.status === "sent"; }

  /* ================= DASHBOARD ================= */
  if (page === "dashboard") {
    var paidIn = data.invoices.filter(function (i) { return i.status === "paid"; })
      .reduce(function (s, i) { return s + invTotal(i); }, 0);
    var paidOut = data.expenses.filter(function (e) { return e.status === "paid"; })
      .reduce(function (s, e) { return s + e.amount; }, 0);
    var cash = (data.openingBalance || 0) + paidIn - paidOut;
    var receivables = data.invoices.filter(function (i) { return i.status === "sent"; });
    var recvTotal = receivables.reduce(function (s, i) { return s + invTotal(i); }, 0);
    var overdue = receivables.filter(function (i) { return L.displayStatus(i) === "overdue"; });
    var overdueTotal = overdue.reduce(function (s, i) { return s + invTotal(i); }, 0);
    var payables = data.expenses.filter(function (e) { return e.status === "unpaid"; });
    var payTotal = payables.reduce(function (s, e) { return s + e.amount; }, 0);
    var thisMonth = L.monthKey(L.todayISO(0));
    var monthRevenue = data.invoices.filter(function (i) {
      return isRevenue(i) && L.monthKey(i.issue) === thisMonth;
    }).reduce(function (s, i) { return s + invTotal(i); }, 0);
    var monthExpenses = data.expenses.filter(function (e) { return L.monthKey(e.date) === thisMonth; })
      .reduce(function (s, e) { return s + e.amount; }, 0);
    var profit = monthRevenue - monthExpenses;

    document.getElementById("kpiCash").textContent = L.money(cash);
    document.getElementById("kpiCashSub").textContent =
      "Opening " + L.money(data.openingBalance || 0) + " + collected − paid out";
    document.getElementById("kpiRecv").textContent = L.money(recvTotal);
    document.getElementById("kpiRecvSub").textContent = receivables.length + " open invoices awaiting payment";
    document.getElementById("kpiPay").textContent = L.money(payTotal);
    document.getElementById("kpiPaySub").textContent = payables.length + " bills still to pay";
    document.getElementById("kpiProfit").textContent = L.money(profit);
    document.getElementById("kpiProfitSub").textContent =
      L.monthLabel(thisMonth) + ": " + L.money(monthRevenue) + " invoiced − " + L.money(monthExpenses) + " expenses";
    document.getElementById("dashGreeting").textContent =
      "Assalamu alaikum, " + user.owner.split(" ")[0] + " — here is " + user.biz + " at a glance.";

    var months = L.lastMonths(6);
    var income = months.map(function (m) {
      return data.invoices.filter(function (i) { return isRevenue(i) && L.monthKey(i.issue) === m; })
        .reduce(function (s, i) { return s + invTotal(i); }, 0);
    });
    var spend = months.map(function (m) {
      return data.expenses.filter(function (e) { return L.monthKey(e.date) === m; })
        .reduce(function (s, e) { return s + e.amount; }, 0);
    });
    document.getElementById("trendChart").innerHTML =
      L.groupedBarChart(months.map(L.monthLabel), income, spend, "Income invoiced", "Expenses");

    var alertBox = document.getElementById("alerts");
    var alerts = [];
    overdue.slice().sort(function (a, b) { return a.due < b.due ? -1 : 1; }).forEach(function (inv) {
      var days = Math.round((new Date(L.todayISO(0)) - new Date(inv.due)) / 86400000);
      alerts.push({ html: "<b>" + L.esc(inv.num) + "</b> · " + L.esc(L.customerName(data, inv.customerId)) +
        "<br><span class='small muted'>Overdue by " + days + " day" + (days === 1 ? "" : "s") +
        " · due " + L.fmtDate(inv.due) + "</span>", amt: invTotal(inv), cls: "overdue", label: "Overdue" });
    });
    payables.slice().sort(function (a, b) { return (a.due || "") < (b.due || "") ? -1 : 1; }).forEach(function (e) {
      alerts.push({ html: "<b>" + L.esc(e.title) + "</b><br><span class='small muted'>Bill to pay · due " +
        L.fmtDate(e.due) + "</span>", amt: e.amount, cls: "unpaid", label: "To pay" });
    });
    alertBox.innerHTML = alerts.length ? alerts.slice(0, 6).map(function (a) {
      return "<div class='alert-row'><div>" + a.html + "</div><div style='text-align:right'>" +
        "<b class='num'>" + L.money(a.amt) + "</b><br><span class='pill " + a.cls + "'>" + a.label + "</span></div></div>";
    }).join("") : "<p class='muted'>Nothing overdue and no bills waiting. Your books are clean.</p>";
    if (overdue.length) {
      document.getElementById("overdueBanner").innerHTML =
        "<div class='plan-note' style='background:var(--red-soft);border-color:var(--red)'>" +
        overdue.length + " invoice" + (overdue.length === 1 ? " is" : "s are") + " overdue, totalling <b>" +
        L.money(overdueTotal) + "</b>. <a href='invoices.html?status=overdue'>Review and follow up →</a></div>";
    }

    var recentInv = data.invoices.slice().sort(function (a, b) { return a.issue < b.issue ? 1 : -1; }).slice(0, 6);
    document.getElementById("recentInvoices").innerHTML = recentInv.map(function (inv) {
      return "<tr><td><b>" + L.esc(inv.num) + "</b></td><td>" + L.esc(L.customerName(data, inv.customerId)) +
        "</td><td>" + L.fmtDate(inv.issue) + "</td><td>" + L.statusPill(inv) +
        "</td><td class='r'><b>" + L.money(invTotal(inv)) + "</b></td></tr>";
    }).join("");
    var recentExp = data.expenses.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 6);
    document.getElementById("recentExpenses").innerHTML = recentExp.map(function (e) {
      return "<tr><td><b>" + L.esc(e.title) + "</b><br><span class='small muted'>" + L.esc(e.vendor) +
        "</span></td><td>" + L.esc(e.category) + "</td><td>" + L.fmtDate(e.date) +
        "</td><td class='r'><b>" + L.money(e.amount) + "</b></td></tr>";
    }).join("");
  }

  /* ================= INVOICES ================= */
  if (page === "invoices") {
    var params = new URLSearchParams(location.search);
    var searchEl = document.getElementById("invSearch"), statusEl = document.getElementById("invStatus"),
        sortEl = document.getElementById("invSort");
    if (params.get("status")) statusEl.value = params.get("status");
    var editingId = null;

    function summary() {
      var open = data.invoices.filter(function (i) { return i.status === "sent"; });
      var paid = data.invoices.filter(function (i) { return i.status === "paid"; });
      document.getElementById("invSummary").innerHTML =
        "<span class='chip'>Open: <b>" + L.money(open.reduce(function (s, i) { return s + invTotal(i); }, 0)) + "</b> (" + open.length + ")</span>" +
        "<span class='chip'>Collected: <b>" + L.money(paid.reduce(function (s, i) { return s + invTotal(i); }, 0)) + "</b> (" + paid.length + ")</span>" +
        "<span class='chip'>Drafts: <b>" + data.invoices.filter(function (i) { return i.status === "draft"; }).length + "</b></span>" +
        "<span class='chip'>Total invoices: <b>" + data.invoices.length + "</b></span>";
    }
    function render() {
      summary();
      var q = searchEl.value.trim().toLowerCase(), st = statusEl.value;
      var rows = data.invoices.filter(function (inv) {
        var hay = (inv.num + " " + L.customerName(data, inv.customerId)).toLowerCase();
        return (!q || hay.indexOf(q) !== -1) && (!st || L.displayStatus(inv) === st);
      });
      var sort = sortEl.value;
      rows.sort(function (a, b) {
        if (sort === "amount-desc") return invTotal(b) - invTotal(a);
        if (sort === "amount-asc") return invTotal(a) - invTotal(b);
        if (sort === "due") return a.due < b.due ? -1 : 1;
        if (sort === "oldest") return a.issue < b.issue ? -1 : 1;
        return a.issue < b.issue ? 1 : -1;
      });
      var tbody = document.getElementById("invRows");
      tbody.innerHTML = rows.length ? rows.map(function (inv) {
        var actions = "<button class='mini-btn' data-act='view' data-id='" + inv.id + "'>View</button>";
        if (inv.status === "draft") actions += " <button class='mini-btn' data-act='send' data-id='" + inv.id + "'>Send</button>" +
          " <button class='mini-btn' data-act='edit' data-id='" + inv.id + "'>Edit</button>";
        if (inv.status === "sent") actions += " <button class='mini-btn' data-act='paid' data-id='" + inv.id + "'>Mark paid</button>";
        if (inv.status !== "void" && inv.status !== "paid")
          actions += " <button class='mini-btn' data-act='void' data-id='" + inv.id + "'>Void</button>";
        actions += " <button class='mini-btn danger' data-act='delete' data-id='" + inv.id + "'>Delete</button>";
        return "<tr><td><b>" + L.esc(inv.num) + "</b></td><td>" + L.esc(L.customerName(data, inv.customerId)) +
          "</td><td>" + L.fmtDate(inv.issue) + "</td><td>" + L.fmtDate(inv.due) + "</td><td>" + L.statusPill(inv) +
          "</td><td class='r'><b>" + L.money(invTotal(inv)) + "</b></td><td><div class='row-actions'>" + actions + "</div></td></tr>";
      }).join("") : "<tr><td colspan='7'><div class='empty'>No invoices match. Create your first invoice with the button above.</div></td></tr>";
    }
    [searchEl, statusEl, sortEl].forEach(function (el) {
      el.addEventListener("input", render); el.addEventListener("change", render);
    });

    /* builder */
    var custSel = document.getElementById("bCustomer");
    function fillCustomers(selected) {
      custSel.innerHTML = data.customers.map(function (c) {
        return "<option value='" + c.id + "'" + (c.id === selected ? " selected" : "") + ">" + L.esc(c.name) + "</option>";
      }).join("");
    }
    function itemRow(it) {
      it = it || { desc: "", qty: 1, rate: "" };
      return "<div class='item-row'><div><label>Item / service</label><input class='it-desc' value='" + L.esc(it.desc) + "'></div>" +
        "<div><label>Qty</label><input class='it-qty' type='number' min='0' step='any' value='" + it.qty + "'></div>" +
        "<div><label>Rate (৳)</label><input class='it-rate' type='number' min='0' step='any' value='" + it.rate + "'></div>" +
        "<div class='line-total'>" + L.money((Number(it.qty) || 0) * (Number(it.rate) || 0)) + "</div>" +
        "<button type='button' class='x-btn it-remove' aria-label='Remove item'>✕</button></div>";
    }
    function readItems() {
      return Array.from(document.querySelectorAll("#bItems .item-row")).map(function (row) {
        return { desc: row.querySelector(".it-desc").value.trim(),
                 qty: Number(row.querySelector(".it-qty").value) || 0,
                 rate: Number(row.querySelector(".it-rate").value) || 0 };
      });
    }
    function refreshTotals() {
      document.querySelectorAll("#bItems .item-row").forEach(function (row) {
        var q = Number(row.querySelector(".it-qty").value) || 0;
        var r = Number(row.querySelector(".it-rate").value) || 0;
        row.querySelector(".line-total").textContent = L.money(q * r);
      });
      var t = L.invoiceTotals({ items: readItems(),
        vat: Number(document.getElementById("bVat").value) || 0,
        discount: Number(document.getElementById("bDiscount").value) || 0 });
      document.getElementById("bTotals").innerHTML =
        "<div class='pl-row'><span>Subtotal</span><span>" + L.money(t.subtotal) + "</span></div>" +
        "<div class='pl-row'><span>Discount</span><span class='neg'>− " + L.money(t.discount) + "</span></div>" +
        "<div class='pl-row'><span>VAT (" + (Number(document.getElementById("bVat").value) || 0) + "%)</span><span>" + L.money(t.vatAmt) + "</span></div>" +
        "<div class='pl-row total'><span>Total due</span><span>" + L.money(t.total) + "</span></div>";
    }
    function openBuilder(inv) {
      editingId = inv ? inv.id : null;
      document.getElementById("builderTitle").textContent = inv ? "Edit " + inv.num : "New invoice";
      fillCustomers(inv ? inv.customerId : (data.customers[0] || {}).id);
      document.getElementById("bIssue").value = inv ? inv.issue : L.todayISO(0);
      document.getElementById("bDue").value = inv ? inv.due : L.todayISO(14);
      document.getElementById("bVat").value = inv ? inv.vat : 5;
      document.getElementById("bDiscount").value = inv ? inv.discount : 0;
      document.getElementById("bNotes").value = inv ? inv.notes :
        "Payment by bank transfer or bKash. Thank you for your business.";
      document.getElementById("bItems").innerHTML =
        (inv ? inv.items : [{ desc: "", qty: 1, rate: "" }]).map(itemRow).join("");
      refreshTotals();
      L.openModal("builderModal");
    }
    document.getElementById("newInvoiceBtn").addEventListener("click", function () {
      if (!data.customers.length) { L.toast("Add a customer first, then create the invoice.", true); return; }
      openBuilder(null);
    });
    document.getElementById("addItemBtn").addEventListener("click", function () {
      document.getElementById("bItems").insertAdjacentHTML("beforeend", itemRow());
      refreshTotals();
    });
    document.getElementById("builderModal").addEventListener("input", refreshTotals);
    document.getElementById("bItems").addEventListener("click", function (e) {
      if (e.target.classList.contains("it-remove")) {
        if (document.querySelectorAll("#bItems .item-row").length === 1) {
          L.toast("An invoice needs at least one item.", true); return;
        }
        e.target.closest(".item-row").remove(); refreshTotals();
      }
    });
    function saveInvoice(status) {
      var items = readItems().filter(function (it) { return it.desc || it.rate > 0; });
      var issue = document.getElementById("bIssue"), due = document.getElementById("bDue");
      if (!items.length || items.some(function (it) { return !it.desc || it.qty <= 0 || it.rate < 0; })) {
        L.toast("Each item needs a description, quantity and rate.", true); return;
      }
      if (!issue.value) { L.fieldError(issue, "Choose an issue date."); return; }
      if (!due.value || due.value < issue.value) { L.fieldError(due, "Due date must be on or after the issue date."); return; }
      var fields = { customerId: custSel.value, issue: issue.value, due: due.value, items: items,
        vat: Number(document.getElementById("bVat").value) || 0,
        discount: Number(document.getElementById("bDiscount").value) || 0,
        notes: document.getElementById("bNotes").value.trim(), status: status };
      if (editingId) {
        data.invoices.forEach(function (inv) { if (inv.id === editingId) Object.assign(inv, fields); });
        L.toast("Invoice updated.");
      } else {
        var num = "INV-" + (data.invoiceSeq || 1026);
        data.invoiceSeq = (data.invoiceSeq || 1026) + 1;
        data.invoices.push(Object.assign({ id: L.uid("inv"), num: num, paidDate: null }, fields));
        L.toast(status === "sent" ? num + " created and sent to " + L.customerName(data, fields.customerId) + "."
                                  : num + " saved as a draft.");
      }
      save(); L.closeModal("builderModal"); render();
    }
    document.getElementById("saveDraftBtn").addEventListener("click", function () { saveInvoice("draft"); });
    document.getElementById("saveSendBtn").addEventListener("click", function () { saveInvoice("sent"); });

    /* preview */
    function preview(inv) {
      var cust = data.customers.filter(function (c) { return c.id === inv.customerId; })[0] || {};
      var t = L.invoiceTotals(inv);
      document.getElementById("printArea").innerHTML =
        "<div class='invoice-paper'><div style='display:flex;justify-content:space-between;flex-wrap:wrap;gap:14px'>" +
        "<div><h2 style='margin:0'>" + L.esc(user.biz) + "</h2><p class='small' style='color:#6d7686'>" +
        L.esc(user.owner) + " · " + L.esc(user.email) + "</p></div>" +
        "<div style='text-align:right'><h2 style='margin:0'>INVOICE</h2><p class='small'><b>" + L.esc(inv.num) +
        "</b><br>Issued " + L.fmtDate(inv.issue) + "<br>Due " + L.fmtDate(inv.due) + "</p></div></div>" +
        "<p style='margin-top:18px'><span class='small' style='color:#6d7686'>BILLED TO</span><br><b>" +
        L.esc(cust.name || "") + "</b><br>" + L.esc(cust.contact || "") + " · " + L.esc(cust.city || "") +
        "<br>" + L.esc(cust.email || "") + " · " + L.esc(cust.phone || "") + "</p>" +
        "<table><thead><tr><th>Item</th><th class='r'>Qty</th><th class='r'>Rate</th><th class='r'>Amount</th></tr></thead><tbody>" +
        inv.items.map(function (it) {
          return "<tr><td>" + L.esc(it.desc) + "</td><td class='r'>" + it.qty + "</td><td class='r'>" +
            L.money(it.rate) + "</td><td class='r'>" + L.money(it.qty * it.rate) + "</td></tr>";
        }).join("") + "</tbody></table>" +
        "<div style='max-width:320px;margin-left:auto;margin-top:14px'>" +
        "<div class='pl-row'><span>Subtotal</span><span>" + L.money(t.subtotal) + "</span></div>" +
        (t.discount ? "<div class='pl-row'><span>Discount</span><span>− " + L.money(t.discount) + "</span></div>" : "") +
        "<div class='pl-row'><span>VAT (" + inv.vat + "%)</span><span>" + L.money(t.vatAmt) + "</span></div>" +
        "<div class='pl-row total'><span>Total due</span><span>" + L.money(t.total) + "</span></div></div>" +
        "<p class='small' style='color:#6d7686;margin-top:20px'>" + L.esc(inv.notes || "") +
        "<br>Status: <b>" + L.displayStatus(inv).toUpperCase() + "</b>" +
        (inv.paidDate ? " · Paid " + L.fmtDate(inv.paidDate) : "") + "</p></div>";
      L.openModal("previewModal");
    }
    document.getElementById("printBtn").addEventListener("click", function () { window.print(); });

    document.getElementById("invRows").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-act]"); if (!btn) return;
      var inv = data.invoices.filter(function (i) { return i.id === btn.getAttribute("data-id"); })[0];
      if (!inv) return;
      var act = btn.getAttribute("data-act");
      if (act === "view") preview(inv);
      else if (act === "edit") openBuilder(inv);
      else if (act === "send") { inv.status = "sent"; save(); render();
        L.toast(inv.num + " sent to " + L.customerName(data, inv.customerId) + "."); }
      else if (act === "paid") { inv.status = "paid"; inv.paidDate = L.todayISO(0); save(); render();
        L.toast(inv.num + " marked paid — " + L.money(invTotal(inv)) + " collected."); }
      else if (act === "void") { if (confirm("Void " + inv.num + "? It will no longer count in your totals.")) {
        inv.status = "void"; save(); render(); L.toast(inv.num + " voided."); } }
      else if (act === "delete") { if (confirm("Delete " + inv.num + " permanently?")) {
        data.invoices = data.invoices.filter(function (i) { return i.id !== inv.id; });
        save(); render(); L.toast(inv.num + " deleted."); } }
    });
    render();
  }

  /* ================= CUSTOMERS ================= */
  if (page === "customers") {
    var cSearch = document.getElementById("custSearch"), cSort = document.getElementById("custSort");
    var editingCust = null;
    function custStats(id) {
      var invs = data.invoices.filter(function (i) { return i.customerId === id; });
      var billed = invs.filter(isRevenue).reduce(function (s, i) { return s + invTotal(i); }, 0);
      var owed = invs.filter(function (i) { return i.status === "sent"; })
        .reduce(function (s, i) { return s + invTotal(i); }, 0);
      return { count: invs.length, billed: billed, owed: owed };
    }
    function renderCust() {
      var q = cSearch.value.trim().toLowerCase();
      var rows = data.customers.filter(function (c) {
        return !q || (c.name + " " + c.contact + " " + c.city).toLowerCase().indexOf(q) !== -1;
      }).map(function (c) { return { c: c, s: custStats(c.id) }; });
      if (cSort.value === "owed") rows.sort(function (a, b) { return b.s.owed - a.s.owed; });
      else if (cSort.value === "billed") rows.sort(function (a, b) { return b.s.billed - a.s.billed; });
      else rows.sort(function (a, b) { return a.c.name < b.c.name ? -1 : 1; });
      document.getElementById("custSummary").innerHTML =
        "<span class='chip'>Customers: <b>" + data.customers.length + "</b></span>" +
        "<span class='chip'>Total owed to you: <b>" + L.money(rows.reduce(function (s, r) { return s + r.s.owed; }, 0)) + "</b></span>";
      document.getElementById("custRows").innerHTML = rows.length ? rows.map(function (r) {
        return "<tr><td><b>" + L.esc(r.c.name) + "</b><br><span class='small muted'>" + L.esc(r.c.note || "") +
          "</span></td><td>" + L.esc(r.c.contact) + "<br><span class='small muted'>" + L.esc(r.c.email) +
          "</span></td><td>" + L.esc(r.c.city) + "<br><span class='small muted'>" + L.esc(r.c.phone) +
          "</span></td><td class='r'>" + r.s.count + "</td><td class='r'>" + L.money(r.s.billed) +
          "</td><td class='r'><b" + (r.s.owed ? " style='color:var(--red)'" : "") + ">" + L.money(r.s.owed) +
          "</b></td><td><div class='row-actions'>" +
          "<button class='mini-btn' data-cact='history' data-id='" + r.c.id + "'>History</button>" +
          "<button class='mini-btn' data-cact='edit' data-id='" + r.c.id + "'>Edit</button>" +
          "<button class='mini-btn danger' data-cact='delete' data-id='" + r.c.id + "'>Delete</button>" +
          "</div></td></tr>";
      }).join("") : "<tr><td colspan='7'><div class='empty'>No customers match your search.</div></td></tr>";
    }
    [cSearch, cSort].forEach(function (el) { el.addEventListener("input", renderCust); el.addEventListener("change", renderCust); });
    function openCust(c) {
      editingCust = c ? c.id : null;
      document.getElementById("custModalTitle").textContent = c ? "Edit customer" : "Add customer";
      ["Name", "Contact", "Email", "Phone", "City", "Note"].forEach(function (f) {
        document.getElementById("c" + f).value = c ? (c[f.toLowerCase()] || "") : "";
      });
      L.openModal("custModal");
    }
    document.getElementById("addCustBtn").addEventListener("click", function () { openCust(null); });
    document.getElementById("custForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("cName"), email = document.getElementById("cEmail"),
          phone = document.getElementById("cPhone");
      var ok = true;
      if (name.value.trim().length < 2) ok = L.fieldError(name, "Enter the business name.");
      if (email.value && !L.validEmail(email.value)) ok = L.fieldError(email, "Enter a valid email address.");
      if (phone.value && phone.value.replace(/\D/g, "").length < 10) ok = L.fieldError(phone, "Enter a valid phone number.");
      if (!ok) return;
      var fields = { name: name.value.trim(), contact: document.getElementById("cContact").value.trim(),
        email: email.value.trim(), phone: phone.value.trim(),
        city: document.getElementById("cCity").value.trim(), note: document.getElementById("cNote").value.trim() };
      if (editingCust) {
        data.customers.forEach(function (c) { if (c.id === editingCust) Object.assign(c, fields); });
        L.toast(fields.name + " updated.");
      } else {
        data.customers.push(Object.assign({ id: L.uid("cust"), created: L.todayISO(0) }, fields));
        L.toast(fields.name + " added to your customers.");
      }
      save(); L.closeModal("custModal"); renderCust();
    });
    document.getElementById("custRows").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-cact]"); if (!btn) return;
      var c = data.customers.filter(function (x) { return x.id === btn.getAttribute("data-id"); })[0];
      if (!c) return;
      var act = btn.getAttribute("data-cact");
      if (act === "edit") openCust(c);
      else if (act === "delete") {
        var n = data.invoices.filter(function (i) { return i.customerId === c.id; }).length;
        var msg = n ? c.name + " has " + n + " invoice(s) in your books. Delete the customer anyway? Invoices will keep their totals."
                    : "Delete " + c.name + "?";
        if (confirm(msg)) {
          data.customers = data.customers.filter(function (x) { return x.id !== c.id; });
          save(); renderCust(); L.toast(c.name + " deleted.");
        }
      } else if (act === "history") {
        var invs = data.invoices.filter(function (i) { return i.customerId === c.id; })
          .sort(function (a, b) { return a.issue < b.issue ? 1 : -1; });
        var s = custStats(c.id);
        document.getElementById("historyTitle").textContent = c.name;
        document.getElementById("historyBody").innerHTML =
          "<p class='muted'>" + L.esc(c.contact) + " · " + L.esc(c.email) + " · " + L.esc(c.phone) +
          " · " + L.esc(c.city) + "<br>" + L.esc(c.note || "") + "</p>" +
          "<div class='chips'><span class='chip'>Billed: <b>" + L.money(s.billed) + "</b></span>" +
          "<span class='chip'>Owed now: <b>" + L.money(s.owed) + "</b></span>" +
          "<span class='chip'>Invoices: <b>" + s.count + "</b></span></div>" +
          (invs.length ? "<div class='table-scroll'><table><thead><tr><th>Invoice</th><th>Issued</th><th>Due</th><th>Status</th><th class='r'>Amount</th></tr></thead><tbody>" +
            invs.map(function (inv) {
              return "<tr><td><b>" + L.esc(inv.num) + "</b></td><td>" + L.fmtDate(inv.issue) + "</td><td>" +
                L.fmtDate(inv.due) + "</td><td>" + L.statusPill(inv) + "</td><td class='r'><b>" +
                L.money(invTotal(inv)) + "</b></td></tr>";
            }).join("") + "</tbody></table></div>"
          : "<p class='muted'>No invoices for this customer yet.</p>");
        L.openModal("historyModal");
      }
    });
    renderCust();
  }

  /* ================= EXPENSES ================= */
  if (page === "expenses") {
    var CATS = ["Rent", "Salaries", "Inventory", "Utilities", "Transport", "Marketing", "Software",
      "Office Supplies", "Internet & Phone", "Bank Charges", "Professional Fees", "Other"];
    var eSearch = document.getElementById("expSearch"), eCat = document.getElementById("expCat"),
        eStatus = document.getElementById("expStatus"), eSort = document.getElementById("expSort");
    eCat.innerHTML = "<option value=''>All categories</option>" + CATS.map(function (c) {
      return "<option>" + c + "</option>"; }).join("");
    document.getElementById("xCategory").innerHTML = CATS.map(function (c) {
      return "<option>" + c + "</option>"; }).join("");
    var editingExp = null;
    function renderExp() {
      var q = eSearch.value.trim().toLowerCase();
      var rows = data.expenses.filter(function (e) {
        return (!q || (e.title + " " + e.vendor).toLowerCase().indexOf(q) !== -1) &&
          (!eCat.value || e.category === eCat.value) &&
          (!eStatus.value || e.status === eStatus.value);
      });
      if (eSort.value === "amount-desc") rows.sort(function (a, b) { return b.amount - a.amount; });
      else if (eSort.value === "amount-asc") rows.sort(function (a, b) { return a.amount - b.amount; });
      else if (eSort.value === "oldest") rows.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      else rows.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      var byCat = {};
      data.expenses.forEach(function (e) { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
      document.getElementById("expSummary").innerHTML =
        "<span class='chip'>Shown total: <b>" + L.money(rows.reduce(function (s, e) { return s + e.amount; }, 0)) + "</b></span>" +
        Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; }).slice(0, 5).map(function (c) {
          return "<span class='chip'>" + L.esc(c) + ": <b>" + L.money(byCat[c]) + "</b></span>";
        }).join("");
      document.getElementById("expRows").innerHTML = rows.length ? rows.map(function (e) {
        return "<tr><td><b>" + L.esc(e.title) + "</b><br><span class='small muted'>" + L.esc(e.vendor) +
          " · " + L.esc(e.method || "") + "</span></td><td>" + L.esc(e.category) + "</td><td>" +
          L.fmtDate(e.date) + (e.status === "unpaid" && e.due ? "<br><span class='small muted'>due " + L.fmtDate(e.due) + "</span>" : "") +
          "</td><td><span class='pill " + (e.status === "paid" ? "paid" : "unpaid") + "'>" +
          (e.status === "paid" ? "Paid" : "To pay") + "</span></td><td class='r'><b>" + L.money(e.amount) +
          "</b></td><td><div class='row-actions'>" +
          (e.status === "unpaid" ? "<button class='mini-btn' data-eact='pay' data-id='" + e.id + "'>Mark paid</button>" : "") +
          "<button class='mini-btn' data-eact='edit' data-id='" + e.id + "'>Edit</button>" +
          "<button class='mini-btn danger' data-eact='delete' data-id='" + e.id + "'>Delete</button>" +
          "</div></td></tr>";
      }).join("") : "<tr><td colspan='6'><div class='empty'>No expenses match. Record one with the button above.</div></td></tr>";
    }
    [eSearch, eCat, eStatus, eSort].forEach(function (el) {
      el.addEventListener("input", renderExp); el.addEventListener("change", renderExp);
    });
    function openExp(e) {
      editingExp = e ? e.id : null;
      document.getElementById("expModalTitle").textContent = e ? "Edit expense" : "Record expense";
      document.getElementById("xTitle").value = e ? e.title : "";
      document.getElementById("xCategory").value = e ? e.category : "Other";
      document.getElementById("xAmount").value = e ? e.amount : "";
      document.getElementById("xVendor").value = e ? e.vendor : "";
      document.getElementById("xDate").value = e ? e.date : L.todayISO(0);
      document.getElementById("xMethod").value = e ? (e.method || "Cash") : "Cash";
      document.getElementById("xStatus").value = e ? e.status : "paid";
      document.getElementById("xDue").value = e && e.due ? e.due : L.todayISO(7);
      toggleDue();
      L.openModal("expModal");
    }
    function toggleDue() {
      document.getElementById("dueField").style.display =
        document.getElementById("xStatus").value === "unpaid" ? "block" : "none";
    }
    document.getElementById("xStatus").addEventListener("change", toggleDue);
    document.getElementById("addExpBtn").addEventListener("click", function () { openExp(null); });
    document.getElementById("expForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var title = document.getElementById("xTitle"), amount = document.getElementById("xAmount"),
          date = document.getElementById("xDate");
      var ok = true;
      if (title.value.trim().length < 3) ok = L.fieldError(title, "Describe the expense.");
      if (!(Number(amount.value) > 0)) ok = L.fieldError(amount, "Enter an amount above ৳0.");
      if (!date.value) ok = L.fieldError(date, "Choose a date.");
      if (!ok) return;
      var status = document.getElementById("xStatus").value;
      var fields = { title: title.value.trim(), category: document.getElementById("xCategory").value,
        amount: Math.round(Number(amount.value)), vendor: document.getElementById("xVendor").value.trim() || "—",
        date: date.value, method: document.getElementById("xMethod").value, status: status,
        due: status === "unpaid" ? document.getElementById("xDue").value : null };
      if (editingExp) {
        data.expenses.forEach(function (x) { if (x.id === editingExp) Object.assign(x, fields); });
        L.toast("Expense updated.");
      } else {
        data.expenses.push(Object.assign({ id: L.uid("exp") }, fields));
        L.toast("Expense recorded: " + fields.title + " — " + L.money(fields.amount) + ".");
      }
      save(); L.closeModal("expModal"); renderExp();
    });
    document.getElementById("expRows").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-eact]"); if (!btn) return;
      var exp = data.expenses.filter(function (x) { return x.id === btn.getAttribute("data-id"); })[0];
      if (!exp) return;
      var act = btn.getAttribute("data-eact");
      if (act === "edit") openExp(exp);
      else if (act === "pay") { exp.status = "paid"; exp.due = null; save(); renderExp();
        L.toast(exp.title + " marked paid."); }
      else if (act === "delete" && confirm("Delete this expense — " + exp.title + " (" + L.money(exp.amount) + ")?")) {
        data.expenses = data.expenses.filter(function (x) { return x.id !== exp.id; });
        save(); renderExp(); L.toast("Expense deleted.");
      }
    });
    renderExp();
  }

  /* ================= REPORTS ================= */
  if (page === "reports") {
    var periodEl = document.getElementById("periodSel");
    function periodMonths() {
      var v = periodEl.value;
      if (v === "month") return L.lastMonths(1);
      if (v === "quarter") return L.lastMonths(3);
      if (v === "half") return L.lastMonths(6);
      if (v === "year") {
        var y = new Date().getFullYear(), out = [];
        for (var m = 1; m <= 12; m++) out.push(y + "-" + String(m).padStart(2, "0"));
        return out;
      }
      var keys = {};
      data.invoices.forEach(function (i) { keys[L.monthKey(i.issue)] = 1; });
      data.expenses.forEach(function (e) { keys[L.monthKey(e.date)] = 1; });
      return Object.keys(keys).sort();
    }
    function compute() {
      var months = periodMonths();
      var inPeriod = function (iso) { return months.indexOf(L.monthKey(iso)) !== -1; };
      var revenue = data.invoices.filter(function (i) { return isRevenue(i) && inPeriod(i.issue); })
        .reduce(function (s, i) { return s + invTotal(i); }, 0);
      var collected = data.invoices.filter(function (i) {
        return i.status === "paid" && inPeriod(i.paidDate || i.issue);
      }).reduce(function (s, i) { return s + invTotal(i); }, 0);
      var outstanding = data.invoices.filter(function (i) { return i.status === "sent"; })
        .reduce(function (s, i) { return s + invTotal(i); }, 0);
      var periodExpenses = data.expenses.filter(function (e) { return inPeriod(e.date); });
      var expTotal = periodExpenses.reduce(function (s, e) { return s + e.amount; }, 0);
      var byCat = {};
      periodExpenses.forEach(function (e) { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
      var byCust = {};
      data.invoices.filter(function (i) { return isRevenue(i) && inPeriod(i.issue); }).forEach(function (i) {
        byCust[i.customerId] = (byCust[i.customerId] || 0) + invTotal(i);
      });
      return { months: months, revenue: revenue, collected: collected, outstanding: outstanding,
               expTotal: expTotal, byCat: byCat, byCust: byCust, net: revenue - expTotal };
    }
    function renderReports() {
      var r = compute();
      document.getElementById("plBox").innerHTML =
        "<div class='pl-row'><span>Revenue invoiced</span><span class='pos'>" + L.money(r.revenue) + "</span></div>" +
        "<div class='pl-row'><span>Cash collected</span><span>" + L.money(r.collected) + "</span></div>" +
        "<div class='pl-row'><span>Still outstanding (all open invoices)</span><span>" + L.money(r.outstanding) + "</span></div>" +
        "<div class='pl-row'><span>Total expenses</span><span class='neg'>− " + L.money(r.expTotal) + "</span></div>" +
        "<div class='pl-row total'><span>Net profit</span><span class='" + (r.net >= 0 ? "pos" : "neg") + "'>" +
        L.money(r.net) + "</span></div>" +
        "<p class='small muted' style='margin-top:10px'>Margin: " +
        (r.revenue ? Math.round(r.net / r.revenue * 100) : 0) + "% of revenue · Period: " +
        r.months.map(L.monthLabel).join(", ") + "</p>";
      var cashIn = r.months.map(function (m) {
        return data.invoices.filter(function (i) {
          return i.status === "paid" && L.monthKey(i.paidDate || i.issue) === m;
        }).reduce(function (s, i) { return s + invTotal(i); }, 0);
      });
      var cashOut = r.months.map(function (m) {
        return data.expenses.filter(function (e) {
          return e.status === "paid" && L.monthKey(e.date) === m;
        }).reduce(function (s, e) { return s + e.amount; }, 0);
      });
      document.getElementById("cashChart").innerHTML =
        L.groupedBarChart(r.months.map(L.monthLabel), cashIn, cashOut, "Cash in", "Cash out");
      var cats = Object.keys(r.byCat).sort(function (a, b) { return r.byCat[b] - r.byCat[a]; });
      var maxCat = cats.length ? r.byCat[cats[0]] : 1;
      document.getElementById("catBreakdown").innerHTML = cats.length ? cats.map(function (c, i) {
        var pct = Math.round(r.byCat[c] / maxCat * 100);
        var share = r.expTotal ? Math.round(r.byCat[c] / r.expTotal * 100) : 0;
        return "<div class='bar-row'><span>" + L.esc(c) + "</span><div class='bar-track'>" +
          "<div class='bar-fill" + (i === 0 ? " navy" : i === 1 ? " amber" : "") + "' style='width:" + pct + "%'></div></div>" +
          "<span class='num'><b>" + L.money(r.byCat[c]) + "</b> <span class='muted small'>" + share + "%</span></span></div>";
      }).join("") : "<p class='muted'>No expenses in this period.</p>";
      var custs = Object.keys(r.byCust).sort(function (a, b) { return r.byCust[b] - r.byCust[a]; }).slice(0, 6);
      var maxCust = custs.length ? r.byCust[custs[0]] : 1;
      document.getElementById("topCustomers").innerHTML = custs.length ? custs.map(function (id) {
        return "<div class='bar-row'><span>" + L.esc(L.customerName(data, id)) + "</span><div class='bar-track'>" +
          "<div class='bar-fill' style='width:" + Math.round(r.byCust[id] / maxCust * 100) + "%'></div></div>" +
          "<span class='num'><b>" + L.money(r.byCust[id]) + "</b></span></div>";
      }).join("") : "<p class='muted'>No revenue in this period.</p>";
    }
    periodEl.addEventListener("change", renderReports);
    document.getElementById("csvPlBtn").addEventListener("click", function () {
      var r = compute();
      var rows = [["Ledgerly profit and loss", user.biz], ["Period", r.months.map(L.monthLabel).join(" to ")], [],
        ["Revenue invoiced (BDT)", Math.round(r.revenue)], ["Cash collected (BDT)", Math.round(r.collected)],
        ["Outstanding (BDT)", Math.round(r.outstanding)], ["Total expenses (BDT)", r.expTotal],
        ["Net profit (BDT)", Math.round(r.net)], [], ["Expense category", "Amount (BDT)"]];
      Object.keys(r.byCat).sort(function (a, b) { return r.byCat[b] - r.byCat[a]; })
        .forEach(function (c) { rows.push([c, r.byCat[c]]); });
      L.downloadCSV("ledgerly-profit-loss.csv", rows);
      L.toast("Profit & loss CSV downloaded.");
    });
    document.getElementById("csvTxBtn").addEventListener("click", function () {
      var r = compute();
      var inPeriod = function (iso) { return r.months.indexOf(L.monthKey(iso)) !== -1; };
      var rows = [["Type", "Reference", "Party", "Date", "Due", "Status", "Amount (BDT)"]];
      data.invoices.filter(function (i) { return inPeriod(i.issue); }).forEach(function (i) {
        rows.push(["Invoice", i.num, L.customerName(data, i.customerId), i.issue, i.due,
          L.displayStatus(i), Math.round(invTotal(i))]);
      });
      data.expenses.filter(function (e) { return inPeriod(e.date); }).forEach(function (e) {
        rows.push(["Expense", e.category, e.vendor + " — " + e.title, e.date, e.due || "", e.status, e.amount]);
      });
      L.downloadCSV("ledgerly-transactions.csv", rows);
      L.toast("Transactions CSV downloaded (" + (rows.length - 1) + " rows).");
    });
    renderReports();
  }

  /* ================= SETTINGS ================= */
  if (page === "settings") {
    document.getElementById("sBiz").value = user.biz;
    document.getElementById("sOwner").value = user.owner;
    document.getElementById("sEmail").value = user.email;
    document.getElementById("sType").value = user.type || "Retail / trading";
    document.getElementById("sOpening").value = data.openingBalance || 0;
    document.getElementById("profileForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var biz = document.getElementById("sBiz"), owner = document.getElementById("sOwner");
      var ok = true;
      if (biz.value.trim().length < 2) ok = L.fieldError(biz, "Enter your business name.");
      if (owner.value.trim().length < 2) ok = L.fieldError(owner, "Enter your full name.");
      if (!ok) return;
      var list = L.users();
      list.forEach(function (u) {
        if (u.id === user.id) { u.biz = biz.value.trim(); u.owner = owner.value.trim();
          u.type = document.getElementById("sType").value; }
      });
      L.saveUsers(list);
      data.openingBalance = Math.max(0, Number(document.getElementById("sOpening").value) || 0);
      save();
      L.toast("Business profile saved.");
      setTimeout(function () { location.reload(); }, 700);
    });
    function renderPlan() {
      document.getElementById("currentPlan").innerHTML =
        "You are on the <b>" + L.PLANS[user.plan].name + "</b> plan — ৳" +
        L.PLANS[user.plan].monthly.toLocaleString("en-IN") + "/month, " + (user.billing || "monthly") + " billing.";
      document.querySelectorAll("[data-set-plan]").forEach(function (b) {
        var active = b.getAttribute("data-set-plan") === user.plan;
        b.textContent = active ? "Current plan" : "Switch to " + L.PLANS[b.getAttribute("data-set-plan")].name;
        b.disabled = active;
        b.className = "btn btn-sm " + (active ? "btn-ghost" : "btn-primary");
      });
    }
    document.querySelectorAll("[data-set-plan]").forEach(function (b) {
      b.addEventListener("click", function () {
        var key = b.getAttribute("data-set-plan");
        var list = L.users();
        list.forEach(function (u) { if (u.id === user.id) u.plan = key; });
        L.saveUsers(list); user.plan = key; renderPlan();
        L.toast("Switched to the " + L.PLANS[key].name + " plan.");
      });
    });
    renderPlan();
    document.getElementById("pwForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var cur = document.getElementById("pwCurrent"), next = document.getElementById("pwNew"),
          next2 = document.getElementById("pwNew2");
      L.hashPassword(user.salt, cur.value).then(function (hash) {
        if (hash !== user.hash) { L.fieldError(cur, "Current password is incorrect."); return; }
        if (next.value.length < 8) { L.fieldError(next, "New password must be at least 8 characters."); return; }
        if (next2.value !== next.value) { L.fieldError(next2, "Passwords do not match."); return; }
        var salt = L.newSalt();
        L.hashPassword(salt, next.value).then(function (h2) {
          var list = L.users();
          list.forEach(function (u) { if (u.id === user.id) { u.salt = salt; u.hash = h2; } });
          L.saveUsers(list); user.salt = salt; user.hash = h2;
          e.target.reset(); L.toast("Password changed.");
        });
      });
    });
    document.getElementById("exportBtn").addEventListener("click", function () {
      var blob = new Blob([JSON.stringify({ business: user.biz, exportedAt: new Date().toISOString(), data: data }, null, 2)],
        { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "ledgerly-workspace-backup.json";
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
      L.toast("Workspace backup downloaded.");
    });
    document.getElementById("resetBtn").addEventListener("click", function () {
      if (confirm("Reset this workspace? All customers, invoices and expenses will be replaced with a fresh set of books. This cannot be undone.")) {
        data = L.seedData(); save();
        L.toast("Workspace reset with fresh books.");
        setTimeout(function () { location.href = "dashboard.html"; }, 700);
      }
    });
  }
})();
