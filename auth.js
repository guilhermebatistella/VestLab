// LOGIN FIXO (por enquanto)
const fixedEmail = "admin@vestlab.com";
const fixedPassword = "123456";

// PÁGINAS PROTEGIDAS (precisa estar logado)
const protectedPages = [
  "dashboard.html",
  "DASHBOARD.html",
  "calendario.html"
];

// Página atual (somente o nome do arquivo)
const current = (window.location.pathname.split("/").pop() || "").toLowerCase();

// Se estiver numa página protegida e NÃO estiver logado, manda pro login
if (protectedPages.map(p => p.toLowerCase()).includes(current)) {
  if (localStorage.getItem("loggedIn") !== "true") {
    window.location.href = "login.html";
  }
}

// FORM LOGIN (login.html)
const form = document.getElementById("loginForm");

if (form) {
  form.addEventListener("submit", function(e) {
    e.preventDefault();

    const email = (document.getElementById("email")?.value || "").trim();
    const password = document.getElementById("password")?.value || "";

    if (email === fixedEmail && password === fixedPassword) {
      localStorage.setItem("loggedIn", "true");
      // Padroniza para o seu arquivo real
      window.location.href = "DASHBOARD.html";
    } else {
      const err = document.getElementById("error-msg");
      if (err) err.innerText = "Email ou senha incorretos.";
    }
  });
}

// LOGOUT
function logout() {
  localStorage.removeItem("loggedIn");
  window.location.href = "index.html";
}