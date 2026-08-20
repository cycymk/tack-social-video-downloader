const test = require("node:test");
const assert = require("node:assert/strict");

const helpers = require("../content-helpers.js");

test("extracts the outer Threads post author from the current URL", () => {
  assert.equal(
    helpers.authorFromThreadsPostUrl("https://www.threads.com/@kuliw_likesing/post/DcORdaNDweE"),
    "kuliw_likesing"
  );
  assert.equal(helpers.authorFromThreadsPostUrl("https://www.threads.com/"), "");
});

test("finds a Threads cover image that occupies the same rectangle as the video", () => {
  const videoRect = { left: 435, top: 247, right: 937, bottom: 530, width: 502, height: 283 };
  const avatar = {
    currentSrc: "https://cdn.example/avatar.jpg",
    naturalWidth: 150,
    naturalHeight: 150,
    getBoundingClientRect: () => ({ left: 380, top: 180, right: 420, bottom: 220, width: 40, height: 40 })
  };
  const cover = {
    currentSrc: "https://cdn.example/video-cover.jpg",
    naturalWidth: 640,
    naturalHeight: 360,
    getBoundingClientRect: () => videoRect
  };
  const upper = { parentElement: null, querySelectorAll: () => [avatar, cover] };
  const lower = { parentElement: upper, querySelectorAll: () => [] };
  const video = {
    poster: "",
    parentElement: lower,
    getBoundingClientRect: () => videoRect
  };

  assert.equal(helpers.findVideoPoster(video), "https://cdn.example/video-cover.jpg");
});
