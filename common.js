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
