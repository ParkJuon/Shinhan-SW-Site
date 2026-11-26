/* 기존 데모 게시물과 새 작성/상세/목록 페이지에서 공유하는 데이터 형식 */
(function () {
  "use strict";
  const KEY = "shinhan.demo.v1.posts";
/* 작품 목록 */
const sampleWorks = [
  ["EBSCO 온라인 교육", "캡스톤 프로젝트", "학술 자료를 찾아보는 온라인 교육", "2026-08-27"],
  ["KSDC 온라인 교육", "캡스톤 프로젝트", "설문 자료와 통계 데이터 활용 교육", "2026-08-28"],
  ["찾아가는 대학취업 설명회", "대외 활동", "취업 준비 방법을 알아보는 설명회", "2026-09-01"],
  ["재학생 독서 동아리", "마이크로스톤", "함께 책을 읽고 의견을 나누는 활동", "2026-09-21"],
  ["교내 공간예약 웹사이트", "캡스톤 프로젝트", "날짜와 시간으로 교내 공간을 예약하는 사이트", "2026-10-04"],
  ["과제 일정 관리 앱", "캡스톤 프로젝트", "과목별 과제와 제출 기한을 관리하는 앱", "2026-10-03"],
  ["교내 공지 모아보기", "마이크로스톤", "여러 곳에 올라온 학교 공지를 모아 보는 서비스", "2026-10-02"],
  ["분실물 찾기 게시판", "마이크로스톤", "교내에서 잃어버리거나 발견한 물건을 공유하는 게시판", "2026-10-01"]
].map(([title, category, summary, date], index) => ({
  id: "sample-" + index,
  title, category, summary,
  body: summary + "입니다. 과제 시연을 위한 예시 게시물입니다.",
  author: "소프트웨어융합학과",
  created: date,
  end: index < 4 ? ["2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31"][index] : ""
}));


  function readPosts() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  }
  function getAll() { return [...sampleWorks, ...readPosts()]; }
  function getById(id) { return getAll().find(item => item.id === id) || null; }
  function addPost(post) {
    const posts = readPosts();
    if (posts.some(item => item.id === post.id)) throw new Error("중복된 게시물 번호입니다.");
    posts.push(post);
    localStorage.setItem(KEY, JSON.stringify(posts));
  }
  function safeMediaURL(value, allowEmbedded = false) {
    if (typeof value !== "string") return "";
    const url = value.trim();
    if (!url || url.startsWith("//") || /[\x00-\x1f]/.test(url)) return "";
    if (allowEmbedded && /^data:image\/(webp|jpeg|png);base64,[a-z0-9+/=]+$/i.test(url)) return url;
    if (/^https?:\/\//i.test(url)) return url;
    if (/^(\.\.?\/|\/(?!\/)|assets\/|images\/)/i.test(url)) return url;
    return "";
  }
  function safeExternalURL(value) {
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    } catch { return ""; }
  }
  function youtubeEmbedURL(value) {
    const urlString = safeExternalURL(value);
    if (!urlString) return "";
    try {
      const u = new URL(urlString);
      let id = "";
      if (u.hostname === "youtu.be" || u.hostname === "www.youtu.be") id = u.pathname.slice(1).split("/")[0];
      else if (["youtube.com", "www.youtube.com", "m.youtube.com", "www.youtube-nocookie.com", "youtube-nocookie.com"].includes(u.hostname)) {
        if (u.pathname === "/watch") id = u.searchParams.get("v") || "";
        else if (u.pathname.startsWith("/embed/") || u.pathname.startsWith("/shorts/")) id = u.pathname.split("/")[2] || "";
      }
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? "https://www.youtube-nocookie.com/embed/" + id : "";
    } catch { return ""; }
  }
  window.WorksStore = Object.freeze({sampleWorks, readPosts, getAll, getById, addPost, safeMediaURL, safeExternalURL, youtubeEmbedURL});
})();
