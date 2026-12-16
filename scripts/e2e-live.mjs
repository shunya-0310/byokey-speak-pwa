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
    let active, connections = 0, collections = 0, opener;
    const shadowFrames = [];
    let recording = false, submissions = 0;
    let followUps = 0;
    const send = frame => active.send(JSON.stringify(frame));
    await page.routeWebSocket("wss://generativelanguage.googleapis.com/**", socket => {
      active = socket;
      connections++;
      socket.onMessage(raw => {
        const data = JSON.parse(raw);
        if (data.setup) {
          setup = data.setup;
          socket.send(Buffer.from(JSON.stringify({setupComplete:{}})));
        }
        if (data.realtimeInput?.text || data.clientContent) {
          opener = data.realtimeInput?.text ?? data.clientContent.turns[0].parts[0].text;
          if (opener.includes("Speak ONLY the English example")) {
            followUps++;
            assert.ok(followUps <= 2);
            assert.ok(opener.includes(width === 375 ? "NEW passage" : "verbatim"));
            const text = width === 375 ? "It was raining all morning." : followUps === 1 ? "もう一度やろう。" : "I love coffee.";
            send({serverContent:{outputTranscription:{text},turnComplete:true}});
            return;
          }
          const shadow = setup.realtimeInputConfig.activityHandling === "NO_INTERRUPTION";
          socket.send(JSON.stringify({serverContent:{outputTranscription:{text:shadow ? "お手本です" : "Hello!"},turnComplete:!shadow}}));
        }
        if (data.realtimeInput?.activityStart) {
          assert.equal(recording,false);
          recording = true;
        }
        if (data.realtimeInput?.activityEnd) {
          assert.equal(recording,true);
          recording = false;
          submissions++;
          const cue = width === 375 ? "続けて次のフレーズにいこう。" : "もう一度やろう。";
          socket.send(JSON.stringify({serverContent:{inputTranscription:{text:"I love coffee."},outputTranscription:{text:cue},turnComplete:true}}));
        }
        if (data.realtimeInput?.audio) {
          assert.equal(Buffer.from(data.realtimeInput.audio.data,"base64").length,1280);
          if (setup.realtimeInputConfig.activityHandling === "NO_INTERRUPTION") {
            assert.ok(recording);
            shadowFrames.push(Buffer.from(data.realtimeInput.audio.data,"base64"));
            return;
          }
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
      collections++;
      request = route.request().postData();
      return route.fulfill({json:{candidates:[{content:{parts:[{text:"Vocab: busy | 忙しい"}]}}]}});
    });
    await page.addInitScript(() => {
      localStorage.setItem("byokey-speak-tutorials-seen", JSON.stringify({chats:true,chatControls:true,vocabulary:true,progress:true,settings:true}));
      const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async options => {
        globalThis.micOpens = (globalThis.micOpens ?? 0) + 1;
        await new Promise(resolve => setTimeout(resolve,350));
        const stream = await get(options);
        globalThis.micTrack = stream.getAudioTracks()[0];
        return stream;
      };
      // Inject a tone only during the model's one-second passage. The tail is silent.
      globalThis.AudioContext.prototype.createMediaStreamSource = function() {
        const tone = this.createOscillator();
        const gain = this.createGain();
        gain.gain.value = 0;
        tone.connect(gain);
        tone.start();
        globalThis.testGain = gain.gain;
        return gain;
      };
      const start = AudioBufferSourceNode.prototype.start;
      const stop = AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.stop = function(...args) {
        if (this.buffer?.length === 24000) globalThis.cutOff = true;
        return stop.apply(this,args);
      };
      AudioBufferSourceNode.prototype.start = function(...args) {
        if (this.buffer?.length === 24000) {
          globalThis.testGain.setValueAtTime(0.1,args[0]+0.15);
          globalThis.testGain.setValueAtTime(0,args[0]+0.75);
        }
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
    const shadow = page.getByRole("button", { name:"シャドーイング", exact:true });
    const talk = page.getByRole("button", { name:"フリートーク", exact:true });
    send({serverContent:{inputTranscription:{text:"シャドーイングがしたい"}}});
    if (width === 375) send({toolCall:{functionCalls:[{id:"s",name:"start_shadowing",args:{}}]}});
    else send({serverContent:{turnComplete:true}});
    await page.getByText("お手本です",{exact:true}).waitFor();
    assert.equal(await shadow.getAttribute("aria-pressed"),"true");
    assert.equal(setup.realtimeInputConfig.activityHandling,"NO_INTERRUPTION");
    assert.equal(setup.realtimeInputConfig.automaticActivityDetection.disabled,true);
    assert.ok(opener.includes("今日は busy"));
    assert.deepEqual(setup.generationConfig.speechConfig,speech);
    send({serverContent:{outputTranscription:{text:"I love coffee."},modelTurn:{parts:[{inlineData:{
      data:Buffer.alloc(48000).toString("base64"),mimeType:"audio/pcm;rate=24000"
    }}]}}});
    send({serverContent:{turnComplete:true}});
    if (width === 1280) await page.getByText("ここまでの音声を送信",{exact:true}).click();
    await page.locator("dialog .user").getByText("I love coffee.",{exact:true}).waitFor();
    if (width === 375) {
      await page.locator("dialog .coach").filter({hasText:"It was raining all morning."}).waitFor();
      assert.equal(followUps,1);
    } else {
      const retry = page.getByRole("button",{name:"お手本をもう一度リクエスト"});
      await retry.waitFor();
      assert.equal(followUps,1);
      await retry.click();
      await page.locator("dialog .coach").filter({hasText:"I love coffee."}).waitFor();
      assert.equal(followUps,2);
    }
    assert.equal(submissions,1);
    assert.ok(shadowFrames.length >= 22);
    assert.ok(shadowFrames.slice(0,22).some(frame => frame.some(byte => byte !== 0)));
    assert.ok(shadowFrames.at(-1).every(byte => byte === 0));
    assert.ok(!await page.evaluate(() => globalThis.cutOff));
    assert.equal(connections,2);
    send({toolCall:{functionCalls:[{id:"t",name:"resume_conversation",args:{}}]}});
    await page.getByText("Hello!",{exact:true}).waitFor();
    assert.equal(setup.realtimeInputConfig.activityHandling,"START_OF_ACTIVITY_INTERRUPTS");
    await shadow.click();
    await page.getByText("お手本です",{exact:true}).waitFor();
    await talk.click();
    await page.getByText("Hello!",{exact:true}).waitFor();
    assert.equal(connections,5);
    assert.equal(collections,0);
    assert.equal(await page.evaluate(() => globalThis.micOpens),1);
    await page.getByText("Liveを終了",{exact:true}).click();
    await page.getByText(/単語帳に 1 件反映/).waitFor();
    assert.ok(request.includes("今日は busy"));
    assert.equal(collections,1);
    assert.ok(request.includes("I love coffee."));
    assert.ok(!request.includes("Speak ONLY the English example"));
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
