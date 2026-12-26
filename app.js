/* Ledgerly core: accounts, workspace data, helpers. Everything stays in this browser. */
(function () {
  "use strict";
  var LS = {
    users: "ledgerly_users", session: "ledgerly_session", theme: "ledgerly_theme",
    plan: "ledgerly_selected_plan", messages: "ledgerly_messages", reset: "ledgerly_reset_codes"
  };
  function read(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
  function uid(p) { return (p || "id") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  /* Money: BDT with thousand separators, whole taka */
  function money(n) {
    var neg = n < 0; n = Math.round(Math.abs(n || 0));
    return (neg ? "-৳" : "৳") + n.toLocaleString("en-IN");
  }
  function moneyShort(n) {
    var a = Math.abs(n || 0);
    if (a >= 100000) return "৳" + (n / 100000).toFixed(a % 100000 === 0 ? 0 : 1) + " lakh";
    if (a >= 1000) return "৳" + (n / 1000).toFixed(a % 1000 === 0 ? 0 : 1) + "k";
    return money(n);
  }
  function todayISO(offsetDays) {
    var d = new Date(); d.setDate(d.getDate() + (offsetDays || 0));
    return d.toISOString().slice(0, 10);
  }
  function fmtDate(iso) {
    if (!iso) return "—";
    var d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  function monthKey(iso) { return String(iso).slice(0, 7); }
  function monthLabel(key) {
    var d = new Date(key + "-01T00:00:00");
    return d.toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
  }
  function lastMonths(n) {
    var out = [], d = new Date();
    for (var i = n - 1; i >= 0; i--) {
      var m = new Date(d.getFullYear(), d.getMonth() - i, 1);
      out.push(m.getFullYear() + "-" + String(m.getMonth() + 1).padStart(2, "0"));
    }
    return out;
  }

  /* ---------- password hashing (salted SHA-256, never plain text) ---------- */
  function fallbackHash(str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var r = 0; r < 64; r++) {
      for (var i = 0; i < str.length; i++) {
        var ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
      }
      h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
      h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    }
    return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
  }
  function hashPassword(salt, password) {
    var input = salt + "::" + password;
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest("SHA-256", new TextEncoder().encode(input)).then(function (buf) {
        return Array.from(new Uint8Array(buf)).map(function (b) {
          return b.toString(16).padStart(2, "0");
        }).join("");
      }).catch(function () { return fallbackHash(input); });
    }
    return Promise.resolve(fallbackHash(input));
  }
  function newSalt() {
    var a = new Uint8Array(12);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.from(a).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  /* ---------- accounts ---------- */
  function users() { return read(LS.users, []); }
  function saveUsers(list) { write(LS.users, list); }
  function currentUser() {
    var id = read(LS.session, null); if (!id) return null;
    return users().filter(function (u) { return u.id === id; })[0] || null;
  }
  function dataKey(userId) { return "ledgerly_data_" + userId; }
  function loadData(userId) {
    var d = read(dataKey(userId), null);
    if (!d) { d = seedData(); write(dataKey(userId), d); }
    return d;
  }
  function saveData(userId, d) { write(dataKey(userId), d); }

  /* ---------- seed workspace: a working Bangladeshi SME's books ---------- */
  function seedData() {
    var custSeed = [
      ["Rahim Traders", "Abdur Rahim", "rahim@rahimtraders.com.bd", "01711-234567", "Dhaka", "Wholesale garments accessories"],
      ["Dhaka Fresh Mart", "Sharmin Akter", "orders@dhakafreshmart.com", "01819-445566", "Dhaka", "Grocery retail chain, 3 outlets"],
      ["Chattogram Steel House", "Mohammad Faruk", "faruk@ctgsteel.com.bd", "01678-112233", "Chattogram", "Steel and hardware wholesale"],
      ["Narail Agro Foods", "Tanvir Hasan", "tanvir@narailagro.com", "01912-778899", "Narail", "Rice and lentil processing"],
      ["Sylhet Tea Corner", "Priya Das", "priya@sylhetteacorner.com", "01755-667788", "Sylhet", "Tea retail and café"],
      ["Khulna Print Works", "Suman Roy", "suman@khulnaprint.com.bd", "01552-334455", "Khulna", "Printing and packaging"],
      ["Rajshahi Silk Emporium", "Farhana Islam", "farhana@rajshahisilk.com", "01303-990011", "Rajshahi", "Silk garments retail"],
      ["Barisal Marine Supplies", "Kamal Hossain", "kamal@barisalmarine.com", "01788-221100", "Barisal", "Boat parts and marine gear"],
      ["Gazipur Knitwear Ltd.", "Engr. Rezaul Karim", "rezaul@gazipurknit.com", "01841-556677", "Gazipur", "Knit garments manufacturer"],
      ["Mymensingh Dairy Farm", "Nasrin Sultana", "nasrin@mymdairy.com", "01933-889900", "Mymensingh", "Dairy production and distribution"],
      ["Cumilla Electronics", "Arif Chowdhury", "arif@cumillaelectronics.com", "01611-223344", "Cumilla", "Electronics retail and service"],
      ["Rangpur Furniture House", "Belal Ahmed", "belal@rangpurfurniture.com", "01722-445511", "Rangpur", "Furniture making and retail"],
      ["Narayanganj Textile Mills", "Shahidul Islam", "shahidul@nganjtextile.com.bd", "01866-778822", "Narayanganj", "Textile dyeing and finishing"],
      ["Cox's Bazar Beach Resort", "Mizanur Rahman", "mizan@coxsbeachresort.com", "01551-990033", "Cox's Bazar", "Hotel and hospitality"]
    ];
    var customers = custSeed.map(function (c, i) {
      return { id: "cust_" + (i + 1), name: c[0], contact: c[1], email: c[2], phone: c[3],
               city: c[4], note: c[5], created: todayISO(-170 + i * 6) };
    });
    function inv(n, cust, issueOff, dueOff, status, items, vat, discount, paidOff) {
      return { id: "inv_" + n, num: "INV-" + String(1000 + n), customerId: "cust_" + cust,
        issue: todayISO(issueOff), due: todayISO(dueOff), status: status,
        items: items.map(function (it) { return { desc: it[0], qty: it[1], rate: it[2] }; }),
        vat: vat, discount: discount || 0, notes: "Payment by bank transfer or bKash. Thank you for your business.",
        paidDate: paidOff == null ? null : todayISO(paidOff) };
    }
    var invoices = [
      inv(1, 1, -168, -138, "paid", [["Cotton yarn, 40s (kg)", 320, 285], ["Delivery within Dhaka", 1, 2500]], 5, 0, -140),
      inv(2, 2, -160, -130, "paid", [["Rice, miniket 25kg sacks", 120, 1450], ["Soybean oil, 5L bottles", 200, 920]], 5, 5000, -132),
      inv(3, 9, -152, -122, "paid", [["Knitted fabric, single jersey (kg)", 850, 410]], 5, 0, -125),
      inv(4, 3, -145, -115, "paid", [["MS rod 12mm (ton)", 6, 96500], ["Binding wire (kg)", 400, 118]], 5, 0, -118),
      inv(5, 6, -138, -108, "paid", [["Packaging boxes, printed (pcs)", 5000, 34], ["Design and plate charge", 1, 8500]], 5, 0, -110),
      inv(6, 4, -130, -100, "paid", [["Lentils, masoor (kg)", 1500, 132], ["Mustard oil, 1L bottles", 600, 285]], 5, 3000, -104),
      inv(7, 13, -121, -91, "paid", [["Dyed fabric finishing (kg)", 2200, 96]], 5, 0, -95),
      inv(8, 2, -112, -82, "paid", [["Sugar, refined (kg)", 2000, 118], ["Salt, iodised 1kg packs", 1000, 42]], 5, 0, -84),
      inv(9, 7, -104, -74, "paid", [["Silk sarees, Rajshahi weave (pcs)", 60, 4850]], 5, 6000, -78),
      inv(10, 10, -96, -66, "paid", [["Pasteurised milk, 1L (cartons)", 900, 78], ["Yoghurt cups 400g (pcs)", 1200, 55]], 5, 0, -70),
      inv(11, 1, -88, -58, "paid", [["Polyester thread cones (pcs)", 2400, 145], ["Buttons, assorted (gross)", 300, 210]], 5, 0, -61),
      inv(12, 11, -79, -49, "paid", [["LED televisions 32 inch (pcs)", 24, 21500], ["Installation service", 24, 800]], 5, 10000, -52),
      inv(13, 14, -70, -40, "paid", [["Monthly laundry service", 1, 68000], ["Housekeeping supplies", 1, 24500]], 5, 0, -44),
      inv(14, 5, -62, -32, "paid", [["Sylhet garden tea, 500g packs", 800, 340]], 5, 0, -35),
      inv(15, 12, -54, -24, "paid", [["Office desks, teak finish (pcs)", 14, 18500], ["Chairs, cushioned (pcs)", 28, 6400]], 5, 8000, -27),
      inv(16, 9, -46, -16, "sent", [["Knitted fabric, rib 1x1 (kg)", 640, 435]], 5, 0, null),
      inv(17, 8, -41, -11, "sent", [["Marine rope, nylon (m)", 1800, 96], ["Anchor chain (kg)", 260, 310]], 5, 0, null),
      inv(18, 3, -38, -8, "sent", [["Angle bar 50mm (ton)", 4, 91200]], 5, 0, null),
      inv(19, 2, -33, -3, "sent", [["Atta, 2kg packs", 1500, 118], ["Eggs, trays of 30", 400, 360]], 5, 4000, null),
      inv(20, 6, -26, 4, "sent", [["Flyers A5, 4-colour (pcs)", 10000, 6], ["Banners 6x3 ft (pcs)", 12, 1450]], 5, 0, null),
      inv(21, 13, -19, 11, "sent", [["Dyed fabric finishing (kg)", 1950, 98]], 5, 0, null),
      inv(22, 10, -12, 18, "sent", [["Pasteurised milk, 1L (cartons)", 950, 79], ["Butter 200g packs", 500, 165]], 5, 0, null),
      inv(23, 7, -6, 24, "draft", [["Silk scarves (pcs)", 120, 1250]], 5, 0, null),
      inv(24, 14, -3, 27, "draft", [["Monthly laundry service", 1, 68000], ["Pool chemicals and supplies", 1, 18200]], 5, 0, null),
      inv(25, 1, -95, -65, "void", [["Cotton yarn, 30s (kg)", 200, 262]], 5, 0, null)
    ];
    function exp(n, off, title, cat, amount, vendor, status, dueOff) {
      return { id: "exp_" + n, date: todayISO(off), title: title, category: cat, amount: amount,
        vendor: vendor, status: status || "paid", due: dueOff == null ? null : todayISO(dueOff),
        method: ["Bank transfer", "bKash", "Cash", "Card"][n % 4] };
    }
    var expenses = [
      exp(1, -165, "Office rent — Motijheel", "Rent", 45000, "Motijheel Commercial Complex"),
      exp(2, -164, "Staff salaries", "Salaries", 186000, "Payroll"),
      exp(3, -158, "Inventory purchase — yarn and thread", "Inventory", 148500, "Narayanganj Textile Mills"),
      exp(4, -150, "Electricity bill (DESCO)", "Utilities", 18450, "DESCO"),
      exp(5, -143, "Delivery van fuel and tolls", "Transport", 22700, "Padma Oil filling station"),
      exp(6, -136, "Office rent — Motijheel", "Rent", 45000, "Motijheel Commercial Complex"),
      exp(7, -135, "Staff salaries", "Salaries", 186000, "Payroll"),
      exp(8, -128, "Facebook and Google ads", "Marketing", 32000, "Meta / Google"),
      exp(9, -121, "Inventory purchase — grocery stock", "Inventory", 212000, "Karwan Bazar wholesalers"),
      exp(10, -114, "Internet and mobile bills", "Internet & Phone", 6850, "Link3 / Grameenphone"),
      exp(11, -107, "Office rent — Motijheel", "Rent", 45000, "Motijheel Commercial Complex"),
      exp(12, -106, "Staff salaries", "Salaries", 192000, "Payroll"),
      exp(13, -99, "Packaging materials", "Inventory", 38600, "Khulna Print Works"),
      exp(14, -92, "Accounting software and cloud tools", "Software", 7400, "Software subscriptions"),
      exp(15, -85, "Water and gas bills", "Utilities", 9120, "WASA / Titas Gas"),
      exp(16, -78, "Office rent — Motijheel", "Rent", 45000, "Motijheel Commercial Complex"),
      exp(17, -77, "Staff salaries", "Salaries", 192000, "Payroll"),
      exp(18, -70, "Courier charges — nationwide delivery", "Transport", 16450, "Pathao Courier"),
      exp(19, -63, "Inventory purchase — steel stock", "Inventory", 268000, "Chattogram Steel House"),
      exp(20, -56, "Trade fair stall — Dhaka", "Marketing", 55000, "Dhaka Trade Fair"),
      exp(21, -49, "Office rent — Motijheel", "Rent", 45000, "Motijheel Commercial Complex"),
      exp(22, -48, "Staff salaries", "Salaries", 198000, "Payroll"),
      exp(23, -41, "Office supplies and printing", "Office Supplies", 8930, "Stationery House, Nilkhet"),
      exp(24, -34, "Bank charges and LC fees", "Bank Charges", 12760, "City Bank"),
      exp(25, -27, "Inventory purchase — dairy and grocery", "Inventory", 96400, "Mymensingh Dairy Farm"),
      exp(26, -20, "Office rent — Motijheel", "Rent", 45000, "Motijheel Commercial Complex"),
      exp(27, -19, "Staff salaries", "Salaries", 198000, "Payroll"),
      exp(28, -12, "Electricity bill (DESCO)", "Utilities", 19840, "DESCO"),
      exp(29, -5, "Delivery van servicing", "Transport", 14500, "Navana Service Centre"),
      exp(30, -2, "Office rent — Motijheel (next month)", "Rent", 45000, "Motijheel Commercial Complex", "unpaid", 6),
      exp(31, -1, "Internet and mobile bills", "Internet & Phone", 7150, "Link3 / Grameenphone", "unpaid", 4),
      exp(32, 0, "VAT return filing fee", "Professional Fees", 15000, "Hasan & Associates, CA", "unpaid", 9)
    ];
    return { customers: customers, invoices: invoices, expenses: expenses,
             openingBalance: 385000, invoiceSeq: 1026, seededAt: todayISO(0) };
  }

  /* ---------- invoice maths ---------- */
  function invoiceTotals(inv) {
    var sub = inv.items.reduce(function (s, it) { return s + (Number(it.qty) || 0) * (Number(it.rate) || 0); }, 0);
    var discount = Math.min(Number(inv.discount) || 0, sub);
    var taxable = sub - discount;
    var vatAmt = taxable * (Number(inv.vat) || 0) / 100;
    return { subtotal: sub, discount: discount, vatAmt: vatAmt, total: taxable + vatAmt };
  }
  function displayStatus(inv) {
    if (inv.status === "sent" && inv.due < todayISO(0)) return "overdue";
    return inv.status;
  }
  function statusPill(inv) {
    var s = displayStatus(inv);
    var label = { paid: "Paid", sent: "Sent", overdue: "Overdue", draft: "Draft", void: "Void" }[s] || s;
    return '<span class="pill ' + s + '">' + label + "</span>";
  }
  function customerName(data, id) {
    var c = data.customers.filter(function (x) { return x.id === id; })[0];
    return c ? c.name : "Unknown customer";
  }

  /* ---------- toast + modal ---------- */
  var toastTimer = null;
  function toast(msg, isError) {
    var t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
    t.textContent = msg; t.className = "show" + (isError ? " error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = ""; }, 3600);
  }
  function openModal(id) { var m = document.getElementById(id); if (m) m.classList.add("open"); }
  function closeModal(id) { var m = document.getElementById(id); if (m) m.classList.remove("open"); }
  document.addEventListener("click", function (e) {
    if (e.target.classList && e.target.classList.contains("modal-back")) e.target.classList.remove("open");
    var closer = e.target.closest ? e.target.closest("[data-close]") : null;
    if (closer) closeModal(closer.getAttribute("data-close"));
  });

  /* ---------- form validation helpers ---------- */
  function fieldError(input, msg) {
    input.classList.add("invalid");
    var err = input.parentElement.querySelector(".err");
    if (!err) { err = document.createElement("div"); err.className = "err"; input.parentElement.appendChild(err); }
    err.textContent = msg; err.classList.add("show");
    input.addEventListener("input", function clear() {
      input.classList.remove("invalid"); err.classList.remove("show");
      input.removeEventListener("input", clear);
    });
    return false;
  }
  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim()); }

  /* ---------- theme ---------- */
  function applyTheme() {
    var t = read(LS.theme, "light");
    document.documentElement.setAttribute("data-theme", t);
    document.querySelectorAll("[data-theme-btn]").forEach(function (b) {
      b.textContent = t === "dark" ? "☀ Light" : "☾ Dark";
    });
  }
  function toggleTheme() {
    var t = read(LS.theme, "light") === "dark" ? "light" : "dark";
    write(LS.theme, t); applyTheme();
  }

  /* ---------- chrome: public header + app sidebar ---------- */
  var PLANS = {
    starter: { name: "Starter", monthly: 499 },
    growth: { name: "Growth", monthly: 999 },
    pro: { name: "Pro", monthly: 1999 }
  };
  function logout() {
    localStorage.removeItem(LS.session);
    toast("You have been signed out.");
    setTimeout(function () { location.href = "index.html"; }, 450);
  }
  function initChrome() {
    applyTheme();
    document.querySelectorAll("[data-theme-btn]").forEach(function (b) {
      b.addEventListener("click", toggleTheme);
    });
    var burger = document.getElementById("burger");
    if (burger) burger.addEventListener("click", function () {
      document.getElementById("mainnav").classList.toggle("open");
    });
    var page = document.body.getAttribute("data-page") || "";
    document.querySelectorAll("nav.main a, .side-link").forEach(function (a) {
      if (a.getAttribute("data-nav") === page) a.classList.add("active");
    });
    var user = currentUser();
    var authArea = document.getElementById("authArea");
    if (authArea) {
      authArea.innerHTML = user
        ? '<a class="btn btn-primary btn-sm" href="dashboard.html">Open dashboard</a>'
        : '<a class="btn btn-ghost btn-sm" href="login.html">Log in</a> ' +
          '<a class="btn btn-primary btn-sm" href="signup.html">Start free</a>';
    }
    document.querySelectorAll("[data-logout]").forEach(function (b) {
      b.addEventListener("click", logout);
    });
    if (user) {
      document.querySelectorAll("[data-biz-name]").forEach(function (el) { el.textContent = user.biz; });
      document.querySelectorAll("[data-owner-name]").forEach(function (el) { el.textContent = user.owner; });
      document.querySelectorAll("[data-plan-name]").forEach(function (el) {
        el.textContent = (PLANS[user.plan] || PLANS.growth).name + " plan";
      });
    }
    var yearEls = document.querySelectorAll("[data-year]");
    yearEls.forEach(function (el) { el.textContent = new Date().getFullYear(); });
  }
  function requireAuth() {
    var user = currentUser();
    if (!user) {
      sessionStorage.setItem("ledgerly_after_login", location.pathname.split("/").pop() || "dashboard.html");
      location.href = "login.html";
      return null;
    }
    return user;
  }

  /* ---------- SVG bar chart (grouped) ---------- */
  function groupedBarChart(labels, seriesA, seriesB, nameA, nameB) {
    var W = 720, H = 280, padL = 58, padB = 34, padT = 14;
    var max = Math.max.apply(null, seriesA.concat(seriesB).concat([1])) * 1.15;
    var plotW = W - padL - 12, plotH = H - padB - padT;
    var groupW = plotW / labels.length, barW = Math.min(30, groupW / 2 - 6);
    var out = ['<svg viewBox="0 0 ' + W + " " + H + '" width="100%" role="img" aria-label="' +
      esc(nameA) + " versus " + esc(nameB) + ' by month">'];
    for (var g = 0; g <= 4; g++) {
      var y = padT + plotH - plotH * g / 4;
      out.push('<line x1="' + padL + '" y1="' + y + '" x2="' + (W - 12) + '" y2="' + y +
        '" stroke="var(--line)" stroke-dasharray="3 4"/>');
      out.push('<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)">' +
        esc(moneyShort(max * g / 4)) + "</text>");
    }
    labels.forEach(function (lab, i) {
      var cx = padL + groupW * i + groupW / 2;
      [["var(--emerald)", seriesA[i], cx - barW - 2], ["var(--navy2)", seriesB[i], cx + 2]].forEach(function (b) {
        var h = Math.max(2, plotH * b[1] / max);
        out.push('<rect x="' + b[2] + '" y="' + (padT + plotH - h) + '" width="' + barW + '" height="' + h +
          '" rx="4" fill="' + b[0] + '"><title>' + esc(lab) + ": " + esc(money(b[1])) + "</title></rect>");
      });
      out.push('<text x="' + cx + '" y="' + (H - 10) + '" text-anchor="middle" font-size="11.5" fill="var(--muted)">' +
        esc(lab) + "</text>");
    });
    out.push("</svg>");
    return out.join("");
  }

  function downloadCSV(filename, rows) {
    var csv = rows.map(function (r) {
      return r.map(function (c) {
        var s = String(c == null ? "" : c);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(",");
    }).join("\n");
    var blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

  window.Ledgerly = {
    LS: LS, read: read, write: write, uid: uid, esc: esc, money: money, moneyShort: moneyShort,
    todayISO: todayISO, fmtDate: fmtDate, monthKey: monthKey, monthLabel: monthLabel, lastMonths: lastMonths,
    hashPassword: hashPassword, newSalt: newSalt, users: users, saveUsers: saveUsers,
    currentUser: currentUser, loadData: loadData, saveData: saveData, seedData: seedData,
    invoiceTotals: invoiceTotals, displayStatus: displayStatus, statusPill: statusPill,
    customerName: customerName, toast: toast, openModal: openModal, closeModal: closeModal,
    fieldError: fieldError, validEmail: validEmail, PLANS: PLANS, logout: logout,
    initChrome: initChrome, requireAuth: requireAuth, groupedBarChart: groupedBarChart,
    downloadCSV: downloadCSV
  };
  document.addEventListener("DOMContentLoaded", initChrome);
})();
