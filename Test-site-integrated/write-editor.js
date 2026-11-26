/*
 * 신한대학교 작품 상세 페이지에 맞춘 작성 화면
 * - 현재 Test-site의 저장 키와 기존 게시물 필드(category,title,summary,body,author...)를 유지
 * - 상세 페이지용 이미지 주소, 영상 주소, 기능, 제작 정보 등을 추가 저장
 * - GitHub Pages에는 업로드 서버가 없으므로 로컬 파일은 미리보기만 가능
 * - 다른 사용자에게 공개하는 게시물 저장은 별도 서버/DB가 필요
 */
(() => {
  "use strict";
  const STORAGE_PREFIX = "shinhan.demo.v1.";
  const DRAFT_KEY = "shinhan.work-editor.v2.draft";
  const $ = (id) => document.getElementById(id);
  const state = { images: [], fileVideoURL: "", draftTimer: null };

  function getUser() {
    try {
      const id = sessionStorage.getItem(STORAGE_PREFIX + "user");
      const accounts = JSON.parse(localStorage.getItem(STORAGE_PREFIX + "accounts") || "[]");
      return accounts.find((item) => item.id === id) || null;
    } catch { return null; }
  }
  function setText(id, text) { const el = $(id); if (el) el.textContent = text; }
  function getValue(id) { return $(id)?.value.trim() || ""; }
  function showMessage(text, success = false) {
    const el = $("write-message");
    el.textContent = text;
    el.classList.toggle("success", success);
    if (!success && text) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  function create(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function safeMediaURL(value) { return WorksStore.safeMediaURL(value); }
  function extractTech() {
    return getValue("post-technologies").split(/[,，\n]/).map(s => s.trim()).filter(Boolean).slice(0, 25);
  }

  function accountDisplay() {
    const user = getUser();
    const action = $("account-action");
    if (user) {
      setText("account-name", user.name + "님");
      setText("account-subtitle", "로그인 중");
      action.textContent = "로그아웃";
      action.href = "./index.html";
      action.addEventListener("click", () => sessionStorage.removeItem(STORAGE_PREFIX + "user"));
      if (!getValue("post-author")) $("post-author").placeholder = user.name;
    } else if (location.protocol === "file:") {
      setText("account-name", "화면 확인용");
      setText("account-subtitle", "로컬 미리보기 모드");
      action.textContent = "사이트 이동";
      action.href = "https://marmarkcode.github.io/Test-site/";
    } else {
      setText("account-name", "로그인 정보");
      setText("account-subtitle", "로그인하지 않았습니다.");
      action.textContent = "로그인";
      action.href = "./login.html";
      action.addEventListener("click", () => sessionStorage.setItem(STORAGE_PREFIX + "returnTo", "write.html"));
    }
  }

  function addFeature(title = "", description = "") {
    if ($("feature-list").children.length >= 8) { showMessage("주요 기능은 최대 8개까지 추가할 수 있습니다."); return; }
    const row = create("div", "feature-row");
    const index = create("span", "feature-index");
    const t = create("input"); t.type = "text"; t.maxLength = 60; t.placeholder = "기능 제목"; t.value = title; t.setAttribute("aria-label", "기능 제목");
    const d = create("input"); d.type = "text"; d.maxLength = 200; d.placeholder = "기능에 대한 간단한 설명"; d.value = description; d.setAttribute("aria-label", "기능 설명");
    const remove = create("button", "feature-remove", "×"); remove.type = "button"; remove.setAttribute("aria-label", "이 기능 삭제");
    remove.addEventListener("click", () => { row.remove(); updateFeatureIndexes(); scheduleDraft(); });
    t.addEventListener("input", scheduleDraft); d.addEventListener("input", scheduleDraft);
    row.append(index, t, d, remove);
    $("feature-list").append(row); updateFeatureIndexes(); scheduleDraft();
  }
  function updateFeatureIndexes() {
    $("feature-list").querySelectorAll(".feature-index").forEach((el, i) => { el.textContent = String(i + 1).padStart(2, "0"); });
  }
  function collectFeatures() {
    return Array.from($("feature-list").children).map((row) => {
      const inputs = row.querySelectorAll("input");
      return { icon: "✓", title: inputs[0].value.trim(), description: inputs[1].value.trim() };
    }).filter((v) => v.title || v.description);
  }
  function revokeImage(item) { if (item.local && item.src.startsWith("blob:")) URL.revokeObjectURL(item.src); }
  function addImage(item) {
    if (state.images.length >= 8) { if (item.local) revokeImage(item); showMessage("이미지는 최대 8장까지 추가할 수 있습니다."); return; }
    state.images.push(item); renderImageList(); scheduleDraft();
  }
  async function compressImage(file) {
    if (!file || !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) throw new Error("JPG, PNG, WebP, GIF 이미지만 선택할 수 있습니다.");
    if (file.size > 12 * 1024 * 1024) throw new Error("이미지는 한 장당 12MB 이하로 선택해 주세요.");
    const objectURL = URL.createObjectURL(file);
    let bitmap;
    try {
      bitmap = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("이미지 파일을 읽을 수 없습니다."));
        img.src = objectURL;
      });
      const canvas = document.createElement("canvas");
      const ratio = Math.min(1, 1280 / Math.max(bitmap.naturalWidth, bitmap.naturalHeight));
      let width = Math.max(1, Math.round(bitmap.naturalWidth * ratio));
      let height = Math.max(1, Math.round(bitmap.naturalHeight * ratio));
      for (let attempt = 0; attempt < 6; attempt++) {
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("이미지 처리를 지원하지 않는 브라우저입니다.");
        ctx.drawImage(bitmap, 0, 0, width, height);
        const quality = Math.max(0.48, 0.80 - attempt * 0.06);
        let result = canvas.toDataURL("image/webp", quality);
        if (!result.startsWith("data:image/webp")) result = canvas.toDataURL("image/jpeg", quality);
        if (result.length <= 450000) return result;
        width = Math.max(200, Math.round(width * 0.80));
        height = Math.max(150, Math.round(height * 0.80));
      }
      throw new Error("이미지 크기가 너무 큽니다. 파일을 줄이거나 이미지 주소로 등록해 주세요.");
    } finally { URL.revokeObjectURL(objectURL); }
  }
  async function addImageFile(file) {
    if (state.images.length >= 8) { showMessage("이미지는 최대 8장까지 추가할 수 있습니다."); return; }
    try {
      const dataURL = await compressImage(file);
      addImage({ src: dataURL, caption: file.name.replace(/\.[a-zA-Z0-9]+$/, ""), local: false, embedded: true, name: file.name });
      showMessage("이미지를 추가했습니다. 등록하면 현재 브라우저의 작품 상세 화면에도 저장됩니다.", true);
    } catch (error) { showMessage(error.message || "이미지 처리에 실패했습니다."); }
  }
  function addImageFromURL() {
    const url = safeMediaURL(getValue("image-url"));
    if (!url) { showMessage("이미지 주소는 https:// 또는 ./assets/처럼 시작하는 경로로 입력해 주세요."); $("image-url").focus(); return; }
    addImage({ src: url, caption: "작품 이미지", local: false, name: url.split("/").pop().split("?")[0] || "이미지" });
    $("image-url").value = ""; showMessage("");
  }
  function renderImageList() {
    const parent = $("image-list"); parent.replaceChildren();
    if (!state.images.length) { parent.append(create("div", "empty-media", "아직 추가된 이미지가 없습니다. 등록된 첫 번째 이미지가 대표 이미지로 표시됩니다.")); return; }
    state.images.forEach((item, index) => {
      const row = create("div", "image-entry" + (index === 0 ? " is-cover" : ""));
      const img = create("img"); img.src = item.src; img.alt = item.caption || "작품 이미지";
      const content = create("div", "image-fields");
      const heading = create("div", "image-name");
      if (index === 0) heading.append(create("span", "cover-badge", "대표 이미지"));
      heading.append(create("span", "", item.name || `이미지 ${index + 1}`));
      const caption = create("input"); caption.type = "text"; caption.maxLength = 80; caption.value = item.caption; caption.placeholder = "이미지 설명을 입력하세요"; caption.setAttribute("aria-label", `${index + 1}번째 이미지 설명`);
      caption.addEventListener("input", () => { item.caption = caption.value; scheduleDraft(); });
      const actions = create("div", "image-entry-actions");
      if (index !== 0) {
        const cover = create("button", "", "대표로 설정"); cover.type = "button";
        cover.addEventListener("click", () => { state.images.splice(index, 1); state.images.unshift(item); renderImageList(); scheduleDraft(); });
        actions.append(cover);
      }
      const remove = create("button", "remove", "삭제"); remove.type = "button";
      remove.addEventListener("click", () => { revokeImage(item); state.images.splice(index, 1); renderImageList(); scheduleDraft(); });
      actions.append(remove);
      content.append(heading, caption, actions);
      content.append(create("span", "hint", item.embedded ? "압축 이미지 · 이 브라우저의 게시물에 저장" : "이미지 주소 · 게시물에 저장"));
      row.append(img, content); parent.append(row);
    });
  }
  function collect() {
    const category = getValue("post-category");
    const author = getValue("post-author") || getUser()?.name || "소프트웨어융합학과";
    const type = getValue("post-type") || "작품";
    const team = getValue("post-team"); const period = getValue("post-period"); const purpose = getValue("post-purpose");
    const info = [["작품 분류", category || "분류 미선택"], ["작품 형태", type], ["제작자", author]];
    if (team) info.push(["팀명 / 소속", team]);
    if (period) info.push(["제작 기간", period]);
    if (getValue("post-link")) info.push(["관련 링크", getValue("post-link")]);
    return {
      kind: getValue("post-kind") || "작품", category, title: getValue("post-title"),
      summary: getValue("post-summary"), subtitle: getValue("post-summary"), body: getValue("post-body"), description: getValue("post-body"),
      purpose, author, type, team, period, projectUrl: getValue("post-link"),
      images: state.images.map(item => ({ src: item.src, caption: item.caption || "작품 이미지", alt: item.caption || "작품 이미지", local: item.local })),
      videoUrl: safeMediaURL(getValue("post-video-url")), features: collectFeatures(), info, technologies: extractTech()
    };
  }

  function restoreDraft() {
    let draft;
    try { draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null"); } catch { return; }
    if (!draft) return;
    const mapping = {
      category: "post-category", kind: "post-kind", title: "post-title", summary: "post-summary", author: "post-author", type: "post-type", body: "post-body", purpose: "post-purpose", team: "post-team", period: "post-period", projectUrl: "post-link", videoUrl: "post-video-url"
    };
    Object.entries(mapping).forEach(([key, id]) => { if (draft[key] !== undefined) $(id).value = draft[key]; });
    $("post-technologies").value = (draft.technologies || []).join(", ");
    for (const im of draft.images || []) {
      if (!im.local && WorksStore.safeMediaURL(im.src, true)) state.images.push({ src: im.src, caption: im.caption, local: false, embedded: im.src.startsWith("data:image/"), name: im.src.startsWith("data:") ? "저장된 이미지" : im.src.split("/").pop() });
    }
    for (const f of draft.features || []) addFeature(f.title, f.description);
    renderImageList(); updateCounters(); setText("draft-status", "임시 저장 복원됨");
  }
  function scheduleDraft() {
    if (state.draftTimer) clearTimeout(state.draftTimer);
    setText("draft-status", "작성 중...");
    state.draftTimer = setTimeout(() => {
      try {
        const data = collect();
        data.images = data.images.filter(i => !i.local);
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(data));
        setText("draft-status", "이 브라우저에 임시 저장됨");
      } catch { setText("draft-status", "임시 저장 불가"); }
    }, 400);
  }
  function updateCounters() {
    [["post-title","title-count"],["post-summary","summary-count"],["post-body","body-count"]].forEach(([a,b]) => setText(b, String($(a).value.length)));
  }
  function showVideoPreview(url) {
    const video = $("video-preview"); const empty = $("video-empty"); const embed = $("video-preview-embed");
    video.pause(); video.removeAttribute("src"); video.load();
    embed.removeAttribute("src"); embed.hidden = true;
    video.hidden = true; empty.hidden = true;
    if (!url) { empty.hidden = false; return; }
    const youtube = WorksStore.youtubeEmbedURL(url);
    if (youtube) { embed.src = youtube; embed.hidden = false; }
    else { video.src = url; video.hidden = false; }
  }

  function putPreviewImage(container, item) {
    container.replaceChildren();
    if (!item) { container.append(create("div", "preview-no-image", "등록된 대표 이미지가 없습니다.")); return; }
    const img = create("img"); img.src = item.src; img.alt = item.caption || "작품 이미지";
    img.addEventListener("error", () => { img.replaceWith(create("div", "preview-no-image", "이미지를 불러올 수 없습니다. 경로를 확인해 주세요.")); }, { once: true });
    container.append(img);
  }
  function fillPreview() {
    const data = collect();
    setText("preview-kind", data.kind);
    setText("preview-category", data.category || "작품 분류");
    setText("preview-title", data.title || "작품명이 이곳에 표시됩니다.");
    setText("preview-summary", data.summary || "작품을 한 줄로 소개하는 문장이 여기에 표시됩니다.");
    setText("preview-author", data.author);
    setText("preview-type", data.type);
    setText("preview-body", data.body || "작품 개요가 이곳에 표시됩니다.");
    $("preview-purpose-box").hidden = !data.purpose;
    setText("preview-purpose-box", data.purpose);
    setText("preview-image-count", `${data.images.length}장`);
    const previewImage = $("preview-main-photo"); const thumbs = $("preview-thumbs");
    putPreviewImage(previewImage, data.images[0]); thumbs.replaceChildren();
    data.images.forEach((imageItem, index) => {
      const button = create("button", "preview-thumb" + (index === 0 ? " selected" : "")); button.type = "button"; button.setAttribute("aria-label", `${index + 1}번째 이미지 보기`);
      const image = create("img"); image.src = imageItem.src; image.alt = imageItem.caption;
      button.append(image, create("span", "", imageItem.caption));
      button.addEventListener("click", () => {
        thumbs.querySelectorAll("button").forEach(b => b.classList.remove("selected")); button.classList.add("selected"); putPreviewImage(previewImage, imageItem);
      }); thumbs.append(button);
    });
    const grid = $("preview-feature-grid"); grid.replaceChildren();
    if (!data.features.length) grid.append(create("p", "hint", "주요 기능을 추가하면 카드로 표시됩니다."));
    data.features.forEach((feature, index) => {
      const item = create("div", "preview-feature");
      item.append(create("div", "preview-feature-icon", String(index + 1).padStart(2, "0")), create("strong", "", feature.title || "기능"), create("p", "", feature.description));
      grid.append(item);
    });
    const videoContainer = $("preview-video-container"); videoContainer.replaceChildren();
    const url = state.fileVideoURL || data.videoUrl;
    if (url) {
      const youtube = WorksStore.youtubeEmbedURL(url);
      if (youtube) {
        const iframe = create("iframe"); iframe.src = youtube; iframe.title = "작품 소개 영상";
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
        iframe.allowFullscreen = true; videoContainer.append(iframe);
      } else {
        const video = create("video"); video.controls = true; video.playsInline = true; video.preload = "metadata"; video.src = url;
        videoContainer.append(video);
      }
    } else videoContainer.append(create("span", "", "소개 영상을 입력하면 이 영역에서 재생됩니다."));
    const infoGrid = $("preview-info-grid"); infoGrid.replaceChildren();
    data.info.forEach(([key, value]) => {
      const row = create("div"); row.append(create("dt", "", key), create("dd", "", value)); infoGrid.append(row);
    });
    const tech = $("preview-tech"); tech.replaceChildren();
    data.technologies.forEach(tag => tech.append(create("span", "", tag)));
    if (!data.technologies.length) tech.append(create("span", "", "사용 기술 미입력"));
  }
  function changeScreen(preview) {
    if (preview) fillPreview();
    $("editor-view").hidden = preview;
    $("preview-view").hidden = !preview;
    setText("page-heading-title", preview ? "작품 상세 미리보기" : "작품 게시물 작성");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function submitPost(event) {
    event.preventDefault();
    showMessage("");
    const required = ["post-category","post-title","post-summary","post-body"];
    for (const id of required) {
      if (!getValue(id)) { showMessage("필수 항목인 작품 분류, 작품명, 한 줄 소개, 작품 개요를 작성해 주세요."); $(id).focus(); return; }
    }
    if (state.fileVideoURL && !getValue("post-video-url")) { showMessage("로컬 동영상은 게시물에 저장되지 않습니다. 동영상을 assets 폴더 등에 올린 뒤 영상 URL을 입력해 주세요."); $("video-section").scrollIntoView({ behavior: "smooth" }); return; }
    if (getValue("post-video-url") && !safeMediaURL(getValue("post-video-url"))) { showMessage("영상 URL은 https:// 또는 ./assets/ 같은 경로를 입력해 주세요."); $("post-video-url").focus(); return; }
    if (getValue("post-link") && !WorksStore.safeExternalURL(getValue("post-link"))) { showMessage("관련 링크는 http:// 또는 https:// 주소를 입력해 주세요."); $("post-link").focus(); return; }
    const user = getUser();
    if (!user && location.protocol !== "file:") { showMessage("게시물을 등록하려면 먼저 로그인해야 합니다. 미리보기 기능은 로그인 없이 사용할 수 있습니다."); return; }
    const data = collect();
    const post = { ...data, id: (globalThis.crypto?.randomUUID?.() || `post-${Date.now()}`), author: getValue("post-author") || user?.name || data.author, created: new Date().toISOString(), end: "" };
    post.images = post.images.map(({ src, caption, alt }) => ({ src, caption, alt }));
    try {
      WorksStore.addPost(post);
      if (state.draftTimer) clearTimeout(state.draftTimer);
      sessionStorage.removeItem(DRAFT_KEY);
      location.href = "./works.html?created=" + encodeURIComponent(post.id);
    } catch (e) {
      showMessage("게시물을 저장하지 못했습니다. 브라우저 저장 공간이 부족할 수 있습니다. 이미지를 줄이거나 이미지 주소를 이용해 주세요.");
    }
  }
  function resetForm() {
    if (!confirm("작성 중인 모든 내용을 초기화할까요? 이 브라우저에 저장된 임시 작성 내용도 지워집니다.")) return;
    $("write-form").reset();
    for (const image of state.images) revokeImage(image);
    state.images = [];
    if (state.fileVideoURL) URL.revokeObjectURL(state.fileVideoURL);
    state.fileVideoURL = ""; $("video-file-name").textContent = "선택된 파일 없음 · 업로드 및 저장은 되지 않습니다.";
    $("feature-list").replaceChildren(); addFeature(); renderImageList(); updateCounters(); showVideoPreview("");
    if (state.draftTimer) clearTimeout(state.draftTimer);
    sessionStorage.removeItem(DRAFT_KEY); setText("draft-status", "초기화됨"); showMessage("");
    window.scrollTo({top: 0, behavior: "smooth"});
  }
  function attachListeners() {
    $("write-form").addEventListener("submit", submitPost);
    $("reset-form").addEventListener("click", resetForm);
    $("preview-button").addEventListener("click", () => changeScreen(true));
    $("back-to-edit").addEventListener("click", () => changeScreen(false));
    $("back-to-edit-bottom").addEventListener("click", () => changeScreen(false));
    $("add-feature").addEventListener("click", () => addFeature());
    $("add-image-url").addEventListener("click", addImageFromURL);
    $("image-url").addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); addImageFromURL(); } });
    const dropzone = $("image-dropzone"); const imagePicker = $("post-images-file");
    dropzone.addEventListener("click", (event) => { if (event.target !== imagePicker) imagePicker.click(); });
    imagePicker.addEventListener("click", event => event.stopPropagation());
    dropzone.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); imagePicker.click(); } });
    dropzone.addEventListener("dragover", event => { event.preventDefault(); dropzone.classList.add("drag-over"); });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
    dropzone.addEventListener("drop", event => { event.preventDefault(); dropzone.classList.remove("drag-over"); (async () => { for (const file of Array.from(event.dataTransfer.files).slice(0, 8)) await addImageFile(file); })(); });
    imagePicker.addEventListener("change", () => { (async () => { for (const file of Array.from(imagePicker.files).slice(0, 8)) await addImageFile(file); imagePicker.value = ""; })(); });
    $("post-video-file").addEventListener("change", event => {
      const file = event.target.files[0];
      if (state.fileVideoURL) { URL.revokeObjectURL(state.fileVideoURL); state.fileVideoURL = ""; }
      if (!file) { showVideoPreview(safeMediaURL(getValue("post-video-url"))); return; }
      if (!["video/mp4", "video/webm"].includes(file.type)) { showMessage("MP4 또는 WebM 동영상을 선택해 주세요."); return; }
      state.fileVideoURL = URL.createObjectURL(file);
      setText("video-file-name", `${file.name} · 현재 브라우저에서 미리보기만 가능`);
      showVideoPreview(state.fileVideoURL);
    });
    $("post-video-url").addEventListener("change", () => { if (!state.fileVideoURL) showVideoPreview(safeMediaURL(getValue("post-video-url"))); });
    $("write-form").querySelectorAll("input:not([type=file]),textarea,select").forEach(el => {
      el.addEventListener("input", () => { updateCounters(); scheduleDraft(); }); el.addEventListener("change", scheduleDraft);
    });
  }
  accountDisplay();
  attachListeners();
  restoreDraft();
  if (!$("feature-list").children.length) addFeature();
  updateCounters();
  renderImageList();
  showVideoPreview(safeMediaURL(getValue("post-video-url")));
})();
