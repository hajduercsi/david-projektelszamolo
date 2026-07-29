const SUPABASE_URL = "https://eeepyscpunpunqzjlgni.supabase.co";
const SUPABASE_KEY = "sb_publishable_2KeQnB0wOyLI2iDenTsu2g_m7_GDpQO";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const $ = (id) => document.getElementById(id);

const fmt = new Intl.NumberFormat("hu-HU", {
  style: "currency",
  currency: "HUF",
  maximumFractionDigits: 0
});

let workers = [];
let projects = [];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function showMessage(element, text, ok = false) {
  element.textContent = text;
  element.classList.toggle("ok", ok);
}

async function boot() {
  $("workDate").value = todayIso();
  $("costDate").value = todayIso();

  const {
    data: { session }
  } = await db.auth.getSession();

  if (session) {
    await enterApp(session.user);
  } else {
    showLogin();
  }

  db.auth.onAuthStateChange(async (_event, session) => {
    if (session) {
      await enterApp(session.user);
    } else {
      showLogin();
    }
  });
}

function showLogin() {
  $("loginView").classList.remove("hidden");
  $("appView").classList.add("hidden");
  $("logoutBtn").classList.add("hidden");
  $("userLabel").textContent = "Nincs bejelentkezve";
}

async function enterApp(user) {
  $("loginView").classList.add("hidden");
  $("appView").classList.remove("hidden");
  $("logoutBtn").classList.remove("hidden");
  $("userLabel").textContent = user.email || "Bejelentkezve";

  await Promise.all([
    loadWorkers(),
    loadProjects()
  ]);

  await loadDashboard();
}

$("loginBtn").addEventListener("click", async () => {
  const email = $("emailInput").value.trim();
  const password = $("passwordInput").value;

  if (!email || !password) {
    showMessage(
      $("loginMessage"),
      "Add meg az e-mail-címet és a jelszót."
    );
    return;
  }

  $("loginBtn").disabled = true;
  showMessage($("loginMessage"), "Belépés...");

  const { error } = await db.auth.signInWithPassword({
    email,
    password
  });

  $("loginBtn").disabled = false;

  if (error) {
    showMessage(
      $("loginMessage"),
      "Sikertelen belépés: " + error.message
    );
  } else {
    showMessage($("loginMessage"), "");
  }
});

$("passwordInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    $("loginBtn").click();
  }
});

$("logoutBtn").addEventListener("click", async () => {
  await db.auth.signOut();
});

document.querySelectorAll(".tab").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((item) => {
      item.classList.remove("active");
    });

    document.querySelectorAll(".panel").forEach((panel) => {
      panel.classList.remove("active-panel");
    });

    button.classList.add("active");
    $(button.dataset.target).classList.add("active-panel");
  });
});

async function loadWorkers() {
  const { data, error } = await db
    .from("dolgozok")
    .select("*")
    .eq("aktiv", true)
    .order("id");

  if (error) {
    throw error;
  }

  workers = data || [];
  renderWorkerRows();
}

function renderWorkerRows() {
  const container = $("workerRows");
  container.innerHTML = "";

  workers.forEach((worker) => {
    const row = $("workerTemplate")
      .content
      .firstElementChild
      .cloneNode(true);

    row.dataset.workerId = worker.id;
    row.dataset.dailyRate = worker.napi_dij;

    row.querySelector(".worker-name").textContent = worker.nev;

    const typeSelect = row.querySelector(".worker-type");
    const customInput = row.querySelector(".worker-custom");
    const priceDisplay = row.querySelector(".worker-price");

    function updatePrice() {
      const type = typeSelect.value;

      customInput.classList.toggle(
        "hidden",
        type !== "Egyedi díj"
      );

      let amount = 0;

      if (type === "Teljes nap") {
        amount = Number(worker.napi_dij);
      }

      if (type === "Fél nap") {
        amount = Number(worker.napi_dij) / 2;
      }

      if (type === "Egyedi díj") {
        amount = Number(customInput.value || 0);
      }

      priceDisplay.textContent = amount
        ? fmt.format(amount)
        : "";
    }

    typeSelect.addEventListener("change", updatePrice);
    customInput.addEventListener("input", updatePrice);

    updatePrice();
    container.appendChild(row);
  });
}

async function loadProjects() {
  const { data, error } = await db
    .from("projektek")
    .select("*")
    .order("letrehozva", { ascending: false });

  if (error) {
    throw error;
  }

  projects = data || [];

  renderProjectSelects();
  renderProjects();
}

function renderProjectSelects() {
  const selectableProjects = projects.filter(
    (project) => project.statusz !== "Befejezett"
  );

  [$("workProject"), $("costProject")].forEach((select) => {
    const currentValue = select.value;

    select.innerHTML =
      '<option value="">Válassz projektet</option>';

    selectableProjects.forEach((project) => {
      const option = document.createElement("option");
      option.value = project.id;
      option.textContent = project.projekt_neve;
      select.appendChild(option);
    });

    const valueStillExists = [...select.options].some(
      (option) => option.value === currentValue
    );

    if (valueStillExists) {
      select.value = currentValue;
    }
  });
}

function renderProjects() {
  const container = $("projectList");
  container.innerHTML = "";

  if (!projects.length) {
    container.innerHTML =
      '<div class="card">Még nincs projekt.</div>';
    return;
  }

  projects.forEach((project) => {
    const card = document.createElement("div");
    card.className = "card project-card";

    const details = [
      project.megrendelo,
      project.helyszin
    ]
      .filter(Boolean)
      .map(escapeHtml)
      .join(" • ");

    card.innerHTML = `
      <h3>${escapeHtml(project.projekt_neve)}</h3>

      <div class="meta">${details}</div>

      <div class="kpi">
        <span>Státusz</span>
        <strong>${escapeHtml(project.statusz)}</strong>
      </div>

      <div class="kpi">
        <span>Vállalt bevétel</span>
        <strong>
          ${fmt.format(Number(project.vallalt_bevetel || 0))}
        </strong>
      </div>

      <div class="kpi">
        <span>Befolyt bevétel</span>
        <strong>
          ${fmt.format(Number(project.befolyt_bevetel || 0))}
        </strong>
      </div>

      <div class="actions" style="margin-top: 12px;">
        <button class="secondary edit-btn" type="button">
          Szerkesztés
        </button>

        <button class="danger delete-btn" type="button">
          Törlés
        </button>
      </div>
    `;

    card
      .querySelector(".edit-btn")
      .addEventListener("click", () => editProject(project));

    card
      .querySelector(".delete-btn")
      .addEventListener("click", () => deleteProject(project));

    container.appendChild(card);
  });
}

$("projectForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const projectId = $("projectId").value;

  const payload = {
    projekt_neve: $("projectName").value.trim(),
    megrendelo: $("customerName").value.trim() || null,
    helyszin: $("location").value.trim() || null,
    kezdes_datum: $("startDate").value || null,
    befejezes_datum: $("endDate").value || null,
    vallalt_bevetel: Number(
      $("contractRevenue").value || 0
    ),
    befolyt_bevetel: Number(
      $("receivedRevenue").value || 0
    ),
    statusz: $("projectStatus").value,
    megjegyzes: $("projectNote").value.trim() || null
  };

  let result;

  if (projectId) {
    result = await db
      .from("projektek")
      .update(payload)
      .eq("id", projectId);
  } else {
    result = await db
      .from("projektek")
      .insert(payload);
  }

  if (result.error) {
    alert("Mentési hiba: " + result.error.message);
    return;
  }

  resetProjectForm();
  await loadProjects();
  await loadDashboard();
});

function editProject(project) {
  $("projectId").value = project.id;
  $("projectName").value = project.projekt_neve || "";
  $("customerName").value = project.megrendelo || "";
  $("location").value = project.helyszin || "";
  $("startDate").value = project.kezdes_datum || "";
  $("endDate").value = project.befejezes_datum || "";
  $("contractRevenue").value =
    project.vallalt_bevetel || 0;
  $("receivedRevenue").value =
    project.befolyt_bevetel || 0;
  $("projectStatus").value =
    project.statusz || "Aktív";
  $("projectNote").value =
    project.megjegyzes || "";

  $("projectCancelBtn").classList.remove("hidden");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

function resetProjectForm() {
  $("projectForm").reset();
  $("projectId").value = "";
  $("projectStatus").value = "Aktív";
  $("projectCancelBtn").classList.add("hidden");
}

$("projectCancelBtn").addEventListener(
  "click",
  resetProjectForm
);

async function deleteProject(project) {
  const confirmed = confirm(
    `Biztosan törlöd ezt a projektet?\n\n` +
    `${project.projekt_neve}\n\n` +
    `A hozzá tartozó munka- és költségadatok is törlődnek.`
  );

  if (!confirmed) {
    return;
  }

  const { error } = await db
    .from("projektek")
    .delete()
    .eq("id", project.id);

  if (error) {
    alert("Törlési hiba: " + error.message);
    return;
  }

  await loadProjects();
  await loadDashboard();
}

$("workForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  showMessage($("workMessage"), "");

  const projectId = Number($("workProject").value);
  const date = $("workDate").value;
  const note = $("workNote").value.trim() || null;

  if (!projectId || !date) {
    showMessage(
      $("workMessage"),
      "Válassz dátumot és projektet."
    );
    return;
  }

  const workEntries = [];

  for (const row of document.querySelectorAll(".worker-row")) {
    const type = row.querySelector(".worker-type").value;

    if (type === "Nem dolgozott") {
      continue;
    }

    const workerId = Number(row.dataset.workerId);
    const dailyRate = Number(row.dataset.dailyRate);

    const customAmount = Number(
      row.querySelector(".worker-custom").value || 0
    );

    let calculatedAmount = dailyRate;
    let customValue = null;

    if (type === "Fél nap") {
      calculatedAmount = dailyRate / 2;
    }

    if (type === "Egyedi díj") {
      if (customAmount <= 0) {
        showMessage(
          $("workMessage"),
          "Az egyedi díjnál adj meg pozitív összeget."
        );
        return;
      }

      calculatedAmount = customAmount;
      customValue = customAmount;
    }

    workEntries.push({
      datum: date,
      projekt_id: projectId,
      dolgozo_id: workerId,
      dijazas_tipusa: type,
      egyedi_dij: customValue,
      elszamolt_dij: calculatedAmount,
      megjegyzes: note
    });
  }

  if (!workEntries.length) {
    showMessage(
      $("workMessage"),
      "Legalább egy dolgozót jelölj meg."
    );
    return;
  }

  const { error } = await db
    .from("munkak")
    .insert(workEntries);

  if (error) {
    showMessage(
      $("workMessage"),
      "Mentési hiba: " + error.message
    );
    return;
  }

  document
    .querySelectorAll(".worker-type")
    .forEach((select) => {
      select.value = "Nem dolgozott";
      select.dispatchEvent(new Event("change"));
    });

  document
    .querySelectorAll(".worker-custom")
    .forEach((input) => {
      input.value = "";
      input.classList.add("hidden");
    });

  $("workNote").value = "";

  showMessage(
    $("workMessage"),
    "A napi munka mentve.",
    true
  );

  await loadDashboard();
});

$("costForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  showMessage($("costMessage"), "");

  const payload = {
    datum: $("costDate").value,
    projekt_id: Number($("costProject").value),
    koltseg_tipusa: $("costType").value,
    osszeg: Number($("costAmount").value),
    megjegyzes: $("costNote").value.trim() || null
  };

  if (
    !payload.datum ||
    !payload.projekt_id ||
    payload.osszeg <= 0
  ) {
    showMessage(
      $("costMessage"),
      "Töltsd ki a kötelező mezőket."
    );
    return;
  }

  const { error } = await db
    .from("koltsegek")
    .insert(payload);

  if (error) {
    showMessage(
      $("costMessage"),
      "Mentési hiba: " + error.message
    );
    return;
  }

  $("costAmount").value = "";
  $("costNote").value = "";

  showMessage(
    $("costMessage"),
    "A költség mentve.",
    true
  );

  await loadDashboard();
});

async function loadDashboard() {
  const { data, error } = await db
    .from("projekt_osszesito")
    .select("*")
    .order("projekt_neve");

  const container = $("dashboardCards");
  container.innerHTML = "";

  if (error) {
    container.innerHTML = `
      <div class="card">
        Az összesítő nem tölthető be:
        ${escapeHtml(error.message)}
      </div>
    `;
    return;
  }

  if (!data || !data.length) {
    container.innerHTML =
      '<div class="card">Még nincs megjeleníthető projekt.</div>';
    return;
  }

  data.forEach((project) => {
    const result = Number(project.eredmeny || 0);

    let resultClass = "result-neutral";

    if (result > 0) {
      resultClass = "result-positive";
    }

    if (result < 0) {
      resultClass = "result-negative";
    }

    const card = document.createElement("article");

    card.className =
      `card summary-card ${resultClass}`;

    card.innerHTML = `
      <h3>${escapeHtml(project.projekt_neve)}</h3>

      <div class="meta">
        ${escapeHtml(project.statusz || "")}
      </div>

      <div class="kpi">
        <span>Résztvevők</span>
        <strong>
          ${project.resztvevok_szama || 0} fő
        </strong>
      </div>

      <div class="kpi">
        <span>Munkaköltség</span>
        <strong>
          ${fmt.format(Number(project.munkakoltseg || 0))}
        </strong>
      </div>

      <div class="kpi">
        <span>Egyéb költség</span>
        <strong>
          ${fmt.format(
            Number(project.osszes_egyeb_koltseg || 0)
          )}
        </strong>
      </div>

      <div class="kpi">
        <span>Összes költség</span>
        <strong>
          ${fmt.format(Number(project.osszes_koltseg || 0))}
        </strong>
      </div>

      <div class="kpi">
        <span>Befolyt bevétel</span>
        <strong>
          ${fmt.format(Number(project.befolyt_bevetel || 0))}
        </strong>
      </div>

      <div class="kpi">
        <span>Eredmény</span>
        <strong>${fmt.format(result)}</strong>
      </div>

      <div class="kpi">
        <span>Nyereséghányad</span>
        <strong>
          ${Number(
            project.nyereseg_szazalek || 0
          ).toFixed(1)}%
        </strong>
      </div>
    `;

    container.appendChild(card);
  });
}

$("refreshDashboardBtn").addEventListener(
  "click",
  loadDashboard
);

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

boot().catch((error) => {
  console.error(error);

  alert(
    "Az alkalmazás nem tudott elindulni: " +
    error.message
  );
});
