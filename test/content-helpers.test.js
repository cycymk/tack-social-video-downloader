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

test("extracts an original Pinterest GIF, preview, and pinner from Relay data", () => {
  const pin = {
    entityId: "439452876157736614",
    embed: { type: "gif", src: "https://i.pinimg.com/originals/f9/db/bf/original.gif" },
    images_736x: { url: "https://i.pinimg.com/736x/f9/db/bf/preview.jpg", width: 500, height: 333 },
    images_orig: { url: "https://i.pinimg.com/originals/f9/db/bf/original.gif" },
    pinner: { username: "tacklin1031" }
  };
  const payload = { data: { v3GetPinQueryv2: { data: pin } } };

  assert.deepEqual(helpers.extractPinterestMedia(payload, pin.entityId), [{
    author: "tacklin1031",
    duration: 0,
    height: 333,
    mediaType: "gif",
    poster: "https://i.pinimg.com/736x/f9/db/bf/preview.jpg",
    url: "https://i.pinimg.com/originals/f9/db/bf/original.gif",
    width: 500
  }]);
});

test("selects the highest-resolution Pinterest MP4 and ignores HLS", () => {
  const payload = { data: { pin: {
    entityId: "123",
    pinner: { username: "maker" },
    images_736x: { url: "https://i.pinimg.com/736x/preview.jpg" },
    videos: { video_list: {
      V_HLSV4: { url: "https://v.pinimg.com/master.m3u8", width: 1920, height: 1080 },
      V_360P: { url: "https://v.pinimg.com/360p.mp4", width: 640, height: 360, duration: 12000 },
      V_720P: { url: "https://v.pinimg.com/720p.mp4", width: 1280, height: 720, duration: 12000 }
    } }
  } } };

  const [record] = helpers.extractPinterestMedia(payload, "123");
  assert.equal(record.url, "https://v.pinimg.com/720p.mp4");
  assert.equal(record.mediaType, "mp4");
  assert.equal(record.duration, 12);
  assert.deepEqual([record.width, record.height], [1280, 720]);
});

test("extracts an Idea Pin MP4 from storyPinData videoDataV2", () => {
  const payload = { data: { pin: {
    entityId: "21673641953511891",
    pinner: { username: "natsornet" },
    images_736x: { url: "https://i.pinimg.com/736x/story-cover.jpg", width: 576, height: 1024 },
    storyPinData: {
      pages: [{ blocks: [{ videoDataV2: {
        videoList: {
          vHLSV3MOBILE: {
            url: "https://v1.pinimg.com/videos/iht/hls/story.m3u8",
            width: 576,
            height: 1024,
            duration: 18533
          }
        },
        videoList720P: {
          v720P: {
            thumbnail: "https://i.pinimg.com/videos/thumbnails/originals/story.jpg",
            url: "https://v1.pinimg.com/videos/iht/expMp4/story_720w.mp4",
            width: 576,
            height: 1024,
            duration: 18533
          }
        }
      } }] }]
    }
  } } };

  assert.deepEqual(helpers.extractPinterestMedia(payload, "21673641953511891"), [{
    author: "natsornet",
    duration: 18.533,
    height: 1024,
    mediaType: "mp4",
    poster: "https://i.pinimg.com/videos/thumbnails/originals/story.jpg",
    url: "https://v1.pinimg.com/videos/iht/expMp4/story_720w.mp4",
    width: 576
  }]);
});

test("parses the JSON payload argument from a Pinterest Relay registration script", () => {
  const script = 'window.__PWS_RELAY_REGISTER_COMPLETED_REQUEST__("%7B%7D", {"data":{"pin":{"entityId":"439452876157736614"}}});';
  const payloads = helpers.parsePinterestRelayPayloads(script);
  assert.equal(payloads.length, 1);
  assert.equal(payloads[0].data.pin.entityId, "439452876157736614");
});
