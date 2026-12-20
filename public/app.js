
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

    if (url === "/api/login" && d.user) {
      if (d.user.role === "owner") {
        window.location.href = "/owner.html";
      } else {
        window.location.href = "/dashboard.html";
      }
      return;
    }

    msg.textContent = "Account created. Please sign in.";

  } catch (err) {
    msg.textContent = "Connection error. Please try again.";
  }
}
