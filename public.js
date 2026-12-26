/* Ledgerly public pages: pricing, auth, contact, FAQ */
(function () {
  "use strict";
  var L = window.Ledgerly;
  var page = document.body.getAttribute("data-page");

  /* ---------- pricing ---------- */
  if (page === "pricing") {
    var yearly = false;
    var sw = document.getElementById("billingSwitch");
    function renderPrices() {
      document.querySelectorAll("[data-plan-card]").forEach(function (card) {
        var key = card.getAttribute("data-plan-card");
        var m = L.PLANS[key].monthly;
        var priceEl = card.querySelector(".price-num");
        var perEl = card.querySelector(".price-per");
        var noteEl = card.querySelector(".price-note");
        if (yearly) {
          priceEl.textContent = "৳" + Math.round(m * 10 / 12).toLocaleString("en-IN");
          perEl.textContent = "/ month, billed yearly";
          noteEl.textContent = "৳" + (m * 10).toLocaleString("en-IN") + " per year — two months free";
        } else {
          priceEl.textContent = "৳" + m.toLocaleString("en-IN");
          perEl.textContent = "/ month";
          noteEl.textContent = "Billed monthly, cancel anytime";
        }
      });
      document.getElementById("monthlyLabel").style.opacity = yearly ? ".55" : "1";
      document.getElementById("yearlyLabel").style.opacity = yearly ? "1" : ".55";
      sw.classList.toggle("yearly", yearly);
      sw.setAttribute("aria-checked", String(yearly));
    }
    sw.addEventListener("click", function () { yearly = !yearly; renderPrices(); });
    renderPrices();
    document.querySelectorAll("[data-choose-plan]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-choose-plan");
        var user = L.currentUser();
        if (user) {
          var list = L.users();
          list.forEach(function (u) { if (u.id === user.id) { u.plan = key; u.billing = yearly ? "yearly" : "monthly"; } });
          L.saveUsers(list);
          L.toast("Your workspace is now on the " + L.PLANS[key].name + " plan (" + (yearly ? "yearly" : "monthly") + " billing).");
          setTimeout(function () { location.href = "dashboard.html"; }, 700);
        } else {
          L.write(L.LS.plan, { plan: key, billing: yearly ? "yearly" : "monthly" });
          location.href = "signup.html";
        }
      });
    });
  }

  /* ---------- signup ---------- */
  if (page === "signup") {
    var chosen = L.read(L.LS.plan, { plan: "growth", billing: "monthly" });
    var planSel = document.getElementById("suPlan");
    planSel.value = chosen.plan;
    var note = document.getElementById("planNote");
    function showNote() {
      var p = L.PLANS[planSel.value];
      note.textContent = p.name + " plan — ৳" + p.monthly.toLocaleString("en-IN") +
        "/month (" + chosen.billing + " billing). First 14 days free, no card needed.";
    }
    planSel.addEventListener("change", showNote); showNote();
    document.getElementById("signupForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var biz = document.getElementById("suBiz"), owner = document.getElementById("suOwner"),
          email = document.getElementById("suEmail"), pw = document.getElementById("suPw"),
          pw2 = document.getElementById("suPw2"), type = document.getElementById("suType"),
          agree = document.getElementById("suAgree");
      var ok = true;
      if (biz.value.trim().length < 2) ok = L.fieldError(biz, "Enter your business name.");
      if (owner.value.trim().length < 2) ok = L.fieldError(owner, "Enter your full name.");
      if (!L.validEmail(email.value)) ok = L.fieldError(email, "Enter a valid email address.");
      if (pw.value.length < 8) ok = L.fieldError(pw, "Password must be at least 8 characters.");
      if (pw2.value !== pw.value) ok = L.fieldError(pw2, "Passwords do not match.");
      if (!type.value) ok = L.fieldError(type, "Choose your business type.");
      if (!ok) return;
      if (!agree.checked) { L.toast("Please accept the terms to continue.", true); return; }
      var list = L.users();
      if (list.some(function (u) { return u.email === email.value.trim().toLowerCase(); })) {
        L.fieldError(email, "An account with this email already exists. Log in instead.");
        return;
      }
      var salt = L.newSalt();
      L.hashPassword(salt, pw.value).then(function (hash) {
        var user = { id: L.uid("user"), biz: biz.value.trim(), owner: owner.value.trim(),
          email: email.value.trim().toLowerCase(), type: type.value, plan: planSel.value,
          billing: chosen.billing, salt: salt, hash: hash, created: L.todayISO(0) };
        list.push(user); L.saveUsers(list);
        L.saveData(user.id, L.seedData());
        L.write(L.LS.session, user.id);
        L.toast("Welcome to Ledgerly, " + user.owner.split(" ")[0] + "! Your " + user.biz + " workspace is ready.");
        setTimeout(function () { location.href = "dashboard.html"; }, 800);
      });
    });
  }

  /* ---------- login ---------- */
  if (page === "login") {
    if (L.currentUser()) location.href = "dashboard.html";
    document.getElementById("loginForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var email = document.getElementById("liEmail"), pw = document.getElementById("liPw");
      var ok = true;
      if (!L.validEmail(email.value)) ok = L.fieldError(email, "Enter a valid email address.");
      if (!pw.value) ok = L.fieldError(pw, "Enter your password.");
      if (!ok) return;
      var user = L.users().filter(function (u) {
        return u.email === email.value.trim().toLowerCase();
      })[0];
      if (!user) { L.fieldError(email, "No Ledgerly account found for this email."); return; }
      L.hashPassword(user.salt, pw.value).then(function (hash) {
        if (hash !== user.hash) { L.fieldError(pw, "Incorrect password. Try again or reset it below."); return; }
        L.write(L.LS.session, user.id);
        L.toast("Welcome back, " + user.owner.split(" ")[0] + ".");
        var next = sessionStorage.getItem("ledgerly_after_login") || "dashboard.html";
        sessionStorage.removeItem("ledgerly_after_login");
        setTimeout(function () { location.href = next; }, 600);
      });
    });
  }

  /* ---------- forgot password ---------- */
  if (page === "forgot") {
    var step1 = document.getElementById("forgotStep1"), step2 = document.getElementById("forgotStep2");
    var resetEmail = "";
    step1.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = document.getElementById("fpEmail");
      if (!L.validEmail(email.value)) { L.fieldError(email, "Enter a valid email address."); return; }
      var user = L.users().filter(function (u) { return u.email === email.value.trim().toLowerCase(); })[0];
      if (!user) { L.fieldError(email, "No Ledgerly account found for this email."); return; }
      resetEmail = user.email;
      var code = String(Math.floor(100000 + Math.random() * 900000));
      var codes = L.read(L.LS.reset, {});
      codes[resetEmail] = { code: code, expires: Date.now() + 15 * 60 * 1000 };
      L.write(L.LS.reset, codes);
      document.getElementById("codeNotice").innerHTML =
        "We sent a 6-digit reset code to <b>" + L.esc(resetEmail) + "</b>. " +
        "Your code for this workspace is <b style='font-size:1.2rem;letter-spacing:3px'>" + code +
        "</b> — it expires in 15 minutes.";
      step1.style.display = "none"; step2.style.display = "block";
      L.toast("Reset code sent to " + resetEmail + ".");
    });
    step2.addEventListener("submit", function (e) {
      e.preventDefault();
      var codeIn = document.getElementById("fpCode"), pw = document.getElementById("fpPw"),
          pw2 = document.getElementById("fpPw2");
      var codes = L.read(L.LS.reset, {});
      var rec = codes[resetEmail];
      if (!rec || rec.expires < Date.now()) { L.fieldError(codeIn, "This code has expired. Request a new one."); return; }
      if (codeIn.value.trim() !== rec.code) { L.fieldError(codeIn, "That code does not match. Check and try again."); return; }
      if (pw.value.length < 8) { L.fieldError(pw, "Password must be at least 8 characters."); return; }
      if (pw2.value !== pw.value) { L.fieldError(pw2, "Passwords do not match."); return; }
      var list = L.users(), salt = L.newSalt();
      L.hashPassword(salt, pw.value).then(function (hash) {
        list.forEach(function (u) { if (u.email === resetEmail) { u.salt = salt; u.hash = hash; } });
        L.saveUsers(list);
        delete codes[resetEmail]; L.write(L.LS.reset, codes);
        L.toast("Password updated. Log in with your new password.");
        setTimeout(function () { location.href = "login.html"; }, 800);
      });
    });
  }

  /* ---------- contact ---------- */
  if (page === "contact") {
    document.getElementById("contactForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("ctName"), email = document.getElementById("ctEmail"),
          topic = document.getElementById("ctTopic"), msg = document.getElementById("ctMsg");
      var ok = true;
      if (name.value.trim().length < 2) ok = L.fieldError(name, "Enter your name.");
      if (!L.validEmail(email.value)) ok = L.fieldError(email, "Enter a valid email address.");
      if (msg.value.trim().length < 10) ok = L.fieldError(msg, "Tell us a little more (at least 10 characters).");
      if (!ok) return;
      var messages = L.read(L.LS.messages, []);
      messages.push({ id: L.uid("msg"), name: name.value.trim(), email: email.value.trim(),
        topic: topic.value, message: msg.value.trim(), at: new Date().toISOString() });
      L.write(L.LS.messages, messages);
      e.target.reset();
      L.toast("Message sent. Our Dhaka support team replies within one working day.");
    });
  }

  /* ---------- FAQ accordion ---------- */
  if (page === "faq" || page === "landing") {
    document.querySelectorAll(".faq-q").forEach(function (q) {
      q.addEventListener("click", function () {
        var item = q.parentElement, wasOpen = item.classList.contains("open");
        item.parentElement.querySelectorAll(".faq-item").forEach(function (i) { i.classList.remove("open"); });
        if (!wasOpen) item.classList.add("open");
      });
    });
  }
})();
