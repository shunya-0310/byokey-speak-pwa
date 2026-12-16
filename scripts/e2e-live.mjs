/* global indexedDB, sessionStorage, localStorage, navigator, AudioBufferSourceNode */
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { chromium } from "@playwright/test";
import { preview } from "vite";

const production = process.argv.includes("--production");
const server = production ? null : await preview({ preview: {port: 4176, strictPort: true, host: "127.0.0.1"} });
const url = production ? "https://speak.byokey-lab.com/" : "http://127.0.0.1:4176/";
const browser = await chromium.launch({args:["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]});
try {
  for (const width of [375, 1280]) {
    const page = await browser.newPage({viewport:{width,height:800}});
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    let frames = 0, setup, request, replied = false;
    await page.routeWebSocket("wss://generativelanguage.googleapis.com/**", socket => {
      socket.onMessage(raw => {
        const data = JSON.parse(raw);
        if (data.setup) {
          setup = data.setup;
          socket.send(Buffer.from(JSON.stringify({setupComplete:{}})));
        }
        if (data.realtimeInput?.text) socket.send(JSON.stringify({serverContent:{outputTranscription:{text:"Hello!"},turnComplete:true}}));
        if (data.realtimeInput?.audio) {
          assert.equal(Buffer.from(data.realtimeInput.audio.data,"base64").length,1280);
          if (++frames === 4) {
            socket.send(JSON.stringify({serverContent:{inputTranscription:{text:"今日は"}}}));
            socket.send(Buffer.from(JSON.stringify({serverContent:{
              inputTranscription:{text:" busy"},outputTranscription:{text:"A busy day!"},
              modelTurn:{parts:[{inlineData:{data:Buffer.alloc(4800).toString("base64"),mimeType:"audio/pcm;rate=24000"}}]},
              turnComplete:true
            }})));
            replied = true;
          }
        }
      });
    });
    await page.route("https://generativelanguage.googleapis.com/**", route => {
      request = route.request().postData();
      return route.fulfill({json:{candidates:[{content:{parts:[{text:"Vocab: busy | 忙しい"}]}}]}});
    });
    await page.addInitScript(() => {
      localStorage.setItem("byokey-speak-tutorials-seen", JSON.stringify({chats:true,chatControls:true,vocabulary:true,progress:true,settings:true}));
      const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async options => {
        await new Promise(resolve => setTimeout(resolve,350));
        const stream = await get(options);
        globalThis.micTrack = stream.getAudioTracks()[0];
        return stream;
      };
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function(...args) {
        if (this.buffer?.sampleRate === 24000) globalThis.played = true;
        return start.apply(this,args);
      };
    });
    await page.goto(url);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {timeout:production ? 90000 : 30000});
    await page.waitForLoadState("load");
    await page.getByText("BYOKey Speakへようこそ",{exact:false}).first().waitFor();
    await page.evaluate(async () => {
      sessionStorage.setItem("byokey_speak_session_key","fixture");
      await new Promise(resolve => {
        const req = indexedDB.open("byokey-speak-pwa");
        req.onsuccess = () => {
          const tx = req.result.transaction("settings","readwrite");
          tx.objectStore("settings").put({id:"settings",value:{apiKeyMode:"session",onboardingDone:true,consentVersion:1,coachSkills:"Test skill"}});
          tx.oncomplete = () => resolve();
        };
      });
    });
    await page.reload();
    if (width === 375) {
      const nav = page.getByRole("navigation", {name:"Main"});
      await nav.getByRole("button", {name:"Settings"}).click();
      await page.getByRole("button", {name:"レベル、コーチ設定"}).click();
      await page.getByLabel("コーチの音声").selectOption("Kore");
      await page.waitForFunction(() => document.querySelector('option[value="Kore"]:checked'));
      await page.getByLabel("発音のベース").selectOption("ja");
      await page.waitForFunction(() => document.querySelector('option[value="ja"]:checked'));
      await page.reload();
    }
    await page.locator(".new-chat-pill").click();
    await page.locator(".live-button").click();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),true);
    await page.getByText("同意してLiveを開始").click();
    try { await page.getByText("今日は busy").waitFor(); }
    catch (e) { console.log(await page.locator("dialog").innerText(),errors,frames); throw e; }
    assert.ok(replied && setup.systemInstruction.parts[0].text.includes("Test skill"));
    const speech = setup.generationConfig.speechConfig;
    assert.equal(speech.voiceConfig.prebuiltVoiceConfig.voiceName, width === 375 ? "Kore" : "Zephyr");
    assert.equal(speech.languageCode, width === 375 ? "ja" : "en-US");
    assert.equal(await page.evaluate(() => globalThis.played),true);
    await page.getByText("Liveを終了",{exact:true}).click();
    await page.getByText(/単語帳に 1 件反映/).waitFor();
    assert.ok(request.includes("今日は busy"));
    assert.equal(await page.evaluate(() => globalThis.micTrack.readyState),"ended");
    await page.locator("dialog button").click();
    await page.locator(".messages").getByText("今日は busy").waitFor();
    assert.deepEqual(errors,[]);
    console.log(width,"OK",frames,"frames");
    await page.close();
  }
} finally {
  await browser.close();
  server?.httpServer.close();
}
