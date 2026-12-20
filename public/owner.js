
async function api(url, opts = {}) {
  const r = await fetch(url, {
    ...opts,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(opts.headers || {})
    }
  });

  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Request failed");
  return d;
}

async function ownerLogin(e) {
  e.preventDefault();

  try {
    const body = Object.fromEntries(new FormData(e.target));
    const d = await api("/api/login", {
      method: "POST",
      body: JSON.stringify(body)
    });

    if (d.user.role !== "owner") {
      throw Error("This account is not an owner.");
    }

    document.getElementById("ownerLogin").classList.add("hidden");
    document.getElementById("dashboard").classList.remove("hidden");

    showTab("generator");
    await loadUsers();
    await loadProducts();

  } catch (x) {
    document.getElementById("ownerMsg").textContent = x.message;
  }
}

function showTab(name) {
  ["generator", "management", "overview"].forEach(id => {
    document.getElementById(id).classList.toggle("hidden", id !== name);
  });
}

async function generateReseller() {
  const msg = document.getElementById("resellerMsg");
  const result = document.getElementById("generatedResult");

  msg.textContent = "Creating reseller account...";
  result.classList.add("hidden");

  const random = Math.random().toString(36).slice(2, 9);
  const email = `reseller-${Date.now()}-${random}@elitepanel.shop`;
  const password = "EL" + Math.random().toString(36).slice(2, 10) + "A9!";

  try {
    const d = await api("/api/owner/resellers", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });

    document.getElementById("generatedEmail").value = d.user.email;
    document.getElementById("generatedPassword").value = password;

    result.classList.remove("hidden");
    msg.textContent = "Reseller account created successfully.";
    await loadUsers();

  } catch (e) {
    msg.textContent = e.message;
  }
}

async function copyCredentials() {
  const email = document.getElementById("generatedEmail").value;
  const password = document.getElementById("generatedPassword").value;

  try {
    await navigator.clipboard.writeText(
      `Email: ${email}\nPassword: ${password}`
    );
    alert("Credentials copied.");
  } catch {
    alert("Copy not available. Please copy manually.");
  }
}

async function loadUsers() {
  try {
    const d = await api("/api/owner/users");

    document.getElementById("userCount").textContent = d.users.length;

    document.getElementById("users").innerHTML =
      "<table><tr><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr>" +
      d.users.map(u => `
        <tr>
          <td>${esc(u.email)}</td>
          <td>${esc(u.role)}</td>
          <td>${u.active ? "Active" : "Disabled"}</td>
          <td>${u.role === "owner" ? "—" :
            `<button onclick="toggleUser(${u.id},${!u.active})">
              ${u.active ? "Disable" : "Enable"}
            </button>`}
          </td>
        </tr>`).join("") +
      "</table>";

  } catch (e) {
    document.getElementById("users").textContent = e.message;
  }
}

async function toggleUser(id, active) {
  try {
    await api("/api/owner/users/" + id, {
      method: "PATCH",
      body: JSON.stringify({ active })
    });
    await loadUsers();
  } catch (e) {
    alert(e.message);
  }
}

async function saveProduct(e) {
  e.preventDefault();

  try {
    await api("/api/owner/products", {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(new FormData(e.target)))
    });

    e.target.reset();
    await loadProducts();
    alert("Product saved.");

  } catch (x) {
    alert(x.message);
  }
}

async function loadProducts() {
  try {
    const d = await api("/api/owner/products");

    document.getElementById("productCount").textContent = d.products.length;

    document.getElementById("products").innerHTML =
      "<table><tr><th>Product</th><th>Plan ID</th><th>Customer</th><th>Reseller</th><th>Status</th><th>Action</th></tr>" +
      d.products.map(p => `
        <tr>
          <td>${esc(p.name)}</td>
          <td>${esc(p.provider_plan_id || "—")}</td>
          <td>${p.customer_price}</td>
          <td>${p.reseller_price}</td>
          <td>${p.enabled ? "On" : "Off"}</td>
          <td>
            <button onclick="toggleProduct(${p.id},${!p.enabled})">
              ${p.enabled ? "Turn off" : "Turn on"}
            </button>
          </td>
        </tr>`).join("") +
      "</table>";

  } catch (e) {
    document.getElementById("products").textContent = e.message;
  }
}

async function toggleProduct(id, enabled) {
  try {
    await api("/api/owner/products/" + id, {
      method: "PATCH",
      body: JSON.stringify({ enabled })
    });
    await loadProducts();
  } catch (e) {
    alert(e.message);
  }
}

async function providerCheck() {
  const out = document.getElementById("providerData");

  try {
    const d = await api("/api/owner/provider/dashboard");
    out.textContent = JSON.stringify(d, null, 2);
    document.getElementById("providerStatus").textContent = "Connected";
  } catch (e) {
    out.textContent = e.message;
    document.getElementById("providerStatus").textContent = "Check settings";
  }
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}
