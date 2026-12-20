
function show(id) {
  document.querySelectorAll("#shop form").forEach(x =>
    x.classList.add("hidden")
  );
  document.getElementById(id).classList.remove("hidden");
}

async function submitAuth(e, url) {
  e.preventDefault();

  const msg = document.getElementById("msg");
  const body = Object.fromEntries(new FormData(e.target));

  try {
    const r = await fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    const d = await r.json();

    if (!r.ok) {
      msg.textContent = d.error || "Login failed.";
      return;
    }

    if (url === "/api/login") {
      if (d.user.role === "owner") {
        location.href = "/owner.html";
      } else if (d.user.role === "reseller") {
        location.href = "/reseller.html";
      } else {
        location.href = "/";
        msg.textContent = "Customer login successful.";
      }
      return;
    }

    msg.textContent = "Account created. Please login.";
    show("login");

  } catch {
    msg.textContent = "Connection error.";
  }
}
