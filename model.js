const pad = (n, w = 2) => String(n).padStart(w, "0"),
  clock = (t = Date.now()) => new Date(t + 19800000).toISOString(),
  day = (i = 0) => clock(Date.now() + i * 86400000).slice(0, 10),
  time = (n) => pad(Math.floor(n / 60)) + ":" + pad(n % 60),
  minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)),
  age = (d) =>
    +day().slice(0, 4) - Number(d.slice(0, 4)) - (day().slice(5) < d.slice(5)),
  phone = (s) => s.replace(/[ ()-]/g, "").replace(/^\+94/, "0"),
  validPhone = (s) => /^(07\d{8}|\+[1-9]\d{7,14})$/.test(phone(s));
function slots(d, date, list, except) {
  if (
    !d?.active ||
    d.leave === date ||
    date < day() ||
    !d.days.includes(String(new Date(date).getUTCDay()))
  )
    return [];
  let a = [];
  for (
    let i = minutes(d.start);
    i + d.duration <= minutes(d.end);
    i += d.duration
  ) {
    if (
      d.breakStart &&
      i < minutes(d.breakEnd) &&
      i + d.duration > minutes(d.breakStart)
    )
      continue;
    if (date + "T" + time(i) <= clock().slice(0, 16)) continue;
    if (
      !list.some(
        (b) =>
          b.id !== except &&
          b.doc === d.id &&
          b.date === date &&
          !["Cancelled", "No show"].includes(b.status) &&
          minutes(b.time) < i + d.duration &&
          minutes(b.time) + b.duration > i,
      )
    )
      a.push(time(i));
  }
  return a;
}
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
      code: "VIS-" + today.replaceAll("-", "") + "-" + pad(list.length + 1, 3),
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
      c = add(s.charts, { v: v.id, p: v.p, by: u.id, versions: [], notes: [] });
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
    Object.assign(cfg, fields("name prefix address phone"), { lock: +b.lock });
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
      (a ? "Appointment " + a.id : bill ? "Invoice " + bill.id : d?.name || ""),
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
export async function run(db,b) {
  const {action,actor,version}=b;
  const read="SELECT revision, records FROM clinicore_demo WHERE id=1";
  let row=(await db.query(read)).rows[0];
  if (!row) {
    const records=Object.fromEntries(tables.map(t=>[t,[]]));
    seed(records);
    await db.query("INSERT INTO clinicore_demo(id,revision,records) VALUES (1,1,$1::jsonb) ON CONFLICT DO NOTHING",[JSON.stringify(records)]);
    row=(await db.query(read)).rows[0];
  }
  const s=row.records;
  let u=get(s.staff,actor||1);
  if(!u?.active && action==='state') u=s.staff.find(t=>t.active&&t.role==='Super Admin');
  if(!u?.active)return [403,{error:'Inactive demo profile'}];
  let result={};
  if(action!=='state'){
    const conflict=[409,{error:'Records changed. Refresh and try again.'}];
    if(version!==row.revision)return conflict;
    try{result=change(s,u,action,b)}catch(e){return [400,{error:e instanceof TypeError?'Invalid input':e.message}]}
    const update=await db.query('UPDATE clinicore_demo SET records=$1::jsonb,revision=revision+1 WHERE id=1 AND revision=$2 RETURNING revision',[JSON.stringify(s),version]);
    if(!update.rows.length)return conflict;
    row.revision++;
  }
  return [200,{...view(s,u),version:row.revision,result}];
}
export const schema='CREATE TABLE IF NOT EXISTS clinicore_demo (id integer PRIMARY KEY CHECK(id=1), revision integer NOT NULL, records jsonb NOT NULL)';
