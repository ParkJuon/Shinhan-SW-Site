/* 작품 목록에서 선택한 게시물을 읽어 별도의 상세 페이지에 표시합니다. */
(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const setText = (selector, value) => { const el = $(selector); if (el) el.textContent = value ?? ""; };
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const key = "shinhan.demo.v1.";
  let work = null;
  let currentImageIndex = 0;

  function accountDisplay() {
    let user = null;
    try {
      const id = sessionStorage.getItem(key + "user");
      const accounts = JSON.parse(localStorage.getItem(key + "accounts") || "[]");
      user = accounts.find(a => a.id === id) || null;
    } catch { /* 로그인되지 않은 경우 */ }
    const action = $("#account-action");
    if (user) {
      setText("#account-name", user.name + "님");
      setText("#account-status", "로그인 중");
      action.textContent = "로그아웃";
      action.href = "./index.html";
      action.addEventListener("click", () => {
        sessionStorage.removeItem(key + "user");
        sessionStorage.removeItem(key + "reservationDraft");
      });
    } else {
      setText("#account-name", "로그인/개인정보");
      setText("#account-status", "로그인 후 글을 작성할 수 있습니다.");
      action.textContent = "로그인";
      action.href = "./login.html";
      action.addEventListener("click", () => sessionStorage.setItem(key + "returnTo", "works.html"));
    }
  }

  function countView(id) {
    try {
      const counts = JSON.parse(localStorage.getItem(key + "views") || "[]");
      const found = counts.find(item => item.id === id);
      if (found) found.count += 1;
      else counts.push({ id, count: 1 });
      localStorage.setItem(key + "views", JSON.stringify(counts));
    } catch { /* 저장소를 사용하지 못해도 상세 화면은 보여줍니다. */ }
  }

  function displayWork() {
    const id = new URLSearchParams(location.search).get("id") || "sample-4";
    work = WorksStore.getById(id);
    if (!work) {
      $("#detail-not-found").hidden = false;
      $(".project-detail").hidden = true;
      return;
    }
    countView(id);
    document.title = `${work.title} | 작품 상세 | 신한대학교`;
    setText("#project-kind", work.kind || (work.end ? "프로그램" : "작품"));
    setText("#project-category", work.category || "작품");
    setText("#breadcrumb-category", work.category || "전체");
    setText("#project-title", work.title);
    setText("#project-subtitle", work.summary || work.subtitle || "");
    setText("#project-author", work.author || "소프트웨어융합학과");
    setText("#project-type", work.type || "작품");
    setText("#project-description", work.body || work.description || "상세 설명이 없습니다.");

    const purpose = String(work.purpose || "").trim();
    $(".description-highlight").hidden = !purpose;
    setText("#project-purpose", purpose);

    const grid = $("#feature-grid");
    grid.replaceChildren();
    const features = Array.isArray(work.features) ? work.features : [];
    if (!features.length) grid.append(make("p", "empty-detail", "등록된 주요 기능이 없습니다."));
    features.forEach((feature, index) => {
      const card = make("div", "feature-card");
      card.append(make("div", "feature-icon", String(index + 1).padStart(2, "0")), make("h4", "", feature.title || "주요 기능"), make("p", "", feature.description || ""));
      grid.append(card);
    });

    const info = $("#info-grid");
    info.replaceChildren();
    const entries = [
      ["작품 분류", work.category || "-"],
      ["작품 형태", work.type || "작품"],
      ["제작자", work.author || "-"],
      ...(work.team ? [["팀명 / 소속", work.team]] : []),
      ...(work.period ? [["제작 기간", work.period]] : [])
    ];
    entries.forEach(([label, value]) => {
      const row = make("div", "info-entry");
      row.append(make("dt", "", label), make("dd", "", value));
      info.append(row);
    });
    const link = WorksStore.safeExternalURL(work.projectUrl || "");
    if (link) {
      const row = make("div", "info-entry");
      const dd = make("dd");
      const anchor = make("a", "", "프로젝트 링크 열기");
      anchor.href = link; anchor.target = "_blank"; anchor.rel = "noopener noreferrer";
      dd.append(anchor); row.append(make("dt", "", "관련 링크"), dd); info.append(row);
    }
    const tags = $("#technology-tags");
    tags.replaceChildren();
    const tech = Array.isArray(work.technologies) ? work.technologies : [];
    $(".technology-row").hidden = tech.length === 0;
    tech.forEach(item => tags.append(make("span", "", item)));

    const video = $("#project-video");
    const embed = $("#project-video-embed");
    const placeholder = $("#video-placeholder");
    const videoURL = WorksStore.safeMediaURL(work.videoUrl || "");
    const youtubeURL = WorksStore.youtubeEmbedURL(work.videoUrl || "");
    video.hidden = true; embed.hidden = true; placeholder.hidden = false;
    if (youtubeURL) {
      embed.src = youtubeURL; embed.hidden = false; placeholder.hidden = true;
    } else if (videoURL && !/youtube\.com|youtu\.be/i.test(videoURL)) {
      video.src = videoURL; video.hidden = false; placeholder.hidden = true;
    }

    let images = Array.isArray(work.images) ? work.images.filter(item => item && WorksStore.safeMediaURL(item.src, true)) : [];
    const example = work.id === "sample-4" && images.length === 0;
    if (example) images = [
      {src:"./assets/sample-reservation-1.svg", caption:"메인 화면 구성 예시"},
      {src:"./assets/sample-reservation-2.svg", caption:"예약 날짜와 시간 선택 예시"},
      {src:"./assets/sample-reservation-3.svg", caption:"예약 내역 확인 예시"}
    ];
    $("#sample-chip").hidden = !example;
    $("#sample-note").hidden = !example;
    const thumbs = $("#thumbnail-grid");
    thumbs.replaceChildren();
    if (!images.length) {
      $("#main-project-image").hidden = true;
      $("#no-image").hidden = false;
      $("#open-image").hidden = true;
      setText("#image-caption", "등록된 이미지 없음");
      setText("#image-count", "00 / 00");
    } else {
      $("#main-project-image").hidden = false;
      $("#no-image").hidden = true;
      $("#open-image").hidden = false;
      const showImage = index => {
        currentImageIndex = index;
        const item = images[index];
        const image = $("#main-project-image");
        image.src = WorksStore.safeMediaURL(item.src, true);
        image.alt = item.alt || item.caption || "작품 이미지";
        setText("#image-caption", item.caption || `작품 이미지 ${index + 1}`);
        setText("#image-count", `${String(index + 1).padStart(2,"0")} / ${String(images.length).padStart(2,"0")}`);
        [...thumbs.children].forEach((button, i) => {
          button.classList.toggle("is-selected", i === index);
          button.setAttribute("aria-pressed", String(i === index));
        });
      };
      images.forEach((item, index) => {
        const button = make("button", "thumbnail"); button.type = "button";
        button.setAttribute("aria-label", `${index + 1}번째 이미지 보기`);
        const image = make("img"); image.src = WorksStore.safeMediaURL(item.src, true); image.alt = ""; image.loading = "lazy";
        button.append(image, make("span", "", item.caption || `이미지 ${index + 1}`));
        button.addEventListener("click", () => showImage(index));
        thumbs.append(button);
      });
      showImage(0);
      $("#open-image").addEventListener("click", () => {
        const selected = images[currentImageIndex];
        $("#dialog-image").src = WorksStore.safeMediaURL(selected.src, true);
        $("#dialog-image").alt = selected.alt || selected.caption || "작품 이미지";
        setText("#dialog-caption", selected.caption || "작품 이미지");
        $("#image-dialog").showModal();
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    accountDisplay();
    displayWork();
    $("#close-image").addEventListener("click", () => $("#image-dialog").close());
    $("#image-dialog").addEventListener("click", event => {
      if (event.target === $("#image-dialog")) $("#image-dialog").close();
    });
  });
})();
