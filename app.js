const $ = (q) => document.querySelector(q),
  esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;"),
  ic = (n, size = 18) =>
    n
      ? '<svg aria-hidden="true" width="' +
        size +
        '" height="' +
        size +
        '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
        icons[n] +
        "</svg>"
      : "",
  btn = (title, fn, icon = "", cls = "") =>
    '<button type="button" aria-label="' +
    esc(title || icon) +
    '" class="' +
    cls +
    '" onclick="' +
    esc(fn) +
    '">' +
    ic(icon) +
    esc(title) +
    "</button>",
  link = (t, f, i) => btn(t, f, i, "link"),
  by = (a, id) => a.find((r) => r.id == id) || {},
  P = (id) => by(S.people, id),
  D = (id) => by(S.docs, id),
  V = (id) => by(S.visits, id),
  A = (id) => by(S.bookings, id),
  money = (n) =>
    "LKR " + (n / 100).toLocaleString("en-US", { minimumFractionDigits: 2 }),
  fmt = (d) =>
    new Date(d + "T12:00").toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
  hour = (t) =>
    (+t.slice(0, 2) % 12 || 12) +
    t.slice(2) +
    (+t.slice(0, 2) >= 12 ? " PM" : " AM"),
  avatar = (p) =>
    '<span class="avatar v' +
    (p.id % 5) +
    '">' +
    esc(
      p.name
        .split(" ")
        .map((x) => x[0])
        .slice(0, 2)
        .join(""),
    ) +
    "</span>",
  person = (id) =>
    '<button type="button" class="name person" onclick="profile(' +
    id +
    ')">' +
    avatar(P(id)) +
    "<div>" +
    esc(P(id).name) +
    "<small>" +
    esc(P(id).code) +
    "</small></div></button>",
  pill = (t) =>
    '<span class="pill ' +
    ({
      Waiting: "amber",
      Pending: "amber",
      Called: "purple",
      "In consultation": "blue",
      Cancelled: "red",
      Priority: "red",
      Confirmed: "green",
      Completed: "green",
      Paid: "green",
      Active: "green",
      Unpaid: "amber",
      Live: "live",
      "Partially paid": "amber",
    }[t] || "") +
    '">' +
    esc(t) +
    "</span>",
  options = (a, val) =>
    a
      .map((item) => {
        let [v, t] = Array.isArray(item) ? item : [item, item];
        return (
          '<option value="' +
          esc(v) +
          '" ' +
          (v == val ? "selected" : "") +
          ">" +
          esc(t) +
          "</option>"
        );
      })
      .join(""),
  sel = (a, v, fn) =>
    '<select aria-label="Filter" onchange="' +
    esc(fn) +
    '">' +
    options(a, v) +
    "</select>",
  table = (h, rows) =>
    rows.length
      ? '<div class="scroll"><table><thead><tr>' +
        h
          .split("|")
          .map((x) => "<th>" + x + "</th>")
          .join("") +
        "</tr></thead><tbody>" +
        rows
          .map(
            (row) =>
              "<tr>" + row.map((x) => "<td>" + x + "</td>").join("") + "</tr>",
          )
          .join("") +
        "</tbody></table></div>"
      : '<div class="empty">No matching records</div>';
let S,
  U,
  front,
  admin,
  doctor,
  cash,
  people,
  visits,
  today,
  bookings,
  docs,
  cfg,
  page = "Dashboard",
  tab = "All",
  doc = "",
  pid,
  ptab = "Overview",
  q = "",
  date = day(),
  range = "Day",
  busy = false,
  actor = 1,
  timer,
  reportType = "Visits",
  from = day(-6),
  to = day(),
  pageNum = 0;
const modal = $("#dlg");
function toast(msg) {
  clearTimeout(timer);
  $("#toast").textContent = msg;
  timer = setTimeout(() => ($("#toast").textContent = ""), 3100);
}
function show(title, body, wide = false) {
  modal.style.width = wide ? "min(960px,95vw)" : "";
  modal.innerHTML =
    '<div class="head between"><h2>' +
    esc(title) +
    "</h2>" +
    btn("", "modal.close()", "X", "icon") +
    '</div><div class="pad">' +
    body +
    "</div>";
  modal.showModal();
  modal.scrollTop = 0;
}
function setState(data) {
  S = data;
  U = S.me;
  actor = U.id;

  cfg = S.config[0];
  admin = U.role.endsWith("Admin");
  doctor = U.role === "Doctor";
  front = admin || U.role === "Receptionist";
  cash = U.role === "Accountant";
  people = S.people.filter((x) => !x.merged);
  visits = S.visits.filter((x) => !doctor || x.doc === U.doc);
  today = visits.filter((v) => v.date === day());
  bookings = S.bookings
    .slice()
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  docs = S.docs.filter((d) => !doctor || d.id === U.doc);
}
async function api(action = "state", b = {}, silent = false) {
  if (busy) {
    if (!silent) toast("Sync in progress. Try again.");
    return;
  }
  busy = true;
  try {
    const data = sandbox(action, { ...b, actor });
    if (
      silent &&
      (modal.open || document.activeElement.matches("input,select,textarea"))
    )
      return;
    if (silent && S?.version === data.version && S?.today === day()) {
      document
        .querySelectorAll("[data-stamp]")
        .forEach((el) => (el.textContent = wait(el.dataset.stamp)));
      return;
    }
    setState({ ...data, today: day() });
    if (action !== "state" && !silent) modal.close();
    render();
    return data.result;
  } catch (e) {
    let msg = e.message;
    if (!S)
      $("#shell").innerHTML =
        '<div class="pad">' +
        esc(msg) +
        " " +
        btn("Retry", "location.reload()") +
        "</div>";
    if (modal.open) {
      let el = $("#dlg .error");
      if (!el) {
        el = document.createElement("p");
        el.className = "error pad";
        modal.append(el);
      }
      el.textContent = msg;
      el.scrollIntoView({ block: "nearest" });
    } else toast(msg);
  } finally {
    busy = false;
  }
}
function go(name) {
  modal.close();
  page = name;
  tab = "All";
  doc = "";
  q = "";
  date = day();
  range = "Day";
  pageNum = 0;
  render();
  scrollTo(0, 0);
}
const logo =
  '<div class="brand"><svg width="35" height="36" viewBox="0 0 36 36"><path fill="#0f518b" d="M11 4Q11 1 14 1H22Q25 1 25 4V11H32Q35 11 35 14V21H1V14Q1 11 4 11H11Z"/><path fill="#0d9b93" d="M1 18H35V22Q35 25 32 25H25V32Q25 35 22 35H14Q11 35 11 32V25H4Q1 25 1 22Z"/><path stroke="white" stroke-width="2.2" fill="none" stroke-linejoin="round" d="M0 18H11L15 11L20 25L24 18H36"/></svg><b>Clini<span>Core</span></b></div>';
function render() {
  let nav = (n, i) =>
    btn(
      n,
      "go('" + n + "')",
      i,
      page === n || (page === "Profile" && n === "Patients") ? "selected" : "",
    );
  let sidebar =
    logo +
    '<nav><div class="label">Workspace</div>' +
    nav("Dashboard", "LayoutDashboard") +
    nav("Patients", "Users") +
    (!cash
      ? nav("Live queue", "ListOrdered") +
        nav("Appointments", "CalendarDays") +
        nav("Doctors", "Stethoscope")
      : "") +
    (doctor
      ? nav("Consultations", "ClipboardList")
      : nav("Billing", "WalletCards")) +
    (admin || cash
      ? '<div class="label">Management</div>' + nav("Reports", "ChartColumn")
      : "") +
    (admin
      ? nav("Users & roles", "ShieldCheck") +
        nav("Audit log", "History") +
        (U.role === "Super Admin" ? nav("Settings", "Settings") : "")
      : "") +
    '</nav><div class="sidefoot">' +
    btn("Switch role", "roles()", "RefreshCw") +
    '<div class="demo"><b>' +
    ic("ShieldCheck", 16) +
    " &nbsp;Demo workspace</b><small>Fictional data only. Refresh to reset.</small><button onclick='location.reload()'>Reset demo</button></div></div>";
  $("#shell").innerHTML =
    "<aside>" +
    sidebar +
    '</aside><main><header class="between"><div class="row grow">' +
    btn(
      "",
      "document.body.classList.toggle('compact')",
      "PanelLeft",
      "icon desktop",
    ) +
    btn(
      "",
      "document.querySelector('aside').classList.toggle('open')",
      "Menu",
      "icon mobile",
    ) +
    '<div class="search grow" style="max-width:500px">' +
    ic("Search") +
    '<input id="search" autocomplete="off" placeholder="Search by patient name, ID or phone" oninput="lookup(this.value)"><kbd>/</kbd><div class="drop"></div></div></div><div class="row"><span class="date muted">' +
    ic("CalendarDays", 17) +
    " &nbsp;" +
    fmt(day()) +
    "</span>" +
    btn("", "alerts()", "Bell", "icon bell") +
    '<button class="profile flat" onclick="roles()">' +
    avatar(U) +
    "<div>" +
    esc(U.name) +
    "<small>" +
    esc(U.role) +
    "</small></div>" +
    ic("ChevronDown", 15) +
    '</button></div></header><div class="wrap" id="view"></div></main>';
  content();
}
function roles() {
  show(
    "Switch demo role",
    '<div class="stack"><p class="muted">Preview each staff workspace with fictional data. Changes stay in this tab until reload.</p>' +
      S.staff
        .filter((t) => t.active)
        .map(
          (t) =>
            '<button style="width:100%;justify-content:start;text-align:left" onclick="switchRole(' +
            t.id +
            ')">' +
            avatar(t) +
            '<div class="grow">' +
            esc(t.name) +
            "<small>" +
            esc(t.role) +
            "</small></div>" +
            ic(t.id === actor ? "Check" : "ChevronRight") +
            "</button>",
        )
        .join("") +
      "</div>",
  );
}
async function switchRole(id) {
  modal.close();
  actor = id;
  page = "Dashboard";
  doc = "";
  tab = "All";
  if (!(await api())) actor = U.id;
}
function alerts() {
  show(
    "Notifications",
    '<div class="stack">' +
      [
        !cash &&
          today.filter((x) => x.status === "Waiting").length +
            " patients waiting",
        !cash &&
          bookings.filter((a) => a.status === "Pending").length +
            " pending appointments",
        !doctor &&
          S.bills.filter((x) => !x.void && x.total > x.paid).length +
            " outstanding invoices",
      ]
        .filter(Boolean)
        .map((x) => '<div class="note">' + x + "</div>")
        .join("") +
      "</div>",
  );
}
function matches(t) {
  t = t.trim().toLowerCase();
  return people.filter((p) =>
    [
      p.name,
      p.code,
      p.dob,
      p.phone,
      p.alt,
      p.contact,
      ...S.people.filter((y) => y.merged === p.id).map((y) => y.code),
    ].some(
      (x) =>
        x &&
        (x.toLowerCase().includes(t) ||
          (phone(t).length >= 2 && phone(x).includes(phone(t)))),
    ),
  );
}
function lookup(t) {
  let a = matches(t).slice(0, 8);
  $(".drop").innerHTML =
    t.trim().length < 2
      ? ""
      : a
          .map(
            (p) =>
              '<button onclick="profile(' +
              p.id +
              ')">' +
              avatar(p) +
              "<div>" +
              esc(p.name) +
              "<small>" +
              [p.code, p.dob, p.phone].filter(Boolean).map(esc).join(" · ") +
              "</small></div></button>",
          )
          .join("") ||
        "No patient found" +
          (front
            ? link(
                "Register patient",
                'patient(0,document.querySelector("#search").value)',
              )
            : "");
}
document.addEventListener("click", (e) => {
  if (!e.target.closest(".search") && $(".drop")) $(".drop").innerHTML = "";
  if (!e.target.closest("aside,.mobile")) $("aside")?.classList.remove("open");
});
document.addEventListener("keydown", (e) => {
  if (!S || modal.open) return;
  if (e.key === "/" && !e.target.matches("input,textarea")) {
    e.preventDefault();
    $("#search").focus();
  }
  if (e.key === "Enter" && e.target.id === "search") $(".drop button")?.click();
  if (e.key === "Escape") $(".drop").innerHTML = "";
});
const heading = (title, sub, buttons = "") =>
    '<section class="between heading"><div><h1>' +
    esc(title) +
    "</h1><p>" +
    esc(sub) +
    '</p></div><div class="actions">' +
    buttons +
    "</div></section>",
  box = (title, body, tools = "") =>
    '<section class="box"><div class="head between"><h2>' +
    title +
    '</h2><div class="actions">' +
    tools +
    "</div></div>" +
    body +
    "</section>",
  newPatient = () =>
    front ? btn("New patient", "patient()", "UserPlus", "primary") : "",
  newVisit = (id = "") =>
    front ? btn("Walk-in visit", "visit(" + id + ")", "TicketPlus") : "",
  newBook = (id = "") =>
    !cash ? btn("Book appointment", "book(" + id + ")", "CalendarPlus") : "",
  doctorFilter = () =>
    doctor
      ? ""
      : sel(
          [["", "All doctors"], ...docs.map((d) => [d.id, d.name])],
          doc,
          "doc=this.value;content()",
        ),
  filtered = (r) => !doc || r.doc == doc;
function content() {
  let views = {
    Dashboard: dashboard,
    Patients: directory,
    Profile: hub,
    "Live queue": () =>
      heading("Live queue", fmt(day()), newVisit() + newPatient()) +
      queue(false),
    Appointments: calendar,
    Doctors: doctorsPage,
    Billing: billing,
    Reports: reports,
    "Users & roles": users,
    "Audit log": audit,
    Settings: settings,
    Consultations: () =>
      heading("My consultations", "Drafts and completed records") +
      charts(S.charts.filter((c) => c.by === actor)),
  };
  $("#view").innerHTML = (views[page] || dashboard)();
}
function stat(title, value, icon, c, series) {
  let color = ["#2879ca", "#0c9b89", "#8459d3", "#e89a22"][c],
    max = Math.max(...series, 1),
    path = series
      .map((n, i) => (i ? "L" : "M") + i * 15 + " " + (33 - (n / max) * 29))
      .join(" ");
  return (
    '<section class="box stat"><div class="row"><span class="tile v' +
    c +
    '">' +
    ic(icon, 23) +
    '</span><div><div class="muted">' +
    title +
    "</div><strong>" +
    value +
    "</strong></div></div>" +
    (series.length
      ? '<svg class="spark" viewBox="0 0 90 40" preserveAspectRatio="none"><title>Last seven days • ' +
        series.join(", ") +
        '</title><defs><linearGradient id="g' +
        c +
        '" x2="0" y2="1"><stop stop-color="' +
        color +
        '" stop-opacity=".2"/><stop offset="1" stop-color="' +
        color +
        '" stop-opacity="0"/></linearGradient></defs><path d="' +
        path +
        ' L90 40H0Z" fill="url(#g' +
        c +
        ')"/><path d="' +
        path +
        '" fill="none" stroke="' +
        color +
        '" stroke-width="2" stroke-linejoin="round"/></svg>'
      : "") +
    "</section>"
  );
}
function dashboard() {
  if (cash) return billing();
  let a = bookings.filter((a) => a.date === day() && a.status !== "Cancelled"),
    counts = (arr) =>
      Array.from(
        { length: 7 },
        (_, i) => arr.filter((x) => x.date === day(i - 6)).length,
      );
  return (
    heading(
      doctor
        ? "My dashboard"
        : admin
          ? "Clinic dashboard"
          : "Reception dashboard",
      new Date(day() + "T12:00").toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      newVisit() + newBook() + newPatient(),
    ) +
    '<div class="grid">' +
    stat("Visits today", today.length, "Users", 0, counts(visits)) +
    stat(
      "Waiting",
      today.filter((x) => x.status === "Waiting").length,
      "Clock3",
      3,
      [],
    ) +
    stat("Appointments", a.length, "CalendarDays", 2, []) +
    stat(
      "Completed",
      today.filter((x) => x.status === "Completed").length,
      "CircleCheck",
      1,
      counts(visits.filter((x) => x.status === "Completed")),
    ) +
    '</div><div class="split">' +
    queue(true) +
    box(
      "Today’s appointments",
      a
        .slice(0, 6)
        .map(
          (x) =>
            '<div class="row appt"><time>' +
            hour(x.time) +
            '</time><div class="grow"><button class="name" onclick="appointment(' +
            x.id +
            ')">' +
            esc(P(x.p).name) +
            "</button><small>" +
            esc(D(x.doc).name) +
            "</small></div>" +
            pill(x.status) +
            "</div>",
        )
        .join("") || '<div class="empty">No appointments today</div>',
      link("View all", "go('Appointments')", "ArrowRight"),
    ) +
    "</div>" +
    (admin ? "<br>" + summary() : "")
  );
}
const wait = (t) =>
  Math.max(0, Math.floor((Date.now() - Number(t)) / 60000)) + " min";
function queue(short) {
  let all = today
      .filter(filtered)
      .sort(
        (a, b) =>
          Number(!!b.priority) - Number(!!a.priority) || a.stamp - b.stamp,
      ),
    current = all.filter((x) =>
      ["Waiting", "Called", "In consultation"].includes(x.status),
    ),
    items =
      tab === "All"
        ? short
          ? current
          : [...current, ...all.filter((x) => !current.includes(x))]
        : all.filter((x) => x.status === tab);
  let tabs =
    '<div class="tabs">' +
    [
      "All",
      "Waiting",
      "Called",
      "In consultation",
      "Completed",
      ...(short ? [] : ["Cancelled", "No show"]),
    ]
      .map(
        (t) =>
          '<button class="' +
          (tab === t ? "on" : "") +
          '" onclick="tab=\'' +
          t +
          "';content()\">" +
          t +
          ' <span class="count">' +
          (t === "All"
            ? short
              ? current
              : all
            : all.filter((x) => x.status === t)
          ).length +
          "</span></button>",
      )
      .join("") +
    "</div>";
  let rows = items
    .slice(0, short ? 7 : undefined)
    .map((x) => [
      '<span class="token">' +
        x.token +
        "</span>" +
        (x.priority ? '<small class="danger">Priority</small>' : ""),
      person(x.p),
      esc(D(x.doc).name),
      pill(x.status),
      current.includes(x)
        ? '<span data-stamp="' + x.stamp + '">' + wait(x.stamp) + "</span>"
        : "—",
      btn("", "visitDetail(" + x.id + ")", "MoreHorizontal", "icon"),
    ]);
  let next = current.find((x) => x.status === "Waiting");
  return (
    '<div class="queue">' +
    box(
      "Live queue &nbsp;" + pill("Live"),
      tabs +
        (rows.length
          ? table("Token|Patient|Doctor|Status|Elapsed|", rows)
          : '<div class="empty">No patients in this queue</div>') +
        '<div class="bottom between">' +
        (short
          ? link("View full queue", "go('Live queue')", "ArrowRight")
          : "<small>" + items.length + " visits</small>") +
        (next
          ? btn(
              "Call next · " + next.token,
              "statusChange(" + next.id + ",'Called')",
              "Megaphone",
              "primary small",
            )
          : "") +
        "</div>",
      doctorFilter(),
    ) +
    "</div>"
  );
}
function field(k, label, value = "", type = "text", req = false, extra = "") {
  let a = 'name="' + k + '" ' + (req ? "required " : "") + extra;
  return (
    "<label>" +
    label +
    (req ? " *" : "") +
    (Array.isArray(type)
      ? "<select " + a + ">" + options(type, value) + "</select>"
      : type === "area"
        ? "<textarea " + a + ">" + esc(value) + "</textarea>"
        : "<input " + a + ' type="' + type + '" value="' + esc(value) + '">') +
    "</label>"
  );
}
const fields = (obj, defs) =>
  defs
    .map(([k, l, type, r, extra]) => field(k, l, obj[k], type, r, extra))
    .join("");
function form(title, body, submit, fn, extra = "", wide = false) {
  show(
    title,
    '<form class="form">' +
      body +
      '<div class="error" role="alert"></div><div class="actions">' +
      btn("Cancel", "modal.close()") +
      extra +
      '<button class="primary">' +
      esc(submit) +
      "</button></div></form>",
    wide,
  );
  $("#dlg form").onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    let f = e.target;
    let b = Object.fromEntries(new FormData(f));
    f.querySelector(".primary").disabled = true;
    try {
      await fn(b, e.submitter);
    } finally {
      f.querySelector(".primary").disabled = false;
    }
  };
}
function directory() {
  let list = matches(q).filter(
    (p) =>
      tab === "All" ||
      (tab === "Visited today"
        ? today.some((v) => v.p === p.id)
        : bookings.some(
            (a) =>
              a.p === p.id &&
              a.date >= day() &&
              ["Pending", "Confirmed"].includes(a.status),
          )),
  );
  return (
    heading("Patients", people.length + " registered patients", newPatient()) +
    box(
      "Patient directory",
      table(
        "Patient|Mobile|Age / Gender|Last visit|Actions",
        list
          .slice(pageNum * 15, pageNum * 15 + 15)
          .map((p) => [
            person(p.id),
            esc(p.phone),
            p.dob ? age(p.dob) + " / " + esc(p.gender) : "—",
            S.visits.filter((v) => v.p === p.id).at(-1)?.date || "—",
            front
              ? link("New visit", "visit(" + p.id + ")", "Plus") +
                link("Book", "book(" + p.id + ")", "CalendarPlus")
              : link("View", "profile(" + p.id + ")"),
          ]),
      ) +
        '<div class="between bottom"><small>' +
        list.length +
        " results · Page " +
        (pageNum + 1) +
        "</small><div>" +
        (pageNum ? btn("", "pageNum--;content()", "ChevronLeft") : "") +
        (list.length > (pageNum + 1) * 15
          ? btn("", "pageNum++;content()", "ChevronRight")
          : "") +
        "</div></div>",
      '<input id="dir" placeholder="Name, ID or phone" value="' +
        esc(q) +
        '" oninput="q=this.value;pageNum=0;content();document.querySelector(\'#dir\').focus()">' +
        (cash
          ? ""
          : sel(
              ["All", "Visited today", "Upcoming appointment"],
              tab,
              "tab=this.value;pageNum=0;content()",
            )),
    )
  );
}
function patient(id = 0, t = "") {
  let p = id ? P(id) : validPhone(t) ? { phone: t } : { name: t };
  form(
    id ? "Edit patient" : "Register patient",
    fields(p, [
      ["name", "Full name", "text", 1],
      ["phone", "Mobile number", "tel", 1],
      ["dob", "Date of birth", "date", 1, 'max="' + day() + '"'],
      ["gender", "Gender", ["Female", "Male", "Other", "Prefer not to say"], 1],
    ]) +
      '<div class="wide" id="warning"></div><div class="form wide" id="minor">' +
      fields(p, [
        ["guardian", "Guardian name"],
        ["relation", "Relationship"],
      ]) +
      "</div>" +
      fields(p, [
        ["alt", "Alternative phone", "tel"],
        ["email", "Email", "email"],
        ["emergency", "Emergency contact"],
        ["contact", "Emergency phone", "tel"],
        ["address", "Address", "area"],
        ["notes", "Front-desk notes", "area"],
      ]),
    id ? "Save changes" : "Save patient",
    async (b, button) => {
      if (
        duplicates().length &&
        !confirm(
          "Possible duplicate or shared contact. Save as a distinct patient?",
        )
      )
        return;
      let r = await api("patient", { ...b, p: id, confirm: true });
      if (!r) return;
      if (button.value === "visit") return visit(r.p);
      profile(r.p);
      if (!id)
        show(
          "Patient registered",
          '<div class="center stack"><h2>' +
            esc(P(r.p).name) +
            '</h2><div class="big">' +
            esc(P(r.p).code) +
            "</div>" +
            btn("Print card", "card(" + r.p + ")", "Printer") +
            " " +
            newVisit(r.p) +
            "</div>",
        );
    },
    id ? "" : '<button value="visit">Save & create visit</button>',
  );
  let f = $("#dlg form"),
    duplicates = () =>
      people.filter(
        (y) =>
          y.id !== id &&
          (phone(y.phone) === phone(f.elements.phone.value) ||
            (y.dob === f.elements.dob.value &&
              y.name.toLowerCase() ===
                f.elements.name.value.trim().toLowerCase())),
      );
  f.oninput = () => {
    let dob = f.elements.dob.value;
    $("#minor").classList.toggle("hidden", !dob || age(dob) >= 18);
    $("#warning").innerHTML =
      (dob ? "Age " + age(dob) + " years" : "") +
      (duplicates().length
        ? '<div class="note warn">Possible duplicate or family contact<br>' +
          duplicates()
            .map((y) => person(y.id))
            .join(" ") +
          "</div>"
        : "");
  };
  f.oninput();
}
function printPage(title, body) {
  modal.close();
  $("#paper").innerHTML =
    '<div class="stack pad"><h1>' +
    esc(cfg.name) +
    "</h1><p>" +
    esc(cfg.address) +
    " " +
    esc(cfg.phone) +
    "</p><hr><h2>" +
    esc(title) +
    "</h2>" +
    body +
    "</div>";
  window.print();
}
function card(id) {
  let p = P(id);
  printPage(
    "Patient card",
    "<h2>" + esc(p.name) + '</h2><div class="big">' + esc(p.code) + "</div>",
  );
}
function profile(id) {
  pid = id;
  ptab = "Overview";
  go("Profile");
}
function hub() {
  let p = P(pid);
  if (p.merged) {
    pid = p.merged;
    return hub();
  }
  let vs = S.visits.filter((v) => v.p === pid).reverse(),
    cs = S.charts.filter((c) => c.p === pid),
    ap = bookings.filter((a) => a.p === pid);
  let history = table(
    "Visit|Date|Doctor|Type|Token|Status",
    vs.map((v) => [
      !cash ? link(v.code, "visitDetail(" + v.id + ")") : v.code,
      v.date,
      esc(D(v.doc).name),
      v.type,
      v.token,
      pill(v.status),
    ]),
  );
  let details =
    '<div class="pad form">' +
    Object.entries({
      Name: p.name,
      Mobile: p.phone,
      "Date of birth": p.dob,
      Gender: p.gender,
      Email: p.email,
      Address: p.address,
      "Alternative mobile": p.alt,
      Emergency: p.emergency,
      Contact: p.contact,
      Guardian: p.guardian,
      Relationship: p.relation,
      Registered: p.date,
    })
      .map(
        ([k, v]) => "<div><small>" + k + "</small>" + esc(v || "—") + "</div>",
      )
      .join("") +
    "</div>";
  let panels = {
    Overview: history,
    "Personal info": details,
    "Visit history": history,
    Appointments: appointmentList(ap),
    Notes: '<p class="pad">' + esc(p.notes || "No front-desk notes") + "</p>",
  };
  if (!doctor) panels.Billing = invoices(S.bills.filter((b) => b.p === pid));
  if (doctor) {
    panels["Medical history"] = charts(cs);
    panels.Consultations = charts(cs);
    panels.Prescriptions = charts(
      cs.filter((c) => c.rx.length),
      true,
    );
  }
  if (cash) panels = { Billing: panels.Billing };
  if (!Object.hasOwn(panels, ptab)) ptab = Object.keys(panels)[0];
  return (
    heading(
      p.name,
      [p.code, p.phone, p.dob && age(p.dob) + " years", p.gender]
        .filter(Boolean)
        .join(" · "),
      newVisit(pid) +
        newBook(pid) +
        (front ? btn("Edit", "patient(pid)", "Pencil") : "") +
        btn("Print card", "card(pid)", "Printer") +
        (admin ? btn("Merge", "merge()") : "") +
        (admin || doctor ? btn("Export summary", "exportSummary()") : ""),
    ) +
    '<section class="box"><div class="tabs">' +
    Object.keys(panels)
      .map((n) =>
        btn(n, "ptab='" + n + "';content()", "", ptab === n ? "on" : ""),
      )
      .join("") +
    "</div>" +
    panels[ptab] +
    "</section>"
  );
}
async function exportSummary() {
  if (await api("export", { p: pid }))
    printPage(
      "Patient summary • " + P(pid).code,
      "<h2>" +
        esc(P(pid).name) +
        "</h2>" +
        table(
          "Date|Doctor|Status",
          S.visits
            .filter((v) => v.p === pid)
            .map((v) => [v.date, esc(D(v.doc).name), pill(v.status)]),
        ) +
        (doctor
          ? charts(
              S.charts.filter((c) => c.p === pid && c.finished),
              false,
              true,
            )
          : ""),
    );
}
function merge() {
  form(
    "Merge into " + P(pid).code,
    field(
      "other",
      "Duplicate patient",
      "",
      people
        .filter((x) => x.id !== pid)
        .map((x) => [x.id, x.name + " · " + x.code]),
      true,
    ) + field("reason", "Reason", "", "text", true),
    "Merge records",
    (b) => {
      if (
        confirm(
          "Move " +
            S.visits.filter((v) => v.p == b.other).length +
            " visits and all linked records from " +
            P(b.other).name +
            " to " +
            P(pid).name +
            "? This archives the duplicate.",
        )
      )
        return api("merge", { ...b, p: pid });
    },
  );
}
const choosePatient = (id) =>
    id
      ? '<div class="wide note">' + person(id) + "</div>"
      : '<label class="wide">Find patient<input placeholder="Name, ID or phone" oninput="this.nextElementSibling.innerHTML=options(matches(this.value).map(p=>[p.id,p.name+\' · \'+p.code+\' · \'+p.dob]))"><select required name="p">' +
        options([
          ["", "Choose patient"],
          ...people.map((p) => [p.id, p.name + " · " + p.code + " · " + p.dob]),
        ]) +
        "</select></label>",
  chooseDoc = (id, locked = false) =>
    field(
      "doc",
      "Doctor",
      id || doc,
      docs
        .filter((d) => d.active)
        .map((d) => [
          d.id,
          d.name +
            " · " +
            today.filter((v) => v.doc === d.id && v.status === "Waiting")
              .length +
            " waiting",
        ]),
      true,
      locked ? "disabled" : "",
    );
function visit(id = 0, a = 0) {
  form(
    a ? "Check in appointment" : "New walk-in visit",
    choosePatient(id) +
      chooseDoc(A(a).doc, !!a) +
      field("reason", "Visit notes") +
      field("level", "Priority", "", ["Normal", "Emergency"]) +
      field("priority", "Priority reason"),
    "Generate token",
    async (b) => {
      let p = Number(id || b.p);
      if (b.level === "Emergency" && !b.priority.trim())
        return ($("#dlg .error").textContent = "Give a priority reason");
      if (
        today.some((x) => x.p === p) &&
        !confirm("This patient already has a visit today. Create another?")
      )
        return;
      let r = await api("visit", {
        ...b,
        p,
        a,
        doc: A(a).doc || b.doc,
        priority: b.level === "Normal" ? "" : b.priority,
        confirm: true,
      });
      if (r) visitDetail(r.v, true);
    },
  );
}
function visitDetail(id, fresh = false) {
  let v = V(id),
    can = !cash && (front || v.doc === U.doc),
    active = ["Waiting", "Called"].includes(v.status) && can,
    action = (t, n = t) => btn(t, "statusChange(" + id + ",'" + n + "')"),
    c = S.charts.find((c) => c.v === id);
  show(
    fresh ? "Queue token issued" : "Visit details",
    '<div class="stack"><div class="note center"><div class="big">' +
      v.token +
      "</div>" +
      v.code +
      " · " +
      v.date +
      "<p>" +
      esc(D(v.doc).name) +
      " · " +
      v.type +
      "</p>" +
      pill(v.status) +
      "</div>" +
      person(v.p) +
      "<p>" +
      esc(v.reason) +
      "</p>" +
      (v.priority
        ? '<p class="danger">Priority · ' + esc(v.priority) + "</p>"
        : "") +
      '<div class="actions">' +
      btn("Print token", "printToken(" + id + ")", "Printer") +
      (active
        ? (v.status === "Waiting"
            ? action("Call patient", "Called")
            : doctor
              ? action("Start consultation", "In consultation")
              : "") +
          action("Priority") +
          action("No show") +
          action("Cancel visit", "Cancelled")
        : "") +
      (doctor && can && v.status === "In consultation"
        ? btn(
            "Open consultation",
            "consult(" + id + ")",
            "Stethoscope",
            "primary",
          )
        : "") +
      (front &&
      v.status === "Completed" &&
      !S.bills.some((x) => x.v === id && !x.void)
        ? btn("Create invoice", "invoice(" + id + ")")
        : "") +
      "</div>" +
      (c ? charts([c]) : "") +
      "</div>",
  );
}
function printToken(id) {
  let v = V(id);
  printPage(
    "Queue token",
    '<div class="big">' +
      v.token +
      "</div><p>" +
      esc(D(v.doc).name) +
      " · " +
      v.date +
      " · " +
      v.code +
      "</p>",
  );
}
async function statusChange(v, status) {
  let reason = ["Priority", "Cancelled"].includes(status)
    ? prompt("Reason for " + status.toLowerCase())
    : "";
  if (reason === null) return;
  if (await api("status", { v, status, reason })) {
    if (status === "In consultation") consult(v);
    else toast(V(v).token + " · " + status);
  }
}
function calendar() {
  let end = new Date(date + "T00:00Z");
  end.setUTCDate(end.getUTCDate() + 6);
  let list = bookings.filter(
    (x) =>
      filtered(x) &&
      (range === "Day"
        ? x.date === date
        : range === "Month"
          ? x.date.startsWith(date.slice(0, 7))
          : x.date >= date && x.date <= end.toISOString().slice(0, 10)),
  );
  return (
    heading("Appointments", "Manage reservations and check-ins", newBook()) +
    box(
      "Schedule",
      appointmentList(list),
      doctorFilter() +
        sel(["Day", "Week", "Month"], range, "range=this.value;content()") +
        '<input type="date" value="' +
        date +
        '" onchange="if(this.value){date=this.value;content()}">' +
        btn("Today", "date=day();content()"),
    )
  );
}
function appointmentList(list) {
  return table(
    "Date|Time|Patient|Doctor|Status|",
    list.map((x) => [
      x.date,
      hour(x.time),
      person(x.p),
      esc(D(x.doc).name),
      pill(x.status),
      link("Details", "appointment(" + x.id + ")", "ChevronRight"),
    ]),
  );
}
function book(id = 0, a = 0) {
  let x = A(a);
  form(
    a ? "Reschedule appointment" : "Book appointment",
    choosePatient(id) +
      chooseDoc(x.doc) +
      field(
        "date",
        "Date",
        x.date >= day() ? x.date : date >= day() ? date : day(),
        "date",
        true,
        'min="' + day() + '"',
      ) +
      field("time", "Available slot", "", [], true) +
      field("status", "Status", x.status, ["Confirmed", "Pending"]) +
      field("reason", "Reason", x.reason),
    "Save appointment",
    async (b) => {
      if (await api("booking", { ...b, p: id || b.p, a })) {
        date = b.date;
        content();
        toast("Appointment saved · " + b.date + " " + hour(b.time));
      }
    },
  );
  let e = $("#dlg form").elements;
  function refresh() {
    let list = slots(D(e.doc.value), e.date.value, bookings, a);
    e.time.innerHTML = options(
      list.length
        ? list.map((t) => [t, hour(t)])
        : [["", "No slots · choose another date"]],
      x.time,
    );
  }
  e.doc.onchange = e.date.onchange = refresh;
  refresh();
}
function appointment(id) {
  let a = A(id),
    open = ["Pending", "Confirmed"].includes(a.status),
    act = (t) => btn(t, "appointmentStatus(" + id + ",'" + t + "')");
  show(
    "Appointment details",
    '<div class="stack">' +
      person(a.p) +
      "<p>" +
      esc(D(a.doc).name) +
      " · " +
      a.date +
      " · " +
      hour(a.time) +
      "</p>" +
      pill(a.status) +
      "<p>" +
      esc(a.reason) +
      '</p><div class="actions">' +
      (open
        ? (a.status === "Pending"
            ? btn("Confirm", "appointmentStatus(" + id + ",'Confirmed')")
            : front && a.date === day()
              ? btn("Check in", "visit(" + a.p + "," + id + ")", "", "primary")
              : "") +
          btn("Reschedule", "book(" + a.p + "," + id + ")") +
          act("No show") +
          btn("Cancel appointment", "appointmentStatus(" + id + ",'Cancelled')")
        : "") +
      "</div></div>",
  );
}
function appointmentStatus(a, status) {
  let reason = status === "Cancelled" ? prompt("Cancellation reason") : "";
  if (reason !== null) api("appointment", { a, status, reason });
}
const clinical = [
  ["complaint", "Presenting complaints"],
  ["symptoms", "Symptoms"],
  ["history", "Medical history"],
  ["allergies", "Allergies"],
  ["meds", "Current medications"],
  ["bp", "Blood pressure"],
  ["pulse", "Pulse", "number"],
  ["temp", "Temperature (°C)", "number"],
  ["weight", "Weight (kg)", "number"],
  ["height", "Height (cm)", "number"],
  ["oxygen", "SpO₂ (%)", "number"],
  ["exam", "Examination", "area"],
  ["diagnosis", "Assessment / diagnosis", "area"],
  ["plan", "Treatment plan", "area"],
  ["advice", "Follow-up advice"],
  ["follow", "Follow-up date", "date"],
];
function consult(id) {
  let v = V(id),
    p = P(v.p),
    c = S.charts.find((y) => y.v === id) || {},
    prior = S.charts.filter((y) => y.p === p.id && y.finished && y.v !== id);
  form(
    "Consultation · " + v.token,
    '<div class="wide note">' +
      esc(p.name) +
      " · " +
      esc(p.code) +
      " · " +
      age(p.dob) +
      " years · " +
      esc(p.gender) +
      '<p class="danger">Previous allergy entries · ' +
      esc(
        prior
          .map((y) => y.allergies)
          .filter(Boolean)
          .join(", ") || "No entries recorded",
      ) +
      "</p><details><summary>Previous consultations</summary>" +
      charts(prior, false, true) +
      "</details></div>" +
      fields(
        c,
        clinical.map(([k, l, t]) => [
          k,
          l,
          t,
          false,
          t === "number" ? 'step="any"' : "",
        ]),
      ) +
      '<div class="wide"><div class="between"><h3>Prescription</h3>' +
      btn("Add medicine", "addRx()", "Plus") +
      '</div><div id="rx"></div></div>',
    "Finalize consultation",
    async (b, button) => {
      let final = button.value !== "draft",
        rx = [...document.querySelectorAll(".rx")].map((row) =>
          [...row.querySelectorAll("input")].map((i) => i.value),
        );
      if (final && !confirm("Finalize these clinical notes and prescription?"))
        return;
      if (await api("chart", { ...b, v: id, rx, final })) {
        if (final) visitDetail(id);
        else toast("Draft saved");
      }
    },
    c.finished ? "" : '<button value="draft">Save draft</button>',
    true,
  );
  (c.rx || []).forEach(addRx);
}
function addRx(row = []) {
  $("#rx").insertAdjacentHTML(
    "beforeend",
    '<div class="rx">' +
      ["Medicine", "Dosage", "Frequency", "Duration", "Instructions"]
        .map(
          (t, i) =>
            '<input placeholder="' +
            t +
            '" aria-label="' +
            t +
            '" value="' +
            esc(row[i]) +
            '">',
        )
        .join("") +
      btn("", "this.parentElement.remove()", "Trash2", "icon") +
      "</div>",
  );
}
function charts(list, rxOnly = false, printing = false) {
  return list.length
    ? list
        .slice()
        .reverse()
        .map((c) => {
          let v = V(c.v),
            mine = c.by === actor,
            edit =
              mine &&
              (!c.finished || Date.now() - c.finished < cfg.lock * 3600000);
          return (
            '<div class="pad stack"><h3>' +
            esc(P(c.p).name) +
            " · " +
            v.date +
            " · " +
            esc(D(v.doc).name) +
            (c.finished ? "" : " · Draft") +
            "</h3>" +
            (!rxOnly
              ? clinical
                  .filter(([k]) => c[k])
                  .map(
                    ([k, l]) =>
                      "<p><b>" + l + "</b> &nbsp;" + esc(c[k]) + "</p>",
                  )
                  .join("") +
                c.notes
                  .map(
                    (n) =>
                      "<p>Addendum · " +
                      clock(n.stamp).slice(0, 16) +
                      " · " +
                      esc(n.reason) +
                      "</p>",
                  )
                  .join("")
              : "") +
            (c.rx.length
              ? table(
                  "Medicine|Dose|Frequency|Duration|Instructions",
                  c.rx.map((row) => row.map(esc)),
                )
              : "") +
            (printing
              ? ""
              : '<div class="actions">' +
                (edit ? btn("Edit record", "consult(" + v.id + ")") : "") +
                (mine && c.finished
                  ? btn("Add addendum", "addNote(" + v.id + ")")
                  : "") +
                (c.finished && c.rx.length
                  ? btn(
                      "Print prescription",
                      "printRx(" + v.id + ")",
                      "Printer",
                    )
                  : "") +
                "</div>") +
            "</div>"
          );
        })
        .join("")
    : '<div class="empty">No clinical entries</div>';
}
function addNote(v) {
  let reason = prompt("Clinical addendum");
  if (reason) api("addendum", { v, reason });
}
function printRx(v) {
  let c = S.charts.find((y) => y.v === v);
  printPage(
    "Prescription · " + P(c.p).code,
    charts([c], true, true) + "<br><br>Doctor signature __________________",
  );
}
const balance = (b) => b.total - b.paid,
  paid = (b) =>
    b.void
      ? "Void"
      : !balance(b)
        ? "Paid"
        : b.paid
          ? "Partially paid"
          : "Unpaid",
  sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
function billing() {
  let bills = S.bills.filter((b) => !b.void),
    due = sum(bills, balance),
    collected = sum(bills, (b) =>
      sum(
        b.payments.filter((y) => y.date === day()),
        (y) => y.amount,
      ),
    );
  return (
    heading(
      "Billing",
      "Invoices and payments",
      btn("Create invoice", "invoice()", "Plus", "primary"),
    ) +
    box(
      "Invoices",
      invoices(
        S.bills
          .slice()
          .reverse()
          .filter((b) => tab === "All" || tab === paid(b)),
      ),
      "<b>Collected today · " +
        money(collected) +
        "</b> &nbsp; Outstanding · " +
        money(due) +
        sel(
          ["All", "Unpaid", "Partially paid", "Paid", "Void"],
          tab,
          "tab=this.value;content()",
        ),
    )
  );
}
function invoices(list) {
  return table(
    "Invoice|Patient|Total|Balance|Status|",
    list.map((b) => [
      "INV-" + pad(b.id, 4),
      person(b.p),
      money(b.total),
      money(b.void ? 0 : balance(b)),
      pill(paid(b)),
      link("Details", "receipt(" + b.id + ")"),
    ]),
  );
}
function invoice(v) {
  let list = S.visits
    .filter(
      (x) =>
        x.status === "Completed" &&
        !S.bills.some((b) => b.v === x.id && !b.void),
    )
    .reverse();
  if (!list.length)
    return show("Invoice", "No completed visits awaiting billing");
  v = v || list[0].id;
  form(
    "Create invoice",
    field(
      "v",
      "Visit",
      v,
      list.map((x) => [x.id, x.code + " · " + P(x.p).name]),
      true,
      'onchange="this.form.elements.total.value=D(V(this.value).doc).fee"',
    ) +
      field("items", "Services", "Consultation", "text", true) +
      field(
        "total",
        "Total (LKR)",
        D(V(v).doc).fee,
        "number",
        true,
        'min=".01" step=".01"',
      ),
    "Generate invoice",
    (b) => api("invoice", b),
  );
}
function receipt(id, print = false) {
  let b = by(S.bills, id),
    body =
      '<div class="stack"><p>' +
      esc(P(b.p).name) +
      " · " +
      b.date +
      " · " +
      V(b.v).code +
      "</p><p>" +
      esc(b.items) +
      " · " +
      money(b.total) +
      "</p>" +
      pill(paid(b)) +
      (b.payments.length
        ? table(
            "Date|Method|Reference|Paid",
            b.payments.map((p) => [
              p.date,
              esc(p.method),
              esc(p.ref),
              money(p.amount),
            ]),
          )
        : "") +
      "<h3>Balance · " +
      money(b.void ? 0 : balance(b)) +
      "</h3></div>";
  if (print) return printPage("Receipt · INV-" + pad(id, 4), body);
  show(
    "Invoice · INV-" + pad(id, 4),
    body +
      '<br><div class="actions">' +
      btn("Print", "receipt(" + id + ",true)", "Printer") +
      (!b.void && balance(b)
        ? btn("Record payment", "pay(" + id + ")", "", "primary")
        : "") +
      (!b.void && !b.paid && (cash || admin)
        ? btn("Void", "voidBill(" + id + ")")
        : "") +
      "</div>",
  );
}
function voidBill(bill) {
  let reason = prompt("Reason for voiding invoice");
  if (reason) api("void", { bill, reason });
}
function pay(id) {
  let max = balance(by(S.bills, id)) / 100;
  form(
    "Record payment",
    field(
      "amount",
      "Payment (LKR)",
      max,
      "number",
      true,
      'min=".01" max="' + max + '" step=".01"',
    ) +
      field("method", "Method", "", ["Cash", "Card", "Bank transfer"]) +
      field("ref", "Reference"),
    "Save payment",
    async (b) => {
      if (await api("pay", { ...b, bill: id })) receipt(id);
    },
  );
}
function doctorsPage() {
  return (
    heading(
      "Doctors",
      "Clinical team and working hours",
      admin ? btn("Add doctor", "editDoctor()", "Plus", "primary") : "",
    ) +
    box(
      "Doctor directory",
      table(
        "Name|Specialty|Hours|Slot|Prefix|Fee|Status|",
        docs.map((d) => [
          esc(d.name),
          esc(d.specialty),
          esc(d.start + " – " + d.end),
          d.duration + " min",
          esc(d.prefix),
          money(d.fee * 100),
          pill(d.active ? "Active" : "Inactive"),
          admin ? link("Schedule", "editDoctor(" + d.id + ")", "Pencil") : "",
        ]),
      ),
    )
  );
}
const activeField = (x) =>
  field("active", "Status", x.active === false ? "Inactive" : "Active", [
    "Active",
    "Inactive",
  ]);
function editDoctor(id) {
  let d = id
    ? D(id)
    : { days: "12345", start: "08:00", end: "17:00", duration: 15, fee: 2500 };
  form(
    "Doctor & schedule",
    fields(d, [
      ["name", "Full name", "text", 1],
      ["specialty", "Specialty", "text", 1],
      ["prefix", "Token prefix (A–Z)", "text", 1, 'pattern="[A-Z]"'],
      ["slmc", "SLMC number"],
      ["phone", "Phone"],
      ["email", "Email", "email"],
      ["fee", "Consultation fee (LKR)", "number", 1],
      ["duration", "Slot length (min)", "number", 1],
      ["start", "Start", "time", 1],
      ["end", "End", "time", 1],
      ["breakStart", "Break starts", "time"],
      ["breakEnd", "Break ends", "time"],
      ["leave", "Unavailable date", "date"],
    ]) +
      activeField(d) +
      '<div class="wide actions">' +
      ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        .map(
          (n, i) =>
            "<label>" +
            n +
            '<input type="checkbox" name="weekday" value="' +
            i +
            '" ' +
            (d.days.includes(i) ? "checked" : "") +
            "></label>",
        )
        .join("") +
      "</div>",
    "Save doctor",
    (b) => {
      let days = [...document.querySelectorAll("[name=weekday]:checked")]
          .map((el) => el.value)
          .join(""),
        affected = bookings.filter(
          (a) =>
            a.doc === id &&
            a.date >= day() &&
            ["Confirmed", "Pending"].includes(a.status) &&
            (a.date === b.leave ||
              b.active === "Inactive" ||
              !days.includes(new Date(a.date).getUTCDay()) ||
              a.time < b.start ||
              a.time >= b.end),
        );
      if (
        affected.length &&
        !confirm(
          affected.length + " appointments need manual review. Save anyway?",
        )
      )
        return;
      return api("doctor", { doc: id, ...b, days });
    },
  );
}
function users() {
  return (
    heading(
      "Users & roles",
      "These staff profiles simulate permissions inside your private demo.",
      btn("Add profile", "editUser()", "UserPlus", "primary"),
    ) +
    box(
      "Staff directory",
      table(
        "Name|Role|Email|Status|",
        S.staff.map((t) => [
          esc(t.name),
          esc(t.role),
          esc(t.email),
          pill(t.active ? "Active" : "Inactive"),
          t.id === actor
            ? "Current profile"
            : link("Edit", "editUser(" + t.id + ")"),
        ]),
      ),
    )
  );
}
function editUser(id) {
  let u = by(S.staff, id);
  form(
    "Staff profile",
    fields(u, [
      ["name", "Name", "text", 1],
      ["email", "Email", "email"],
      [
        "role",
        "Role",
        ["Receptionist", "Doctor", "Clinic Admin", "Super Admin", "Accountant"],
      ],
    ]) +
      chooseDoc(u.doc) +
      activeField(u) +
      '<small class="wide">The doctor link is used only for doctor profiles.</small>',
    "Save profile",
    (b) => api("user", { ...b, id }),
  );
}
function audit() {
  return (
    heading("Audit log", "Recorded changes · Sri Lanka time") +
    box(
      "Activity",
      table(
        "Time|Staff|Action|Record|Status",
        S.events
          .slice()
          .reverse()
          .map((x) => [
            clock(x.stamp).slice(0, 19).replace("T", " "),
            esc(x.by),
            esc(x.action),
            esc(x.ref),
            esc(x.detail),
          ]),
      ),
    )
  );
}
function settings() {
  return (
    heading("Settings", "Clinic identity and record rules") +
    box(
      "Clinic profile",
      '<form class="form pad" onsubmit="event.preventDefault();saveCfg(this)">' +
        fields(cfg, [
          ["name", "Clinic name", "text", 1],
          ["prefix", "Patient ID prefix", "text", 1],
          ["address", "Address"],
          ["phone", "Phone"],
          ["lock", "Edit window (hours)", "number", 1],
        ]) +
        '<div class="actions"><button class="primary">Save settings</button></div></form>',
    )
  );
}
async function saveCfg(f) {
  if (await api("settings", Object.fromEntries(new FormData(f))))
    toast("Settings updated");
}
function summary() {
  let list = visits.filter(
      (v) => v.date >= from && v.date <= to && filtered(v),
    ),
    n = docs
      .filter((d) => !doc || d.id == doc)
      .map((d) => [d.name, list.filter((v) => v.doc === d.id).length]);
  return box(
    "Visit volume by doctor",
    '<div class="pad chart">' +
      n
        .map(
          ([name, count]) =>
            "<div>" +
            count +
            '<div class="bar" style="height:' +
            Math.round((80 * count) / Math.max(1, ...n.map((x) => x[1]))) +
            'px"></div><small>' +
            esc(name) +
            "</small></div>",
        )
        .join("") +
      "</div>",
  );
}
function dataRows() {
  let inRange = (r) => r.date >= from && r.date <= to;
  if (reportType === "Invoices" || cash)
    return [
      ["Date", "Invoice", "Status", "Billed LKR", "Paid LKR"],
      ...S.bills
        .filter(inRange)
        .map((b) => [
          b.date,
          b.id,
          paid(b),
          b.void ? 0 : b.total / 100,
          b.paid / 100,
        ]),
    ];
  if (reportType === "Patients")
    return [
      ["Registered", "Patient ID", "Gender"],
      ...people.filter(inRange).map((p) => [p.date, p.code, p.gender]),
    ];
  let ap = reportType === "Appointments";
  return [
    ["Date", "Doctor", "Status", ap ? "Time" : "Visit"],
    ...(ap ? bookings : visits)
      .filter(inRange)
      .filter(filtered)
      .map((x) => [x.date, D(x.doc).name, x.status, ap ? x.time : x.code]),
  ];
}
function reports() {
  let [head, ...rows] = dataRows();
  return (
    heading(
      "Reports",
      "Activity by date range",
      btn("Export CSV", "downloadReport()", "Download") +
        btn("Print / PDF", "downloadReport(true)", "Printer"),
    ) +
    box(
      "Report filters",
      '<div class="actions pad">' +
        sel(
          cash
            ? ["Invoices"]
            : ["Visits", "Appointments", "Patients", "Invoices"],
          reportType,
          "reportType=this.value;content()",
        ) +
        doctorFilter() +
        field(
          "from",
          "From",
          from,
          "date",
          1,
          'onchange="from=this.value;content()"',
        ) +
        field("to", "To", to, "date", 1, 'onchange="to=this.value;content()"') +
        "</div>",
    ) +
    "<br>" +
    (from > to
      ? '<p class="error">Check the date range</p>'
      : (!cash ? summary() + "<br>" : "") +
        box(
          rows.length + " records",
          table(
            head.join("|"),
            rows.map((r) => r.map(esc)),
          ),
        ))
  );
}
async function downloadReport(print = false) {
  if (from > to || !from || !to) return toast("Check date range");
  if (!(await api("export"))) return;
  let [head, ...rows] = dataRows();
  if (print)
    return printPage(
      "Report · " + from + " – " + to,
      table(
        head.join("|"),
        rows.map((r) => r.map(esc)),
      ),
    );
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        [head, ...rows]
          .map((row) =>
            row
              .map(
                (x) =>
                  '"' +
                  String(x)
                    .replace(/^([=+@-])/, "'$1")
                    .replaceAll('"', '""') +
                  '"',
              )
              .join(","),
          )
          .join("\n"),
      ],
      { type: "text/csv" },
    ),
  );
  a.download = "clinic-report.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// Isolated, per-page demo. Never call the shared database.
const sandbox = (() => {
  const tables =
    "people docs visits bookings charts bills staff events config".split(" ");
  const check = (ok, msg = "Action unavailable for this role or record") => {
    if (!ok) throw new Error(msg);
  };
  const get = (a, id) => a.find((r) => r.id === Number(id)),
    add = (a, data) => {
      let r = { ...data, id: (a.at(-1)?.id || 0) + 1 };
      a.push(r);
      return r;
    };
  function seed(s) {
    add(s.config, {
      name: "CliniCore",
      prefix: "CLN-P",
      address: "Colombo, Sri Lanka",
      phone: "",
      lock: 24,
    });
    add(s.staff, { name: "Nimali Perera", role: "Receptionist", active: true });
    add(s.staff, { name: "Arun Silva", role: "Super Admin", active: true });
    ["Anjali Perera", "Kasun Silva", "Nadia Rahman"].forEach((name, i) => {
      let d = add(s.docs, {
        name: "Dr. " + name,
        specialty: ["General Medicine", "Cardiology", "Paediatrics"][i],
        prefix: "ABC"[i],
        fee: 2500,
        duration: 15,
        days: "0123456",
        start: "08:00",
        end: "20:00",
        active: true,
      });
      add(s.staff, { name: d.name, doc: d.id, role: "Doctor", active: true });
    });
    add(s.staff, { name: "Ravi Fernando", role: "Accountant", active: true });
    let names =
      "Amaya Fernando|Kasun Jayasinghe|Nethmi Perera|Dinesh Kumar|Shanika Silva|Mohamed Iqbal|Tharushi Dias|Ruwan Bandara|Anika Joseph|Sahan Rodrigo|Isuri Gamage|Rizwan Ali|Dinuli Senanayake|Nimal De Silva|Ayesha Khan|Lahiru Perera|Sachini Wijesinghe|Vijay Raj|Nilani Costa|Ashan Mendis|Hiruni Silva|Naveen Fernando|Inoka Dias|Dilan Fernando".split(
        "|",
      );
    names.forEach((name, i) =>
      add(s.people, {
        name,
        code: "CLN-P" + pad(i + 1, 4),
        gender: i % 2 ? "Male" : "Female",
        dob: 1980 + i + "-04-12",
        phone: "07000000" + pad(i + 1),
        date: day(-i),
      }),
    );
    for (let j = 0; j < 7; j++) {
      let date = day(-j);
      for (let i = 0; i < [12, 9, 14, 8, 10, 6, 9][j]; i++) {
        let d = s.docs[i % 3],
          p = ((i + 8 + j) % 24) + 1;
        let v = add(s.visits, {
          p,
          doc: d.id,
          date,
          code: "VIS-" + date.replaceAll("-", "") + "-" + pad(i + 1, 3),
          token: d.prefix + pad(1 + Math.floor(i / 3), 3),
          status: "Completed",
          type: "Walk-in",
          stamp: Date.now() - j * 86400000 - (90 + i * 10) * 60000,
        });
        if (!j)
          add(s.bills, {
            p,
            v: v.id,
            date,
            total: 250000,
            paid: i < 9 ? 250000 : 0,
            items: "Consultation",
            payments: i < 9 ? [{ amount: 250000, date, method: "Cash" }] : [],
          });
      }
    }
    [1, 2, 3, 4, 5, 6, 7, 8].forEach((p, i) => {
      let d = s.docs[i % 3];
      add(s.visits, {
        p,
        doc: d.id,
        date: day(),
        code: "VIS-" + day().replaceAll("-", "") + "-" + pad(i + 13, 3),
        token: d.prefix + pad(5 + Math.floor(i / 3), 3),
        status: i < 2 ? "In consultation" : i === 2 ? "Called" : "Waiting",
        type: "Walk-in",
        stamp: Date.now() - [35, 31, 24, 18, 15, 12, 8, 4][i] * 60000,
      });
    });
    for (let i = 0; i < 10; i++)
      add(s.bookings, {
        p: 9 + i,
        doc: (i % 3) + 1,
        date: day(),
        time: time(540 + i * 45),
        duration: 15,
        status: i % 4 === 2 ? "Pending" : "Confirmed",
      });
  }
  function change(s, u, action, b) {
    let admin = u.role.endsWith("Admin"),
      front = admin || u.role === "Receptionist",
      doctor = u.role === "Doctor",
      finance = front || u.role === "Accountant",
      own = (r) => doctor && r.doc === u.doc;
    const today = day(),
      stamp = Date.now(),
      cfg = s.config[0],
      str = (k, required = false) => {
        let x = String(b[k] ?? "").trim();
        check(x.length <= 3000 && (!required || x), "Check " + k);
        return x;
      },
      fields = (keys) =>
        Object.fromEntries(keys.split(" ").map((k) => [k, str(k)]));
    let p = get(s.people, b.p),
      d = get(s.docs, b.doc),
      a = get(s.bookings, b.a),
      v = get(s.visits, b.v),
      bill = get(s.bills, b.bill),
      active = p && !p.merged;
    let result = {},
      reason = str("reason");
    if (action === "patient") {
      check(front && (!b.p || active));
      let x = fields(
        "name dob gender phone alt address email emergency contact guardian relation notes",
      );
      check(
        x.name &&
          x.gender &&
          /^\d{4}-\d\d-\d\d$/.test(x.dob) &&
          isFinite(Date.parse(x.dob)) &&
          x.dob <= today &&
          validPhone(x.phone),
        "Check name, date of birth and phone number",
      );
      check(
        age(x.dob) >= 18 || (x.guardian && x.relation),
        "Enter guardian and relationship",
      );
      check(
        b.confirm ||
          !s.people.some(
            (y) =>
              !y.merged &&
              y !== p &&
              (phone(y.phone) === phone(x.phone) ||
                (y.dob === x.dob &&
                  y.name.toLowerCase() === x.name.toLowerCase())),
          ),
        "Confirm the possible duplicate first",
      );
      if (p) Object.assign(p, x);
      else
        p = add(s.people, {
          ...x,
          code: cfg.prefix + pad(s.people.length + 1, 4),
          date: today,
        });
      result.p = p.id;
    } else if (action === "merge") {
      let other = get(s.people, b.other);
      check(admin && active && other && !other.merged && other !== p && reason);
      for (let r of [...s.visits, ...s.bookings, ...s.bills, ...s.charts])
        if (r.p === other.id) r.p = p.id;
      other.merged = p.id;
      for (let y of s.people) if (y.merged === other.id) y.merged = p.id;
    } else if (action === "booking") {
      check(
        active &&
          d?.active &&
          (front || own({ doc: d.id })) &&
          (!b.a ||
            (a &&
              a.p === p.id &&
              (front || own(a)) &&
              ["Pending", "Confirmed"].includes(a.status))),
      );
      check(
        slots(d, b.date, s.bookings, a?.id).includes(b.time),
        "Choose an available future slot",
      );
      let x = {
        p: p.id,
        doc: d.id,
        date: str("date"),
        time: str("time"),
        duration: d.duration,
        reason,
        status: b.status === "Pending" ? "Pending" : "Confirmed",
      };
      if (a) Object.assign(a, x);
      else a = add(s.bookings, x);
    } else if (action === "appointment") {
      check(
        a &&
          (front || own(a)) &&
          ["Pending", "Confirmed"].includes(a.status) &&
          ["Confirmed", "Cancelled", "No show"].includes(b.status),
      );
      if (b.status === "Cancelled") check(reason, "Enter cancellation reason");
      if (b.status === "No show")
        check(
          a.date + "T" + a.time <= clock(stamp - 900000).slice(0, 16),
          "Allow a 15 minute grace period",
        );
      Object.assign(a, {
        status: b.status,
        updated: stamp,
        changeReason: reason,
      });
    } else if (action === "visit") {
      check(
        front &&
          active &&
          d?.active &&
          d.leave !== today &&
          d.days.includes(String(new Date(today).getUTCDay())),
        "Select an available doctor",
      );
      if (b.a)
        check(
          a &&
            a.status === "Confirmed" &&
            a.date === today &&
            a.doc === d.id &&
            a.p === p.id,
        );
      let list = s.visits.filter((r) => r.date === today);
      check(
        b.confirm || !list.some((r) => r.p === p.id),
        "Confirm a repeat visit",
      );
      if (a) a.status = "Checked in";
      v = add(s.visits, {
        p: p.id,
        doc: d.id,
        date: today,
        stamp,
        status: "Waiting",
        priority: str("priority"),
        reason,
        a: a?.id,
        type: a ? "Appointment" : "Walk-in",
        code:
          "VIS-" + today.replaceAll("-", "") + "-" + pad(list.length + 1, 3),
        token:
          d.prefix +
          pad(
            1 +
              list.filter((r) => r.doc === d.id || r.token.startsWith(d.prefix))
                .length,
            3,
          ),
      });
      result.v = v.id;
    } else if (action === "status") {
      check(v && (front || own(v)) && ["Waiting", "Called"].includes(v.status));
      if (b.status === "Priority") {
        check(reason);
        v.priority = reason;
      } else {
        check(
          ["Cancelled", "No show"].includes(b.status) ||
            (b.status === "Called" && v.status === "Waiting") ||
            (b.status === "In consultation" && own(v) && v.status === "Called"),
        );
        if (b.status === "Cancelled") check(reason);
        v.status = b.status;
        v.changeReason = reason;
        if (v.a && ["Cancelled", "No show"].includes(v.status))
          get(s.bookings, v.a).status = v.status;
      }
    } else if (action === "chart") {
      check(v && own(v) && ["In consultation", "Completed"].includes(v.status));
      let c = s.charts.find((r) => r.v === v.id);
      if (v.status === "Completed")
        check(
          c &&
            c.by === u.id &&
            b.final &&
            stamp - c.finished < cfg.lock * 3600000,
          "Record locked. Add an addendum.",
        );
      let x = fields(
        "complaint symptoms history allergies meds bp pulse temp weight height oxygen exam diagnosis plan advice follow",
      );
      if (b.final)
        check(x.complaint && x.diagnosis, "Enter complaints and assessment");
      check(
        Array.isArray(b.rx) &&
          b.rx.length <= 40 &&
          b.rx.every(
            (row) =>
              Array.isArray(row) &&
              row.length === 5 &&
              row.every((z) => typeof z === "string" && z.length < 500) &&
              (!b.final || row.slice(0, 4).every((z) => z.trim())),
          ),
        "Complete each prescription line",
      );
      if (!c)
        c = add(s.charts, {
          v: v.id,
          p: v.p,
          by: u.id,
          versions: [],
          notes: [],
        });
      if (c.finished) c.versions.push({ ...c, versions: [], notes: [] });
      Object.assign(c, x, { rx: b.rx, updated: stamp });
      if (b.final) {
        c.finished ||= stamp;
        v.status = "Completed";
        if (v.a) get(s.bookings, v.a).status = "Completed";
      }
    } else if (action === "addendum") {
      let c = s.charts.find((r) => r.v === v?.id);
      check(c?.finished && own(v) && c.by === u.id && reason);
      c.notes.push({ reason, stamp, by: u.id });
    } else if (action === "invoice") {
      check(
        finance &&
          v?.status === "Completed" &&
          !s.bills.some((t) => t.v === v.id && !t.void),
      );
      let total = Math.round(Number(b.total) * 100);
      check(Number.isSafeInteger(total) && total > 0, "Check invoice amount");
      bill = add(s.bills, {
        p: v.p,
        v: v.id,
        total,
        items: str("items", true),
        paid: 0,
        date: today,
        payments: [],
      });
    } else if (action === "pay") {
      let amount = Math.round(Number(b.amount) * 100);
      check(
        finance &&
          bill &&
          !bill.void &&
          Number.isSafeInteger(amount) &&
          amount > 0 &&
          amount <= bill.total - bill.paid,
        "Check outstanding balance",
      );
      bill.paid += amount;
      bill.payments.push({
        amount,
        date: today,
        method: str("method", true),
        ref: str("ref"),
        by: u.id,
      });
    } else if (action === "void") {
      check((admin || u.role === "Accountant") && bill && !bill.paid && reason);
      bill.void = reason;
    } else if (action === "doctor") {
      check(admin);
      let x = {
        ...fields(
          "name specialty prefix start end days leave breakStart breakEnd email phone slmc",
        ),
        duration: +b.duration,
        fee: +b.fee,
        active: b.active === "Active",
      };
      check(
        x.name &&
          /^[A-Z]$/.test(x.prefix) &&
          !s.docs.some((y) => y !== d && y.prefix === x.prefix) &&
          x.start < x.end &&
          x.days &&
          x.duration >= 5 &&
          Number.isInteger(x.duration) &&
          x.fee >= 0 &&
          (!x.breakStart || x.breakStart < x.breakEnd),
        "Check prefix, hours, days, duration and fee",
      );
      if (d) Object.assign(d, x);
      else d = add(s.docs, x);
    } else if (action === "user") {
      check(admin);
      let t = get(s.staff, b.id),
        role = str("role", true);
      check(
        [
          "Doctor",
          "Receptionist",
          "Accountant",
          "Clinic Admin",
          "Super Admin",
        ].includes(role) &&
          (![role, t?.role].includes("Super Admin") ||
            u.role === "Super Admin") &&
          t !== u &&
          (role !== "Doctor" || d),
      );
      let x = {
        name: str("name", true),
        email: str("email"),
        role,
        active: b.active === "Active",
        doc: role === "Doctor" ? d.id : null,
      };
      if (t) Object.assign(t, x);
      else add(s.staff, x);
    } else if (action === "settings") {
      check(
        u.role === "Super Admin" &&
          /^[A-Z-]{1,10}$/.test(b.prefix) &&
          +b.lock >= 0 &&
          +b.lock <= 168 &&
          str("name", true),
      );
      Object.assign(cfg, fields("name prefix address phone"), {
        lock: +b.lock,
      });
    } else if (action === "export") {
      check(admin || doctor || u.role === "Accountant");
    } else throw Error("Unknown action");
    add(s.events, {
      stamp,
      by: u.name,
      action,
      ref:
        v?.code ||
        p?.code ||
        (a
          ? "Appointment " + a.id
          : bill
            ? "Invoice " + bill.id
            : d?.name || ""),
      detail: str("status"),
    });
    return result;
  }
  function view(s, u) {
    const admin = u.role.endsWith("Admin"),
      doctor = u.role === "Doctor",
      cash = u.role === "Accountant";
    return {
      ...s,
      people: s.people.map((p) =>
        cash ? { id: p.id, code: p.code, name: p.name, merged: p.merged } : p,
      ),
      visits: s.visits
        .filter((v) => !doctor || v.doc === u.doc || v.status === "Completed")
        .map((v) =>
          cash
            ? {
                id: v.id,
                code: v.code,
                p: v.p,
                date: v.date,
                doc: v.doc,
                status: v.status,
              }
            : v,
        ),
      bookings: s.bookings.filter((a) => !cash && (!doctor || a.doc === u.doc)),
      bills: doctor ? [] : s.bills,
      charts: doctor ? s.charts.filter((c) => c.finished || c.by === u.id) : [],
      events: admin ? s.events : [],
      staff: admin
        ? s.staff
        : s.staff
            .filter((t) => t.active)
            .map(({ id, name, role, doc }) => ({ id, name, role, doc })),
      me: u,
    };
  }

  let state = Object.fromEntries(tables.map((t) => [t, []]));
  seed(state);
  let version = 1;
  return (action, b) => {
    const draft = structuredClone(state);
    let u = get(draft.staff, b.actor);
    if (!u?.active) throw Error("Inactive demo profile");
    let result = {};
    if (action !== "state") {
      result = change(draft, u, action, b);
      state = draft;
      version++;
    }
    return { ...view(draft, u), version, result };
  };
})();
api();
setInterval(() => {
  if (
    S &&
    !modal.open &&
    !document.hidden &&
    !$(".drop")?.childElementCount &&
    !document.activeElement?.matches("input,textarea,select")
  )
    api("state", {}, true);
}, 15000);
