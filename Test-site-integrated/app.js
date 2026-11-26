"use strict";

const page = document.body.dataset.page;
const $ = (id) => document.getElementById(id);
const PREFIX = "shinhan.demo.v1.";

function readList(key) {
  return JSON.parse(localStorage.getItem(PREFIX + key) || "[]");
}

function saveList(key, value) {
  localStorage.setItem(PREFIX + key, JSON.stringify(value));
}

function currentUser() {
  const id = sessionStorage.getItem(PREFIX + "user");
  return readList("accounts").find((account) => account.id === id) || null;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function goToLogin(destination) {
  const allowed = ["works.html", "write.html", "reservation.html", "notice.html"];
  sessionStorage.setItem(
    PREFIX + "returnTo",
    allowed.includes(destination) ? destination : "works.html"
  );
  location.href = "login.html";
}

function renderSharedLayout() {
  const header = $("site-header");
  if (header) {
    header.innerHTML = `
      <div class="header-inner">
        <a class="brand" href="index.html">신한대학교</a>
        <span class="department">소프트웨어융합학과</span>
        <nav aria-label="주 메뉴">
          <a href="works.html">작품 소개</a>
          <a href="reservation.html">시설 예약</a>
          <a href="notice.html">공지사항</a>
        </nav>
      </div>`;
  }

  const panel = $("right-panel");
  if (!panel) return;

  const box = element("section", undefined, "account-box");
  const user = currentUser();

  if (user) {
    box.append(element("strong", user.name + "님"));
    box.append(element("p", "로그인 중"));

    const logout = element("button", "로그아웃");
    logout.addEventListener("click", () => {
      sessionStorage.removeItem(PREFIX + "user");
      sessionStorage.removeItem(PREFIX + "reservationDraft");
      location.href = "index.html";
    });
    box.append(logout);
  } else {
    box.append(element("p", "로그인/개인정보"));
    const login = element("a", "로그인");
    login.href = "login.html";
    login.addEventListener("click", (event) => {
      event.preventDefault();
      goToLogin(page + ".html");
    });
    box.append(login);
  }

  const banner = element("a", "공간예약 바로가기 →", "side-banner");
  banner.href = "reservation.html";
  panel.append(box, banner);
}

/* 공지 데이터. 날짜와 본문은 과제 시연용 예시입니다. */
const notices = [
  {
    id: "space",
    date: "2026-10-21",
    title: "시설 예약 이용 안내",
    body: "시설 예약에서 캠퍼스와 공간 종류를 선택해 주세요. 달력에서 원하는 날짜를 누르면 이용 가능한 시간대를 확인할 수 있습니다."
  },
  {
    id: "capstone",
    date: "2026-10-20",
    title: "캡스톤 프로젝트 작품 등록 안내",
    body: "작품 소개의 글쓰기 버튼을 눌러 프로젝트를 등록해 주세요. 작품명과 한 줄 소개는 목록에 표시되며, 상세 내용은 카드를 눌러 확인할 수 있습니다."
  },
  {
    id: "micro",
    date: "2026-10-15",
    title: "마이크로스톤 참여 안내",
    body: "작품 소개 화면에서 마이크로스톤 분류를 선택하면 해당 활동을 모아 볼 수 있습니다."
  },
  {
    id: "activity",
    date: "2026-10-11",
    title: "대외 활동 프로그램 안내",
    body: "공모전, 설명회 등과 관련된 게시물은 작품 소개의 대외 활동 분류에서 확인해 주세요."
  }
];

function renderHome() {
  for (const notice of notices) {
    const link = element("a", undefined, "home-notice");
    link.href = "notice.html#" + notice.id;

    const date = element("span", undefined, "date-box");
    date.append(
      element("strong", notice.date.slice(8)),
      element("small", notice.date.slice(0, 7).replace("-", "."))
    );
    link.append(date, element("strong", notice.title));
    $("home-notices").append(link);
  }
}

function renderNotices() {
  for (const notice of notices) {
    const row = element("details", undefined, "notice-row");
    row.id = notice.id;
    const summary = element("summary");
    const date = element("time", notice.date);
    date.dateTime = notice.date;
    summary.append(date, document.createTextNode(notice.title));
    row.append(summary, element("p", notice.body));
    $("notice-list").append(row);
  }

  function openLinkedNotice() {
    const linked = $(location.hash.slice(1));
    if (linked && linked.tagName === "DETAILS") {
      linked.open = true;
      linked.scrollIntoView({ block: "nearest" });
    }
  }

  openLinkedNotice();
  window.addEventListener("hashchange", openLinkedNotice);
}

const sampleWorks = window.WorksStore?.sampleWorks || [];

/* 작품 목록: 팝업 대신 별도 상세 페이지로 이동합니다. */
function initWorks() {
  let category = new URLSearchParams(location.search).get("category") || "전체";
  if (!["전체", "캡스톤 프로젝트", "마이크로스톤", "대외 활동"].includes(category)) category = "전체";
  let query = "";
  const newId = new URLSearchParams(location.search).get("created");

  function render() {
    const counts = new Map(readList("views").map(item => [item.id, item.count]));
    const works = WorksStore.getAll().filter(work => {
      const matchesCategory = category === "전체" || category === work.category;
      const searchable = [work.title, work.summary, work.body, work.author].join(" ").toLowerCase();
      return matchesCategory && searchable.includes(query);
    });
    works.sort((a, b) => {
      if ($("work-sort").value === "popular") {
        const diff = (counts.get(b.id) || 0) - (counts.get(a.id) || 0);
        if (diff) return diff;
      }
      if ($("work-sort").value === "closing") {
        const diff = (a.end || "9999").localeCompare(b.end || "9999");
        if (diff) return diff;
      }
      return String(b.created || "").localeCompare(String(a.created || ""));
    });

    const list = $("work-list");
    list.replaceChildren();
    $("work-count").textContent = "총 " + works.length + "건";
    $("empty-works").hidden = works.length !== 0;
    for (const work of works) {
      const card = element("a", undefined, "work-card" + (work.id === newId ? " just-created" : ""));
      card.href = "works-detail.html?id=" + encodeURIComponent(work.id);
      const top = element("span", undefined, "card-top");
      const cover = Array.isArray(work.images) && work.images.length ? work.images[0] : null;
      const coverURL = cover && WorksStore.safeMediaURL(cover.src, true);
      if (coverURL) {
        const image = element("img", undefined, "card-cover");
        image.src = coverURL;
        image.alt = "";
        image.loading = "lazy";
        image.addEventListener("error", () => { image.remove(); top.classList.remove("has-cover"); });
        top.classList.add("has-cover");
        top.append(image);
      }
      top.append(element("span", work.kind || (work.end ? "프로그램" : "작품"), "card-tag"));
      const body = element("span", undefined, "card-body");
      body.append(element("span", work.category, "category-label"), element("strong", work.title), element("small", work.summary));
      card.append(top, body);
      list.append(card);
    }
  }

  $("categories").querySelectorAll("[data-category]").forEach(button => {
    button.classList.toggle("active", button.dataset.category === category);
  });
  $("categories").addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    category = button.dataset.category;
    for (const item of $("categories").querySelectorAll("button")) item.classList.toggle("active", item === button);
    render();
  });
  $("search-form").addEventListener("submit", event => {
    event.preventDefault();
    query = $("keyword").value.trim().toLowerCase();
    render();
  });
  $("work-sort").addEventListener("change", render);
  window.addEventListener("storage", event => {
    if (event.key === PREFIX + "posts") render();
  });
  if (newId && WorksStore.getById(newId)) {
    const banner = $("created-message");
    banner.hidden = false;
    banner.textContent = "게시물이 등록되었습니다. 목록에서 작품을 선택하면 상세 페이지로 이동합니다. (이 브라우저에 저장됨)";
  }
  render();
}

function initWrite() {
  if (!currentUser()) {
    goToLogin("write.html");
    return;
  }

  $("write-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const user = currentUser();
    if (!user) {
      goToLogin("write.html");
      return;
    }

    const title = $("post-title").value.trim();
    const summary = $("post-summary").value.trim();
    const body = $("post-body").value.trim();

    if (!title || !summary || !body) {
      $("write-message").textContent = "작품명, 한 줄 소개, 상세 내용을 입력해 주세요.";
      return;
    }

    const posts = readList("posts");
    posts.push({
      id: crypto.randomUUID(),
      category: $("post-category").value,
      title, summary, body,
      author: user.name,
      created: new Date().toISOString(),
      end: ""
    });
    saveList("posts", posts);
    location.href = "works.html";
  });
}

/* 시연용 계정. 비밀번호 원문 대신 계정별 소금값과 검증값을 저장합니다. */
function hex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function passwordKey(password, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt: encoder.encode(salt),
    iterations: 210000,
    hash: "SHA-256"
  }, key, 256);
  return hex(new Uint8Array(bits));
}

function initSignup() {
  $("signup-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector("button[type=submit]");
    const name = $("signup-name").value.trim();
    const id = $("signup-id").value.trim();
    const password = $("signup-password").value;
    const message = $("signup-message");

    if (!name || !id) {
      message.textContent = "이름과 아이디를 입력해 주세요.";
      return;
    }
    if (password !== $("signup-confirm").value) {
      message.textContent = "비밀번호 확인이 일치하지 않습니다.";
      return;
    }

    submit.disabled = true;
    try {
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      const verifier = await passwordKey(password, salt);
      const accounts = readList("accounts");

      if (accounts.some((account) => account.id === id)) {
        message.textContent = "이미 가입한 학번입니다.";
        return;
      }

      accounts.push({ id, name, salt, verifier });
      saveList("accounts", accounts);
      sessionStorage.setItem(PREFIX + "newId", id);
      location.href = "login.html";
    } catch {
      message.textContent = "가입 정보를 저장할 수 없습니다. localhost에서 실행했는지 확인해 주세요.";
    } finally {
      submit.disabled = false;
    }
  });
}

function initLogin() {
  const newId = sessionStorage.getItem(PREFIX + "newId");
  if (newId) {
    $("login-id").value = newId;
    $("login-message").textContent = "가입이 완료됐습니다. 비밀번호를 입력해 주세요.";
    sessionStorage.removeItem(PREFIX + "newId");
  }

  $("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = event.currentTarget.querySelector("button[type=submit]");
    submit.disabled = true;
    try {
      const id = $("login-id").value.trim();
      const account = readList("accounts").find((item) => item.id === id);
      const password = $("login-password").value;

      if (!account || await passwordKey(password, account.salt) !== account.verifier) {
        $("login-message").textContent = "아이디와 비밀번호를 확인해 주세요.";
        return;
      }

      sessionStorage.setItem(PREFIX + "user", id);
      const next = sessionStorage.getItem(PREFIX + "returnTo");
      sessionStorage.removeItem(PREFIX + "returnTo");
      const allowed = ["works.html", "write.html", "reservation.html", "notice.html"];
      location.href = allowed.includes(next) ? next : "works.html";
    } catch {
      $("login-message").textContent = "로그인을 완료하지 못했습니다. 실행 주소를 확인해 주세요.";
    } finally {
      submit.disabled = false;
    }
  });
}

/* 시설 예약. 원본 시안에 맞춰 2026년 10월부터 표시합니다. */
function initReservation() {
  const hours = ["09:00–10:00", "10:00–11:00", "11:00–12:00",
                 "13:00–14:00", "14:00–15:00", "15:00–16:00"];
  const campuses = ["의정부", "동두천"];
  const roomTypes = ["회의실", "강의실", "프로젝트실"];
  let year = 2026;
  let month = 9;
  let roomType = "회의실";
  let selectedDate = "";

  function dateKey(day) {
    return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function roomOptions() {
    const chosen = $("campus").value;
    const sites = chosen === "전체" ? campuses : [chosen];
    return sites.flatMap((site) => ["A", "B"].map((letter) => `${site} ${roomType} ${letter}`));
  }

  function availableHours(date, room, bookings) {
    return hours.filter((time) => !bookings.some((item) =>
      item.date === date && item.room === room && item.time === time
    ));
  }

  function renderCalendar() {
    $("month-title").textContent = `${year}년 ${month + 1}월`;
    const grid = $("calendar-days");
    grid.replaceChildren();

    const first = new Date(year, month, 1).getDay();
    const total = new Date(year, month + 1, 0).getDate();
    const bookings = readList("bookings");
    const user = currentUser();
    const rooms = roomOptions();

    for (let i = 0; i < first; i++) grid.append(element("span"));

    for (let day = 1; day <= total; day++) {
      const date = dateKey(day);
      const weekday = new Date(year, month, day).getDay();
      const weekdayOpen = weekday !== 0 && weekday !== 6;
      const open = weekdayOpen && rooms.some((room) =>
        availableHours(date, room, bookings).length > 0
      );
      const mine = user && bookings.some((item) =>
        item.userId === user.id && item.date === date && rooms.includes(item.room)
      );

      const button = element("button", undefined, "day");
      button.type = "button";
      button.disabled = !open;
      button.classList.toggle("available", open);
      button.classList.toggle("mine", Boolean(mine));
      button.classList.toggle("selected", date === selectedDate);
      button.setAttribute("aria-label", `${date} ${mine ? "나의 예약" : open ? "신청 가능" : "신청 불가"}`);
      button.append(element("span", String(day)));
      if (mine || open) button.append(element("small", mine ? "나의 예약" : "신청하기"));
      button.addEventListener("click", () => openForm(date));
      grid.append(button);
    }
  }

  function updateTimes(preferredTime) {
    const select = $("booking-time");
    select.replaceChildren();
    const times = availableHours(selectedDate, $("booking-room").value, readList("bookings"));
    for (const time of times) select.add(new Option(time, time));
    if (times.includes(preferredTime)) select.value = preferredTime;
    $("booking-form").querySelector("button[type=submit]").disabled = times.length === 0;
  }

  function openForm(date, preferredRoom, preferredTime) {
    selectedDate = date;
    $("booking-form").hidden = false;
    $("booking-title").textContent = `${date} ${roomType} 신청`;
    $("booking-message").textContent = "";
    const rooms = roomOptions().filter((room) =>
      availableHours(date, room, readList("bookings")).length > 0
    );
    const select = $("booking-room");
    select.replaceChildren();
    for (const room of rooms) select.add(new Option(room, room));
    if (rooms.includes(preferredRoom)) select.value = preferredRoom;
    updateTimes(preferredTime);
    renderCalendar();
    $("booking-form").scrollIntoView({ block: "nearest" });
  }

  function closeForm() {
    selectedDate = "";
    $("booking-form").hidden = true;
    renderCalendar();
  }

  function moveMonth(offset) {
    const next = new Date(year, month + offset, 1);
    year = next.getFullYear();
    month = next.getMonth();
    closeForm();
  }

  function showView(mine) {
    $("calendar-view").hidden = mine;
    $("my-bookings-view").hidden = !mine;
    $("show-calendar").classList.toggle("active", !mine);
    $("show-bookings").classList.toggle("active", mine);
  }

  function showBookings() {
    const user = currentUser();
    if (!user) {
      sessionStorage.setItem(PREFIX + "reservationDraft", JSON.stringify({ view: "mine" }));
      goToLogin("reservation.html");
      return;
    }

    showView(true);
    const list = $("my-bookings");
    list.replaceChildren();
    const bookings = readList("bookings")
      .filter((item) => item.userId === user.id)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

    if (!bookings.length) list.append(element("p", "아직 신청한 예약이 없습니다."));

    for (const item of bookings) {
      const row = element("article", undefined, "booking-row");
      row.append(element("strong", item.room), element("p", `${item.date} · ${item.time}`));
      list.append(row);
    }
  }

  $("prev-month").addEventListener("click", () => moveMonth(-1));
  $("next-month").addEventListener("click", () => moveMonth(1));
  $("campus").addEventListener("change", closeForm);
  $("booking-room").addEventListener("change", () => updateTimes());
  $("show-calendar").addEventListener("click", () => {
    showView(false);
    closeForm();
  });
  $("show-bookings").addEventListener("click", showBookings);

  $("room-tabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-room]");
    if (!button) return;
    roomType = button.dataset.room;
    for (const tab of $("room-tabs").querySelectorAll("button")) {
      tab.classList.toggle("active", tab === button);
    }
    closeForm();
  });

  $("booking-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const user = currentUser();
    const room = $("booking-room").value;
    const time = $("booking-time").value;

    if (!user) {
      const draft = { year, month, roomType, campus: $("campus").value,
                      date: selectedDate, room, time };
      sessionStorage.setItem(PREFIX + "reservationDraft", JSON.stringify(draft));
      goToLogin("reservation.html");
      return;
    }

    const bookings = readList("bookings");
    if (!availableHours(selectedDate, room, bookings).includes(time)) {
      openForm(selectedDate, room);
      $("booking-message").textContent = "이미 예약된 시간입니다. 다른 시간대를 선택해 주세요.";
      return;
    }

    bookings.push({ userId: user.id, date: selectedDate, room, time });
    saveList("bookings", bookings);
    closeForm();
    showBookings();
  });

  const draftText = sessionStorage.getItem(PREFIX + "reservationDraft");
  sessionStorage.removeItem(PREFIX + "reservationDraft");
  renderCalendar();

  if (draftText && currentUser()) {
    const draft = JSON.parse(draftText);
    if (draft.view === "mine") {
      showBookings();
    } else if (roomTypes.includes(draft.roomType)) {
      year = draft.year;
      month = draft.month;
      roomType = draft.roomType;
      $("campus").value = draft.campus;
      for (const tab of $("room-tabs").querySelectorAll("button")) {
        tab.classList.toggle("active", tab.dataset.room === roomType);
      }
      openForm(draft.date, draft.room, draft.time);
    }
  }
}

/* 현재 HTML에 맞는 기능만 실행 */
renderSharedLayout();

const startPage = {
  home: renderHome,
  works: initWorks,
  notice: renderNotices,
  write: initWrite,
  login: initLogin,
  signup: initSignup,
  reservation: initReservation
};

if (startPage[page]) startPage[page]();